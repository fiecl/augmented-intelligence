import { Injectable, signal } from '@angular/core';

export type Theme = 'light' | 'dark' | 'galaxy';

const STORAGE_KEY = 'exam-practice-theme';

/**
 * Applies the chosen theme to <html data-theme="..."> and persists the
 * selection to localStorage so it survives refreshes.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly current = signal<Theme>(this.loadInitial());

  constructor() {
    // Apply whatever the current signal says, right now.
    this.apply(this.current());
  }

  set(theme: Theme): void {
    this.current.set(theme);
    this.apply(theme);
    try { localStorage.setItem(STORAGE_KEY, theme); } catch {}
  }

  private apply(theme: Theme): void {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-theme', theme);
  }

  private loadInitial(): Theme {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'galaxy') return saved;
    } catch {}
    // Honor system preference as first-run default.
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }
}
