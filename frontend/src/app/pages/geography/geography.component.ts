import { Component, ElementRef, HostListener, OnInit, ViewChild, inject, signal, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  geoPath,
  geoEquirectangular,
  geoOrthographic,
  GeoProjection,
  geoCentroid,
} from 'd3-geo';
import * as topojson from 'topojson-client';
import { select } from 'd3-selection';
import { drag } from 'd3-drag';
import { zoom, zoomIdentity, ZoomBehavior } from 'd3-zoom';
import {
  COUNTRY_BY_ID,
  CountryMeta,
  GeoRegion,
  countriesForRegion,
  matchesCountry,
} from '../../data/countries';
import { ToastService } from '../../services/toast.service';

type GameMode = 'NAME_THIS' | 'FIND_THIS';
type ViewMode = 'FLAT' | 'GLOBE';
type Difficulty = 'STUDY' | 'PRACTICE' | 'EXAM';

interface Feature {
  id: string;
  geometry: any;
  properties: { name?: string };
}

@Component({
  selector: 'app-geography',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './geography.component.html',
  styleUrl: './geography.component.scss'
})
export class GeographyComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly toasts = inject(ToastService);
  @ViewChild('mapSvg', { static: false }) mapSvgRef?: ElementRef<SVGSVGElement>;
  @ViewChild('countriesGroup', { static: false }) countriesGroupRef?: ElementRef<SVGGElement>;

  // Zoom state (flat map only)
  private zoomBehavior?: ZoomBehavior<SVGSVGElement, unknown>;
  zoomLevel = signal(1);
  private globeWheelHandler?: (ev: WheelEvent) => void;
  isFullscreen = signal(false);
  @ViewChild('mapWrap', { static: false }) mapWrapRef?: ElementRef<HTMLDivElement>;

  // ===== Settings =====
  mode = signal<GameMode>('NAME_THIS');
  view = signal<ViewMode>('FLAT');
  region = signal<GeoRegion>('WORLD');
  difficulty = signal<Difficulty>('PRACTICE');

  // ===== Map data =====
  features = signal<Feature[]>([]);
  mapReady = signal(false);
  mapError = signal<string | null>(null);

  // ===== Game state =====
  started = signal(false);
  queue = signal<CountryMeta[]>([]);     // remaining countries to ask about
  currentIndex = signal(0);
  correct = signal(0);
  wrong = signal(0);
  answered = signal<Map<string, 'correct' | 'wrong'>>(new Map());
  guessInput = '';
  revealedName = signal<string | null>(null); // after submit, show correct name briefly
  startTime = 0;

  // ===== View state =====
  readonly width = 800;
  readonly height = 500;
  projection: GeoProjection = geoEquirectangular();
  rotation = signal<[number, number, number]>([0, -20, 0]);  // yaw, pitch, roll
  rotationAngle = signal(0);                                  // for display
  globeScale = signal(240);                                   // persists across renders

  /** Globe ocean circle radius tracks the projection scale */
  globeRadius = () => this.globeScale();

  // Transform-only state (for render loop)
  countryPaths = signal<{ id: string; d: string }[]>([]);
  countryLabels = signal<{ id: string; name: string; cx: number; cy: number; visible: boolean }[]>([]);

  readonly regionList: GeoRegion[] = ['WORLD', 'EUROPE', 'ASIA', 'AFRICA', 'AMERICAS', 'OCEANIA'];
  readonly regionLabels: Record<GeoRegion, string> = {
    WORLD: '🌍 World',
    EUROPE: '🇪🇺 Europe',
    ASIA: '🇯🇵 Asia',
    AFRICA: '🇿🇦 Africa',
    AMERICAS: '🇺🇸 Americas',
    OCEANIA: '🇦🇺 Oceania',
  };

  constructor() {
    // Re-render paths whenever rotation, view, or features change
    effect(() => {
      this.rotation(); this.view(); this.features(); this.globeScale();
      this.rebuildPaths();
    });
  }

  ngOnInit(): void {
    // World-atlas TopoJSON — countries-110m is ~100KB and perfect for this use
    this.http.get<any>('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')
      .subscribe({
        next: topo => {
          const geo = topojson.feature(topo, topo.objects.countries) as any;
          this.features.set(geo.features as Feature[]);
          this.mapReady.set(true);
          this.setupProjection();
        },
        error: () => {
          this.mapError.set('Could not load world map data. Check your internet connection.');
          this.mapReady.set(true);
        }
      });
  }

  // ===== Setup =====

  /**
   * Wait for the SVG @ViewChild reference to be populated before running `fn`.
   * Retries every 50ms up to 10 times. Needed because queueMicrotask runs BEFORE
   * Angular's change detection updates the ViewChild query — so right after a signal flip
   * that renders the SVG, the ref is still undefined for a tick.
   */
  private whenSvgReady(fn: () => void, attempt = 0): void {
    if (this.mapSvgRef?.nativeElement && this.countriesGroupRef?.nativeElement) {
      fn();
      return;
    }
    if (attempt >= 20) {
      console.warn('[Geography] SVG refs never resolved after 1s — aborting attach');
      return;
    }
    setTimeout(() => this.whenSvgReady(fn, attempt + 1), 50);
  }

  setupProjection(): void {
    if (this.view() === 'FLAT') {
      this.projection = geoEquirectangular()
        .scale(150)
        .translate([this.width / 2, this.height / 2]);
    } else {
      this.projection = geoOrthographic()
        .scale(this.globeScale())
        .translate([this.width / 2, this.height / 2])
        .clipAngle(90)
        .rotate(this.rotation());
    }
  }

  rebuildPaths(): void {
    if (!this.features().length) return;
    this.setupProjection();
    if (this.view() === 'GLOBE') {
      this.projection = (this.projection as any).rotate(this.rotation());
    }
    const path = geoPath(this.projection);
    const built = this.features().map(f => ({
      id: String(f.id),
      d: path(f.geometry) ?? ''
    }));
    this.countryPaths.set(built);

    // Compute label anchor positions from each feature's centroid
    const labels = this.features().map(f => {
      const id = String(f.id);
      const meta = COUNTRY_BY_ID[id];
      const [cx, cy] = path.centroid(f.geometry);
      // For globe: skip if the centroid projects behind the sphere
      let visible = Number.isFinite(cx) && Number.isFinite(cy);
      if (this.view() === 'GLOBE') {
        const [lon, lat] = geoCentroid(f.geometry);
        const projected = this.projection([lon, lat]);
        if (!projected) visible = false;
      }
      return {
        id,
        name: meta?.name ?? '',
        cx: cx || 0,
        cy: cy || 0,
        visible: visible && !!meta,
      };
    });
    this.countryLabels.set(labels);
  }

  // ===== View controls =====

  setView(v: ViewMode): void {
    this.view.set(v);
    this.setupProjection();
    this.rebuildPaths();
    this.whenSvgReady(() => {
      if (v === 'GLOBE') this.attachGlobeDrag();
      else this.attachFlatZoom();
    });
  }

  setMode(m: GameMode): void { this.mode.set(m); }
  setRegion(r: GeoRegion): void { this.region.set(r); }
  setDifficulty(d: Difficulty): void { this.difficulty.set(d); }

  /** Attach d3-zoom to the flat map. Called after view switches to FLAT. */
  attachFlatZoom(): void {
    const svg = this.mapSvgRef?.nativeElement;
    const g = this.countriesGroupRef?.nativeElement;
    if (!svg || !g) return;
    const sel = select(svg);
    const groupSel = select(g);

    // Detach any previous drag so globe behavior doesn't linger
    sel.on('.drag', null);

    this.zoomBehavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.5, 10])
      .filter((event: any) => {
        const target = event.target as SVGElement;
        if (target && target.classList && target.classList.contains('zoom-btn')) return false;
        if (target && target.classList && target.classList.contains('zoom-label')) return false;
        return true;
      })
      .on('zoom', (event) => {
        groupSel.attr('transform', event.transform.toString());
        this.zoomLevel.set(event.transform.k);
      });
    sel.call(this.zoomBehavior);
  }

  zoomIn(event?: MouseEvent): void {
    event?.stopPropagation();
    const svg = this.mapSvgRef?.nativeElement;
    if (!svg) return;
    if (!this.zoomBehavior) this.attachFlatZoom();
    if (!this.zoomBehavior) return;
    this.zoomBehavior.scaleBy(select(svg), 1.5);
  }

  zoomOut(event?: MouseEvent): void {
    event?.stopPropagation();
    const svg = this.mapSvgRef?.nativeElement;
    if (!svg) return;
    if (!this.zoomBehavior) this.attachFlatZoom();
    if (!this.zoomBehavior) return;
    this.zoomBehavior.scaleBy(select(svg), 1 / 1.5);
  }

  resetZoom(event?: MouseEvent): void {
    event?.stopPropagation();
    const svg = this.mapSvgRef?.nativeElement;
    if (!svg) return;
    if (!this.zoomBehavior) this.attachFlatZoom();
    if (!this.zoomBehavior) return;
    this.zoomBehavior.transform(select(svg), zoomIdentity);
  }

  /** Default globe scale. Setup uses 240; buttons anchor around this. */
  private readonly globeDefaultScale = 240;
  private readonly globeMinScale = 120;
  private readonly globeMaxScale = 900;

  globeZoomIn(event?: MouseEvent): void {
    event?.stopPropagation();
    this.globeScale.update(s => Math.min(this.globeMaxScale, s * 1.4));
  }

  globeZoomOut(event?: MouseEvent): void {
    event?.stopPropagation();
    this.globeScale.update(s => Math.max(this.globeMinScale, s / 1.4));
  }

  globeResetZoom(event?: MouseEvent): void {
    event?.stopPropagation();
    this.globeScale.set(this.globeDefaultScale);
  }

  async toggleFullscreen(): Promise<void> {
    const el = this.mapWrapRef?.nativeElement;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        this.isFullscreen.set(false);
      } else {
        await el.requestFullscreen();
        this.isFullscreen.set(true);
        // Re-attach handlers after the browser rearranges the DOM
        this.whenSvgReady(() => {
          if (this.view() === 'GLOBE') this.attachGlobeDrag();
          else this.attachFlatZoom();
        });
      }
    } catch (e) {
      console.warn('Fullscreen toggle failed:', e);
    }
  }

  /** Browser fired a fullscreen change (e.g. user pressed Esc). Keep our signal in sync. */
  @HostListener('document:fullscreenchange')
  onFullscreenChange(): void {
    this.isFullscreen.set(!!document.fullscreenElement);
  }

  attachGlobeDrag(): void {
    const svg = this.mapSvgRef?.nativeElement;
    if (!svg) return;
    const sel = select(svg);

    // Detach d3-zoom so its handler doesn't swallow drag events before they reach us
    sel.on('.zoom', null);
    this.zoomBehavior = undefined;

    const dragBehavior = drag<SVGSVGElement, unknown>()
      .on('drag', (event) => {
        const [yaw, pitch, roll] = this.rotation();
        const newYaw = yaw + event.dx * 0.5;
        const newPitch = Math.max(-90, Math.min(90, pitch - event.dy * 0.5));
        this.rotation.set([newYaw, newPitch, roll]);
      });
    sel.call(dragBehavior);

    // Wheel on the globe: adjust the globeScale signal (which the effect re-renders from).
    // Prevent the browser page from scrolling in the process.
    // First remove any previously-attached wheel handler to avoid stacking.
    if (this.globeWheelHandler) {
      svg.removeEventListener('wheel', this.globeWheelHandler);
    }
    const handler = (ev: WheelEvent) => {
      ev.preventDefault();
      ev.stopPropagation();
      const delta = -ev.deltaY * 0.8;
      const next = Math.max(120, Math.min(900, this.globeScale() + delta));
      this.globeScale.set(next);
    };
    this.globeWheelHandler = handler;
    svg.addEventListener('wheel', handler, { passive: false });
  }

  // ===== Game flow =====

  start(): void {
    // STUDY mode: just enter map view with labels shown, no game flow
    if (this.difficulty() === 'STUDY') {
      this.started.set(true);
      this.whenSvgReady(() => {
        if (this.view() === 'GLOBE') this.attachGlobeDrag();
        else this.attachFlatZoom();
      });
      return;
    }

    const list = countriesForRegion(this.region());
    // Only include countries whose geometry we actually have
    const available = list.filter(c => this.features().some(f => String(f.id) === c.id));
    if (available.length === 0) {
      this.toasts.error('No countries available for this region.');
      return;
    }
    // Shuffle
    const shuffled = [...available].sort(() => Math.random() - 0.5);
    this.queue.set(shuffled);
    this.currentIndex.set(0);
    this.correct.set(0);
    this.wrong.set(0);
    this.answered.set(new Map());
    this.revealedName.set(null);
    this.guessInput = '';
    this.started.set(true);
    this.startTime = Date.now();

    // Wire up the right interaction behavior for the current view
    this.whenSvgReady(() => {
      if (this.view() === 'GLOBE') {
        this.attachGlobeDrag();
        this.rotateToCurrent();
      } else {
        this.attachFlatZoom();
      }
    });
  }

  current(): CountryMeta | null {
    const q = this.queue();
    if (this.currentIndex() >= q.length) return null;
    return q[this.currentIndex()];
  }

  /** Called when the user clicks a country on the map. */
  onCountryClick(countryId: string): void {
    // Study mode: tapping reveals the country name as a toast (no scoring)
    if (this.difficulty() === 'STUDY') {
      const meta = COUNTRY_BY_ID[countryId];
      if (meta) this.toasts.info(`${meta.name}`);
      return;
    }
    if (!this.started()) return;
    if (this.mode() !== 'FIND_THIS') return;
    const want = this.current();
    if (!want) return;
    if (this.answered().has(want.id)) return;

    if (countryId === want.id) {
      this.markCorrect(want);
    } else {
      this.markWrong(want);
    }
  }

  submitName(): void {
    if (!this.started()) return;
    if (this.mode() !== 'NAME_THIS') return;
    const want = this.current();
    if (!want) return;
    const guess = this.guessInput.trim();
    if (!guess) return;

    if (matchesCountry(guess, want)) {
      this.markCorrect(want);
    } else {
      this.markWrong(want);
    }
  }

  skip(): void {
    if (this.difficulty() === 'EXAM') return;  // No skipping in actual exam
    const want = this.current();
    if (!want) return;
    this.markWrong(want);
  }

  canSkip(): boolean { return this.difficulty() !== 'EXAM'; }

  private markCorrect(c: CountryMeta): void {
    this.correct.update(n => n + 1);
    this.recordAnswer(c, 'correct');
    this.toasts.success(`✓ ${c.name}`);
    this.advance();
  }

  private markWrong(c: CountryMeta): void {
    this.wrong.update(n => n + 1);
    this.recordAnswer(c, 'wrong');
    // Only reveal the correct answer in PRACTICE (not in EXAM mode)
    if (this.difficulty() === 'PRACTICE') {
      this.revealedName.set(c.name);
      setTimeout(() => this.revealedName.set(null), 1500);
    }
    this.advance();
  }

  private recordAnswer(c: CountryMeta, outcome: 'correct' | 'wrong'): void {
    const m = new Map(this.answered());
    m.set(c.id, outcome);
    this.answered.set(m);
  }

  private advance(): void {
    this.guessInput = '';
    this.currentIndex.update(n => n + 1);
    // If globe mode, spin to the next country
    if (this.view() === 'GLOBE' && this.current()) {
      this.rotateToCurrent();
    }
    if (!this.current()) {
      this.finish();
    }
  }

  private rotateToCurrent(): void {
    const c = this.current();
    if (!c) return;
    const feature = this.features().find(f => String(f.id) === c.id);
    if (!feature) return;
    const [lon, lat] = geoCentroid(feature.geometry);
    this.rotation.set([-lon, -lat, 0]);
  }

  private finish(): void {
    const totalSeconds = Math.round((Date.now() - this.startTime) / 1000);
    this.http.post(`${environment.apiBaseUrl}/api/geography/scores`, {
      mode: this.mode(),
      region: this.region(),
      viewMode: this.view(),
      correctCount: this.correct(),
      totalCount: this.correct() + this.wrong(),
      durationSeconds: totalSeconds,
    }).subscribe({
      next: () => this.toasts.success(`🏁 Final: ${this.correct()}/${this.correct() + this.wrong()} — saved!`),
      error: () => this.toasts.error('Could not save your score.'),
    });
  }

  quit(): void {
    if (confirm('Quit this round? Your progress won\'t be saved.')) {
      this.started.set(false);
    }
  }

  // ===== View helpers =====

  /** Intentionally returns false — FIND_THIS mode gives NO visual hint about the target. */
  isCurrentCountry(_id: string): boolean {
    return false;
  }

  answerState(id: string): 'correct' | 'wrong' | null {
    return this.answered().get(id) ?? null;
  }

  countryName(id: string): string {
    return COUNTRY_BY_ID[id]?.name ?? '';
  }

  /** For "Name this country" mode — country is highlighted when it's the current one */
  isHighlightedForNaming(id: string): boolean {
    const c = this.current();
    return !!c && c.id === id && this.mode() === 'NAME_THIS';
  }

  progress(): string {
    return `${this.currentIndex()} / ${this.queue().length}`;
  }

  accuracy(): number {
    const total = this.correct() + this.wrong();
    return total === 0 ? 0 : Math.round(100 * this.correct() / total);
  }
}
