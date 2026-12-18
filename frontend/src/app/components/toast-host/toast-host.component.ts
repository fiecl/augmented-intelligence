import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-toast-host',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="toast-host">
      @for (t of toastService.toasts(); track t.id) {
        <div class="toast" [class]="'toast-' + t.kind">
          <span class="icon">
            @switch (t.kind) {
              @case ('success') { ✓ }
              @case ('warning') { ⚠ }
              @case ('error')   { ✗ }
              @default          { ℹ }
            }
          </span>
          <span class="msg">{{ t.message }}</span>
          <button class="close" (click)="toastService.dismiss(t.id)" aria-label="Dismiss">×</button>
        </div>
      }
    </div>
  `,
  styleUrl: './toast-host.component.scss'
})
export class ToastHostComponent {
  readonly toastService = inject(ToastService);
}
