import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';

interface Snapshot {
  key: string; categoryKey: string; mode: string;
  currentIndex: number; sessionId: number | null; savedAt: string;
}

@Component({
  selector: 'app-unfinished-exam-banner',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './unfinished-exam-banner.component.html',
  styleUrl: './unfinished-exam-banner.component.scss'
})
export class UnfinishedExamBannerComponent implements OnInit {
  private readonly router = inject(Router);
  latest = signal<Snapshot | null>(null);

  ngOnInit(): void {
    this.refresh();
    // Re-scan on every navigation so dismissing in one page hides it elsewhere
    this.router.events.pipe(filter(e => e instanceof NavigationEnd))
      .subscribe(() => this.refresh());
  }

  refresh(): void {
    // Don't show the banner while they're already inside an exam
    if (this.router.url.startsWith('/exam/')) { this.latest.set(null); return; }

    let best: Snapshot | null = null;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith('exam-progress-')) continue;
        const parts = key.slice('exam-progress-'.length).split('-');
        if (parts.length < 2) continue;
        const mode = parts[parts.length - 1];
        const categoryKey = parts.slice(0, -1).join('-');
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        try {
          const data = JSON.parse(raw);
          const snap: Snapshot = {
            key, categoryKey, mode,
            currentIndex: Number(data.currentIndex) || 0,
            sessionId: data.sessionId ?? null,
            savedAt: data.savedAt ?? ''
          };
          if (snap.currentIndex <= 0) continue;
          if (!best || (snap.savedAt > best.savedAt)) best = snap;
        } catch {}
      }
    } catch {}
    this.latest.set(best);
  }

  resume(): void {
    const s = this.latest();
    if (!s) return;
    this.router.navigate(['/exam', s.categoryKey, s.mode]);
  }

  discard(): void {
    const s = this.latest();
    if (!s) return;
    try { localStorage.removeItem(s.key); } catch {}
    this.latest.set(null);
  }

  savedRelative(): string {
    const s = this.latest();
    if (!s?.savedAt) return '';
    const diffMs = Date.now() - new Date(s.savedAt).getTime();
    const mins = Math.max(1, Math.round(diffMs / 60000));
    if (mins < 60) return `${mins} min ago`;
    const h = Math.round(mins / 60);
    if (h < 24) return `${h} h ago`;
    const d = Math.round(h / 24);
    return `${d} d ago`;
  }
}
