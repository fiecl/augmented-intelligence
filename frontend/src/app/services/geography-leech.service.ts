import { Injectable, signal } from '@angular/core';

export type GeoMode = 'PRACTICE' | 'EXAM';

export interface GeoLeechEntry {
  countryId: string;
  wrongPractice: number;
  totalPractice: number;
  wrongExam: number;
  totalExam: number;
  lastWrong: number;
}

/**
 * Per-country mistake tracker persisted in localStorage.
 * Tracks wrong and total counts SEPARATELY for Practice and Exam modes.
 * Combined mistake count = wrongPractice + wrongExam.
 *
 * A country counts as a "leech" when its combined wrong-count hits
 * LEECH_WRONG_THRESHOLD (default 2).
 */
@Injectable({ providedIn: 'root' })
export class GeographyLeechService {
  private readonly STORAGE_KEY = 'geo.leech.counts.v2';
  private readonly LEGACY_KEY = 'geo.leech.counts';
  private readonly LEECH_WRONG_THRESHOLD = 2;

  counts = signal<Map<string, GeoLeechEntry>>(this.load());

  private load(): Map<string, GeoLeechEntry> {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (raw) {
        const obj = JSON.parse(raw) as Record<string, GeoLeechEntry>;
        return new Map(Object.entries(obj));
      }
      // Migration from v1 — fold old counts into Practice
      const legacy = localStorage.getItem(this.LEGACY_KEY);
      if (legacy) {
        const old = JSON.parse(legacy) as Record<string, { countryId: string; wrong: number; total: number; lastWrong: number }>;
        const migrated = new Map<string, GeoLeechEntry>();
        for (const [k, v] of Object.entries(old)) {
          migrated.set(k, {
            countryId: v.countryId,
            wrongPractice: v.wrong, totalPractice: v.total,
            wrongExam: 0, totalExam: 0,
            lastWrong: v.lastWrong,
          });
        }
        return migrated;
      }
    } catch {}
    return new Map();
  }

  private persist(map: Map<string, GeoLeechEntry>): void {
    try {
      const obj: Record<string, GeoLeechEntry> = {};
      map.forEach((v, k) => { obj[k] = v; });
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(obj));
    } catch {}
  }

  private seed(countryId: string): GeoLeechEntry {
    return { countryId, wrongPractice: 0, totalPractice: 0, wrongExam: 0, totalExam: 0, lastWrong: 0 };
  }

  markWrong(countryId: string, mode: GeoMode): void {
    const m = new Map(this.counts());
    const prev = m.get(countryId) ?? this.seed(countryId);
    if (mode === 'PRACTICE') {
      m.set(countryId, { ...prev, wrongPractice: prev.wrongPractice + 1, totalPractice: prev.totalPractice + 1, lastWrong: Date.now() });
    } else {
      m.set(countryId, { ...prev, wrongExam: prev.wrongExam + 1, totalExam: prev.totalExam + 1, lastWrong: Date.now() });
    }
    this.counts.set(m);
    this.persist(m);
  }

  markCorrect(countryId: string, mode: GeoMode): void {
    const m = new Map(this.counts());
    const prev = m.get(countryId) ?? this.seed(countryId);
    const next: GeoLeechEntry = mode === 'PRACTICE'
      ? { ...prev, wrongPractice: Math.max(0, prev.wrongPractice - 1), totalPractice: prev.totalPractice + 1 }
      : { ...prev, wrongExam: Math.max(0, prev.wrongExam - 1), totalExam: prev.totalExam + 1 };
    // Keep entry if any counters are non-zero
    if (next.wrongPractice === 0 && next.wrongExam === 0 && next.totalPractice === 0 && next.totalExam === 0) {
      m.delete(countryId);
    } else {
      m.set(countryId, next);
    }
    this.counts.set(m);
    this.persist(m);
  }

  /** Total mistakes for a country across both modes. */
  totalMistakes(countryId: string): number {
    const e = this.counts().get(countryId);
    if (!e) return 0;
    return e.wrongPractice + e.wrongExam;
  }

  getEntry(countryId: string): GeoLeechEntry | null {
    return this.counts().get(countryId) ?? null;
  }

  /** IDs of countries whose combined wrong-count meets the leech threshold (worst first). */
  leechIds(): string[] {
    const list: GeoLeechEntry[] = [];
    this.counts().forEach(e => {
      if ((e.wrongPractice + e.wrongExam) >= this.LEECH_WRONG_THRESHOLD) list.push(e);
    });
    list.sort((a, b) =>
      ((b.wrongPractice + b.wrongExam) - (a.wrongPractice + a.wrongExam)) ||
      (b.lastWrong - a.lastWrong)
    );
    return list.map(e => e.countryId);
  }

  leechCount(): number { return this.leechIds().length; }

  reset(): void {
    this.counts.set(new Map());
    try {
      localStorage.removeItem(this.STORAGE_KEY);
      localStorage.removeItem(this.LEGACY_KEY);
    } catch {}
  }
}
