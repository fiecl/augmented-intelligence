import { Injectable, signal } from '@angular/core';

export type ToastKind = 'info' | 'success' | 'warning' | 'error';

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
  timeoutMs?: number;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private nextId = 1;

  info(msg: string, timeoutMs = 3500)    { this.push('info', msg, timeoutMs); }
  success(msg: string, timeoutMs = 3000) { this.push('success', msg, timeoutMs); }
  warning(msg: string, timeoutMs = 4500) { this.push('warning', msg, timeoutMs); }
  error(msg: string, timeoutMs = 5500)   { this.push('error', msg, timeoutMs); }

  dismiss(id: number): void {
    this.toasts.update(list => list.filter(t => t.id !== id));
  }

  private push(kind: ToastKind, message: string, timeoutMs: number): void {
    const id = this.nextId++;
    const t: Toast = { id, kind, message, timeoutMs };
    this.toasts.update(list => [...list, t]);
    if (timeoutMs > 0) setTimeout(() => this.dismiss(id), timeoutMs);
  }
}
