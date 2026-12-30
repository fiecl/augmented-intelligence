import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { CommonModule, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CategoryService } from '../../services/category.service';
import { InterleavedLauncherComponent } from '../../components/interleaved-launcher/interleaved-launcher.component';
import { QuestionService } from '../../services/question.service';
import { ToastService } from '../../services/toast.service';
import { SrsService } from '../../services/srs.service';
import { ExtrasService } from '../../services/extras.service';
import { ExtrasV2Service } from '../../services/extras-v2.service';
import { CategoryMastery } from '../../models/extras-v2.model';
import { DailyGoalRingComponent } from '../../components/daily-goal-ring/daily-goal-ring.component';
import { Category, CategoryNode } from '../../models/category.model';
import { ExamMode } from '../../models/exam.model';

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [CommonModule, NgTemplateOutlet, FormsModule, RouterLink, DailyGoalRingComponent, InterleavedLauncherComponent],
  templateUrl: './categories.component.html',
  styleUrl: './categories.component.scss'
})
export class CategoriesComponent implements OnInit {
  private readonly categoryService = inject(CategoryService);
  private readonly questionService = inject(QuestionService);
  private readonly toastService = inject(ToastService);
  private readonly srsService = inject(SrsService);
  private readonly extrasService = inject(ExtrasService);
  private readonly extrasV2 = inject(ExtrasV2Service);
  private readonly router = inject(Router);

  categories = signal<Category[]>([]);

  /** Visual density of the category grid: comfy (default) → compact → dense. */
  density = signal<'comfortable' | 'compact' | 'dense'>(
    (localStorage.getItem('categoryDensity') as any) || 'comfortable'
  );

  // New category modal state
  newCategoryModalOpen = signal(false);
  newCategoryBusy = signal(false);
  newCategoryError = signal<string | null>(null);
  newCategoryName = '';
  newCategoryDescription = '';
  newCategoryParentId: number | null = null;
  newCategoryTimeLimit: number | null = null;
  newCategoryExamDate: string | null = null;
  mistakeSummary = signal<Map<number, { wrong: number; total: number }>>(new Map());
  srsDueCounts = signal<Record<number, number>>({});
  masteryByCategory = signal<Map<number, CategoryMastery>>(new Map());
  studyPlanOpen = signal<any | null>(null);
  interleavedOpen = signal(false);
  totalSrsDueCount = () => Object.values(this.srsDueCounts()).reduce((a, b) => a + b, 0);
  loading = signal(true);
  error = signal<string | null>(null);
  exporting = signal<number | null>(null);
  searchText = signal<string>('');
  favoriteQuestionsTotal = signal<number>(0);

  /** User's chosen question count per category; null = "All". */
  limits: Record<number, number | null> = {};

  /** Filter by name/description + partition favorites to the top. */
  readonly filteredCategories = computed<Category[]>(() => {
    const term = this.searchText().trim().toLowerCase();
    const all = this.categories();
    if (!term) return all;
    return all.filter(c =>
      c.name.toLowerCase().includes(term) ||
      (c.description ?? '').toLowerCase().includes(term)
    );
  });

  /**
   * Parent/child tree built from flat list — roots are categories with no parent.
   * Favorites are EXCLUDED from this view (they appear in the Favorites section instead).
   * Non-favorite children of a favorite parent get promoted to the root level so they stay reachable.
   */
  readonly treeRoots = computed<CategoryNode[]>(() => {
    const flat = this.filteredCategories();
    // Full lookup of all categories (needed to walk up ancestry even past favorites)
    const allById = new Map<number, Category>();
    for (const c of flat) allById.set(c.id, c);

    // Only non-favorites get a tree node
    const byId = new Map<number, CategoryNode>();
    for (const c of flat) {
      if (!c.favorite) byId.set(c.id, { ...c, children: [], depth: 0 });
    }

    const roots: CategoryNode[] = [];
    for (const n of byId.values()) {
      // Walk up the ancestry until we hit a non-favorite ancestor or a root
      let parentNode: CategoryNode | undefined;
      let cursor = n.parentId != null ? allById.get(n.parentId) : undefined;
      while (cursor) {
        if (!cursor.favorite && byId.has(cursor.id)) {
          parentNode = byId.get(cursor.id);
          break;
        }
        cursor = cursor.parentId != null ? allById.get(cursor.parentId) : undefined;
      }
      if (parentNode) {
        n.depth = parentNode.depth + 1;
        parentNode.children.push(n);
      } else {
        roots.push(n);
      }
    }

    // Alphabetical sort at every level (no favorites to pin anymore)
    const sortRec = (list: CategoryNode[]) => {
      list.sort((a, b) => a.name.localeCompare(b.name));
      list.forEach(x => sortRec(x.children));
    };
    sortRec(roots);
    return roots;
  });

  readonly favoriteCategories = computed(() => this.filteredCategories().filter(c => c.favorite));
  readonly otherCategories    = computed(() => this.filteredCategories().filter(c => !c.favorite));

  ngOnInit(): void {
    this.loadMistakeSummary();
    this.reload();
    this.refreshFavCount();
    this.loadSrsDueCounts();
    this.loadMastery();
  }

  reload(): void {
    this.loading.set(true);
    this.categoryService.list().subscribe({
      next: cats => {
        this.categories.set(cats);
        for (const c of cats) if (!(c.id in this.limits)) this.limits[c.id] = null;
        this.loading.set(false);
      },
      error: () => { this.loading.set(false); this.error.set('Could not load categories.'); }
    });
  }

  refreshFavCount(): void {
    this.categoryService.favoriteQuestionCount().subscribe({
      next: r => this.favoriteQuestionsTotal.set(r.count),
      error: () => { /* non-critical */ }
    });
  }

  /** Preset buttons shown next to the custom input. "null" = all. */
  limitPresets(category: Category): (number | null)[] {
    const presets: (number | null)[] = [5, 10, 20, 50].filter(n => n < category.questionCount);
    return [...presets, null];
  }

  limitLabel(opt: number | null, category: Category): string {
    return opt === null ? `All (${category.questionCount})` : `${opt} questions`;
  }

  /** Show a custom number in the input only when it's NOT one of the presets. */
  customLimitValue(category: Category): number | null {
    const v = this.limits[category.id];
    if (v == null) return null;
    const presets = [5, 10, 20, 50];
    return presets.includes(v) ? null : v;
  }

  setLimit(category: Category, value: number | null | undefined): void {
    if (value == null || Number.isNaN(value) || value <= 0) {
      this.limits[category.id] = null; // All
      return;
    }
    const clamped = Math.min(Math.max(1, Math.floor(value)), category.questionCount);
    this.limits[category.id] = clamped;
  }

  start(category: Category, mode: ExamMode): void {
    const limit = this.limits[category.id];
    this.router.navigate(['/exam', category.id, mode], {
      queryParams: limit != null ? { limit } : {}
    });
  }

  /** Review only this category's favorited questions (always practice mode). */
  reviewFlagged(category: Category): void {
    this.router.navigate(['/exam', category.id, 'PRACTICE'], {
      queryParams: { flagged: '1' }
    });
  }

  /** Review every favorited question across all categories. */
  randomMix(): void {
    this.router.navigate(['/exam', 'all', 'PRACTICE'], { queryParams: { limit: 10 } });
  }

  /** QuickFire all favorited IDENTIFICATION questions across every category. */
  quickFireAllFavorites(): void {
    this.router.navigate(['/quickfire', 'all']);
  }

    reviewFlaggedAll(): void {
    this.router.navigate(['/exam', 'all', 'PRACTICE'], {
      queryParams: { flagged: '1' }
    });
  }

  flashcards(category: Category): void {
    this.router.navigate(['/flashcards', category.id]);
  }

  loadMistakeSummary(): void {
    this.categoryService.mistakeSummary().subscribe({
      next: rows => {
        const m = new Map<number, { wrong: number; total: number }>();
        for (const r of rows) m.set(r.categoryId, { wrong: r.totalWrong, total: r.totalAnswered });
        this.mistakeSummary.set(m);
      },
      error: () => {}
    });
  }

  categoryMissRate(categoryId: number): number | null {
    const s = this.mistakeSummary().get(categoryId);
    if (!s || s.total === 0) return null;
    return s.wrong / s.total;
  }

  categoryMissLabel(categoryId: number): string | null {
    const r = this.categoryMissRate(categoryId);
    if (r === null) return null;
    return `${Math.round(r * 100)}% miss rate`;
  }

  categoryMissSeverity(categoryId: number): 'hot' | 'warm' | 'cool' | null {
    const r = this.categoryMissRate(categoryId);
    if (r === null) return null;
    if (r >= 0.5) return 'hot';
    if (r >= 0.25) return 'warm';
    return 'cool';
  }

  flashcardsFavorites(category: Category): void {
    this.router.navigate(['/flashcards', category.id], { queryParams: { favorites: 1 } });
  }

  manage(category: Category): void {
    this.router.navigate(['/manage', category.id]);
  }

  toggleFavorite(category: Category): void {
    this.categoryService.setFavorite(category.id, !category.favorite).subscribe({
      next: updated => {
        this.categories.update(list => list.map(c => c.id === updated.id ? updated : c));
      },
      error: err => this.error.set(err?.error?.message ?? 'Could not update favorite.')
    });
  }

  export(category: Category): void {
    this.exporting.set(category.id);
    this.categoryService.exportJson(category.id).subscribe({
      next: resp => {
        const blob = resp.body ?? new Blob();
        const filename = this.deriveFilename(resp.headers.get('Content-Disposition'))
                      ?? this.safeFilename(category.name);
        this.triggerDownload(blob, filename);
        this.exporting.set(null);
      },
      error: err => {
        this.exporting.set(null);
        this.error.set(err?.error?.message ?? 'Export failed.');
      }
    });
  }

  private deriveFilename(header: string | null): string | null {
    if (!header) return null;
    const m = header.match(/filename\*?=(?:UTF-\d+''|")?([^";]+)/i);
    return m ? decodeURIComponent(m[1].replace(/"/g, '')) : null;
  }

  private safeFilename(name: string): string {
    const slug = name.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '');
    return (slug || 'category') + '.json';
  }

  private triggerDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  setDensity(d: 'comfortable' | 'compact' | 'dense'): void {
    this.density.set(d);
    localStorage.setItem('categoryDensity', d);
  }

  openNewCategoryModal(): void {
    this.newCategoryName = '';
    this.newCategoryDescription = '';
    this.newCategoryParentId = null;
    this.newCategoryTimeLimit = null;
    this.newCategoryExamDate = null;
    this.newCategoryError.set(null);
    this.newCategoryModalOpen.set(true);
  }

  closeNewCategoryModal(): void {
    if (this.newCategoryBusy()) return;
    this.newCategoryModalOpen.set(false);
  }

  submitNewCategory(): void {
    const name = this.newCategoryName.trim();
    if (!name) return;
    this.newCategoryBusy.set(true);
    this.newCategoryError.set(null);
    this.categoryService.create({
      name,
      description: this.newCategoryDescription.trim() || null,
      parentId: this.newCategoryParentId,
      timeLimitMinutes: this.newCategoryTimeLimit,
      examDate: this.newCategoryExamDate || null,
    }).subscribe({
      next: cat => {
        this.newCategoryBusy.set(false);
        this.newCategoryModalOpen.set(false);
        this.reload();
        // Jump into the newly-created category's manage page
        this.router.navigate(['/manage', cat.id]);
      },
      error: err => {
        this.newCategoryBusy.set(false);
        this.newCategoryError.set(err?.error?.message ?? 'Could not create category.');
      }
    });
  }

  /** Fetch per-category most-wronged IDs then start a practice session with them. */
  retryHardest(category: Category): void {
    this.categoryService.mostWrongedInCategory(category.id, 20).subscribe({
      next: ids => {
        if (ids.length === 0) {
          this.toastService.info('No mistakes recorded yet in this category — practice it first.');
          return;
        }
        // Navigate to exam with questionIds carried via session state
        sessionStorage.setItem('retryIds', JSON.stringify({ categoryId: category.id, ids }));
        this.router.navigate(['/exam', category.id, 'PRACTICE'], {
          queryParams: { retryHardest: '1' }
        });
      },
      error: () => this.toastService.error('Could not load hardest questions')
    });
  }

  /** Cross-category most-wronged. */
  retryHardestAcrossAll(): void {
    this.questionService.mostWrongedAll(20).subscribe({
      next: ids => {
        if (ids.length === 0) {
          this.toastService.info('No mistakes recorded yet — practice a bit first.');
          return;
        }
        sessionStorage.setItem('retryIds', JSON.stringify({ categoryId: null, ids }));
        this.router.navigate(['/exam', 'all', 'PRACTICE'], {
          queryParams: { retryHardest: '1' }
        });
      },
      error: () => this.toastService.error('Could not load hardest questions')
    });
  }

  loadSrsDueCounts(): void {
    this.srsService.dueCountsByCategory().subscribe({
      next: counts => this.srsDueCounts.set(counts),
      error: () => {}
    });
  }

  srsDueFor(categoryId: number): number {
    return this.srsDueCounts()[categoryId] ?? 0;
  }

  startSrsDueInCategory(category: Category): void {
    this.srsService.dueInCategory(category.id).subscribe({
      next: ids => {
        if (ids.length === 0) {
          this.toastService.info('No questions due yet in this category — come back later!');
          return;
        }
        sessionStorage.setItem('retryIds', JSON.stringify({ categoryId: category.id, ids }));
        this.router.navigate(['/exam', category.id, 'PRACTICE'], {
          queryParams: { retryHardest: '1' }
        });
      },
      error: () => this.toastService.error('Could not load due questions')
    });
  }

  startSrsDueAll(): void {
    this.srsService.dueAll().subscribe({
      next: ids => {
        if (ids.length === 0) {
          this.toastService.info('Nothing due right now across your SRS categories — nice work!');
          return;
        }
        sessionStorage.setItem('retryIds', JSON.stringify({ categoryId: null, ids }));
        this.router.navigate(['/exam', 'all', 'PRACTICE'], {
          queryParams: { retryHardest: '1' }
        });
      },
      error: () => this.toastService.error('Could not load due questions')
    });
  }

  startDailyPick(): void {
    this.extrasService.dailyPick(10).subscribe({
      next: ids => {
        if (ids.length === 0) {
          this.toastService.info('No pick available — add or practice some questions first.');
          return;
        }
        sessionStorage.setItem('retryIds', JSON.stringify({ categoryId: null, ids }));
        this.router.navigate(['/exam', 'all', 'PRACTICE'], {
          queryParams: { retryHardest: '1' }
        });
      },
      error: () => this.toastService.error('Could not load daily pick')
    });
  }

  startQuickFire(category: Category): void {
    this.router.navigate(['/quickfire', category.id], { queryParams: { favorites: '0' } });
  }

  startQuickFireFavorites(category: Category): void {
    this.router.navigate(['/quickfire', category.id], { queryParams: { favorites: '1' } });
  }

  loadMastery(): void {
    this.extrasV2.mastery().subscribe({
      next: list => {
        const m = new Map<number, CategoryMastery>();
        for (const x of list) m.set(x.categoryId, x);
        this.masteryByCategory.set(m);
      },
      error: () => {}
    });
  }

  masteryFor(categoryId: number): CategoryMastery | null {
    return this.masteryByCategory().get(categoryId) ?? null;
  }

  simulateExam(category: Category): void {
    this.router.navigate(['/exam', category.id, 'SIMULATION']);
  }

  openStudyPlan(category: Category): void {
    this.extrasV2.studyPlan(category.id).subscribe({
      next: p => this.studyPlanOpen.set(p),
      error: () => this.toastService.error('Could not load study plan')
    });
  }

  closeStudyPlan(): void { this.studyPlanOpen.set(null); }
}