import { Component, HostListener, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

/**
 * Floating "jump to top" button.
 * - Fades in once the user has scrolled past `threshold` pixels
 * - Click → smooth scroll to top
 */
@Component({
  selector: 'app-scroll-to-top',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (visible()) {
      <button type="button"
              class="scroll-to-top-btn"
              (click)="toTop()"
              title="Back to top"
              aria-label="Back to top">
        ↑
      </button>
    }
  `,
  styles: [`
    .scroll-to-top-btn {
      position: fixed;
      left: 1.25rem;         /* left side — Quick-add FAB has the right side */
      bottom: 1.25rem;       /* same vertical offset as the FAB — both sit at page bottom corners */
      width: 2.8rem;
      height: 2.8rem;
      border-radius: 50%;
      border: none;
      background: var(--accent, #6366f1);
      color: white;
      font-size: 1.35rem;
      font-weight: bold;
      cursor: pointer;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
      z-index: 91;  /* one above the Quick-add FAB (z-index 90) for safety */
      transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1),
                  background 0.15s, box-shadow 0.2s;
      animation: fab-in 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    .scroll-to-top-btn:hover {
      transform: translateY(-4px) scale(1.08);
      background: var(--accent-hover, #4f46e5);
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
    }
    .scroll-to-top-btn:active { transform: scale(0.94); }

    @keyframes fab-in {
      from { opacity: 0; transform: translateY(20px) scale(0.6); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }

    @media (max-width: 500px) {
      .scroll-to-top-btn { left: 1rem; bottom: 1rem; width: 2.5rem; height: 2.5rem; font-size: 1.2rem; }
    }
  `]
})
export class ScrollToTopComponent implements OnInit {
  visible = signal(false);
  readonly threshold = 200;  // Show once scrolled 200px — fast on short pages, non-intrusive otherwise

  ngOnInit(): void {
    // Check once on mount in case the page is already scrolled when this component loads
    this.onScroll();
  }

  @HostListener('window:scroll')
  onScroll(): void {
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    const shouldShow = y > this.threshold;
    if (shouldShow !== this.visible()) this.visible.set(shouldShow);
  }

  toTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
