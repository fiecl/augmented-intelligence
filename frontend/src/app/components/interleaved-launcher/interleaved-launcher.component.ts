import { Component, EventEmitter, Input, Output, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CategoryService } from '../../services/category.service';
import { ExamService } from '../../services/exam.service';
import { ToastService } from '../../services/toast.service';
import { Category } from '../../models/category.model';

@Component({
  selector: 'app-interleaved-launcher',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './interleaved-launcher.component.html',
  styleUrl: './interleaved-launcher.component.scss'
})
export class InterleavedLauncherComponent implements OnInit {
  @Input() open = false;
  @Output() closed = new EventEmitter<void>();

  private readonly categoryService = inject(CategoryService);
  private readonly examService = inject(ExamService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  categories = signal<Category[]>([]);
  selected = signal<Set<number>>(new Set());
  limit = signal<number>(20);
  starting = signal(false);

  canStart = computed(() => this.selected().size >= 2);

  ngOnInit(): void {
    this.categoryService.list().subscribe({
      next: cats => this.categories.set(cats),
      error: () => {}
    });
  }

  toggle(id: number): void {
    const next = new Set(this.selected());
    if (next.has(id)) next.delete(id); else next.add(id);
    this.selected.set(next);
  }
  isSelected(id: number): boolean { return this.selected().has(id); }
  selectedCount(): number { return this.selected().size; }

  selectAll(): void { this.selected.set(new Set(this.categories().map(c => c.id))); }
  clearAll(): void { this.selected.set(new Set()); }

  close(): void { this.closed.emit(); }

  start(): void {
    if (!this.canStart() || this.starting()) return;
    this.starting.set(true);
    this.examService.start({
      categoryId: null,
      mode: 'INTERLEAVED',
      questionLimit: this.limit(),
      categoryIds: Array.from(this.selected())
    }).subscribe({
      next: session => {
        this.starting.set(false);
        this.close();
        // Hand off to the exam page in INTERLEAVED mode
        sessionStorage.setItem('interleaved-session', JSON.stringify(session));
        this.router.navigate(['/exam', session.categoryId ?? 'interleaved', 'INTERLEAVED'],
          { queryParams: { preloadSession: '1' } });
      },
      error: err => {
        this.starting.set(false);
        this.toasts.error(err?.error?.message ?? 'Could not start interleaved exam');
      }
    });
  }
}
