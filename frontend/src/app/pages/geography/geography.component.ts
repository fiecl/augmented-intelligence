import { Component, ElementRef, HostListener, OnInit, ViewChild, inject, signal, effect, computed } from '@angular/core';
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
  geoBounds,
  geoMercator,
} from 'd3-geo';
import * as topojson from 'topojson-client';
import { select } from 'd3-selection';
import { drag } from 'd3-drag';
import { zoom, zoomIdentity, ZoomBehavior } from 'd3-zoom';
import {
  COUNTRIES,
  COUNTRY_BY_ID,
  CountryMeta,
  GeoRegion,
  countriesForRegion,
  matchesCountry,
} from '../../data/countries';
import { flagUrlFor } from '../../data/country-iso2';
import { capitalFor, matchesCapital } from '../../data/country-capitals';
import { ToastService } from '../../services/toast.service';
import { GeographyLeechService } from '../../services/geography-leech.service';

type GameMode = 'NAME_THIS' | 'FIND_THIS' | 'FLAG_ID' | 'OUTLINE_ID';
type FlagOutlineQuestion = 'COUNTRY' | 'CAPITAL' | 'BOTH';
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
  readonly leechService = inject(GeographyLeechService);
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
  flagOutlineQuestion = signal<FlagOutlineQuestion>('COUNTRY');
  bothCountryInput = '';
  bothCapitalInput = '';
  view = signal<ViewMode>('FLAT');
  region = signal<GeoRegion>('WORLD');
  difficulty = signal<Difficulty>('PRACTICE');

  // ===== Map data =====
  features = signal<Feature[]>([]);
  /** O(1) lookup from country-id to its geo feature (used by the grid view). */
  featureById = computed<Map<string, Feature>>(() => {
    const m = new Map<string, Feature>();
    for (const f of this.features()) m.set(String(f.id), f);
    return m;
  });
  mapReady = signal(false);
  mapError = signal<string | null>(null);

  // ===== Game state =====
  started = signal(false);
  queue = signal<CountryMeta[]>([]);     // remaining countries to ask about
  currentIndex = signal(0);
  correct = signal(0);
  wrong = signal(0);
  answered = signal<Map<string, 'correct' | 'wrong'>>(new Map());
  /** Countries the user got wrong in the most recent round — used by Retry Wronged. */
  wrongCountries = signal<CountryMeta[]>([]);
  guessInput = '';
  revealedName = signal<string | null>(null); // after submit, show correct name briefly
  /** True during the 2.2s reveal pause — blocks submit, next, map clicks, etc. */
  revealLock = signal(false);
  startTime = 0;

  // ===== Timer =====
  timerEnabled = signal(false);
  timerSeconds = signal(20);          // user-chosen per-question limit
  timerRemaining = signal(20);        // ticks down
  private timerHandle: any = null;
  readonly timerPresets = [10, 20, 30, 60];

  // Study mode: lightweight flashcard browse state (used for flag/outline/capital study)
  studyQueue = signal<CountryMeta[]>([]);
  studyIndex = signal<number>(0);
  studyShuffled = signal<boolean>(true);
  /** Grid "browse all" modal state — shown as a floating overlay */
  showGridModal = signal(false);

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

  /** Countries whose flag images are unreliable; excluded from Practice/Exam for Flag ID only.
   *  Study mode still includes them so users can learn them regardless. */
  readonly FLAG_PRACTICE_EXCLUDED = new Set(['004', '275', '624']); // Afghanistan, Palestine, Guinea-Bissau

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

  @HostListener('window:keydown', ['$event'])
  onKey(ev: KeyboardEvent): void {
    // During a reveal, Enter continues to the next question (nothing else can submit)
    if (this.started() && this.revealLock() && ev.key === 'Enter') {
      this.continueAfterReveal();
      ev.preventDefault();
      return;
    }
    // Study-flashcard arrow navigation (only when Study + flag/outline is active)
    if (this.started() && this.difficulty() === 'STUDY' && this.isFlagOrOutline()) {
      if (ev.key === 'ArrowRight') { this.studyNext(); ev.preventDefault(); }
      else if (ev.key === 'ArrowLeft') { this.studyPrev(); ev.preventDefault(); }
    }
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

  /** Returns the flag CDN URL for the currently asked country, or null. */
  flagFor(numericId: string): string | null {
    return flagUrlFor(numericId, 320);
  }

  /** Returns the raw SVG path 'd' for a feature, projected into a 400x300 viewBox and centered.
   *  For countries with far-flung overseas territories (France → French Guiana, Reunion, etc.)
   *  or antimeridian-crossing island groups (Fiji, Kiribati), we show only the LARGEST landmass
   *  so the shape is actually recognizable instead of a dot in a vast bounding box.
   */
  rawPathFor(feat: Feature): string {
    const geometry = this.focusGeometry(feat);
    const proj = geoMercator().fitExtent([[12, 12], [388, 288]], geometry);
    const path = geoPath(proj);
    return path(geometry) || '';
  }

  /** For known scattered countries, extract the largest polygon (main landmass). */
  private focusGeometry(feat: Feature): any {
    const g = feat.geometry;
    if (!g) return feat.geometry;

    // IDs that need focus treatment — scattered territories or antimeridian issues
    const scatteredIds = new Set([
      '250', // France (overseas: French Guiana, Reunion, Martinique, etc.)
      '242', // Fiji (islands across 180° antimeridian)
      '554', // New Zealand (main islands + Chatham + overseas)
      '578', // Norway (Svalbard, Jan Mayen)
      '840', // United States (Alaska + Hawaii + lower 48)
      '643', // Russia (wraps around 180°)
      '528', // Netherlands (Caribbean territories)
      '826', // United Kingdom (Falklands etc.)
      '724', // Spain (Canary Islands)
      '620', // Portugal (Azores, Madeira)
    ]);

    if (!scatteredIds.has(feat.id)) return g;

    // Only MultiPolygon needs this treatment
    if (g.type !== 'MultiPolygon') return g;

    // Pick the largest polygon by approximate area (bounding-box area)
    const polygons: number[][][][] = g.coordinates;
    let bestIdx = 0;
    let bestArea = 0;
    for (let i = 0; i < polygons.length; i++) {
      const ring = polygons[i][0];
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const [x, y] of ring) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
      const area = (maxX - minX) * (maxY - minY);
      if (area > bestArea) { bestArea = area; bestIdx = i; }
    }
    return {
      type: 'Polygon',
      coordinates: polygons[bestIdx],
    };
  }

  /** Identity transform (the raw path is already fitted to the viewBox). */
  outlineTransformFor(_feat: Feature): string {
    return 'translate(0,0)';
  }

  // ===== Timer =====
  setTimerEnabled(enabled: boolean): void {
    this.timerEnabled.set(enabled);
    if (!enabled) this.stopTimer();
    else if (this.started()) this.startTimer();
  }
  setTimerSeconds(sec: number): void {
    this.timerSeconds.set(sec);
    this.timerRemaining.set(sec);
    if (this.timerEnabled() && this.started()) this.startTimer();
  }
  private startTimer(): void {
    this.stopTimer();
    this.timerRemaining.set(this.timerSeconds());
    this.timerHandle = setInterval(() => {
      const next = this.timerRemaining() - 1;
      if (next <= 0) {
        this.stopTimer();
        this.onTimerExpired();
      } else {
        this.timerRemaining.set(next);
      }
    }, 1000);
  }
  private stopTimer(): void {
    if (this.timerHandle) { clearInterval(this.timerHandle); this.timerHandle = null; }
  }
  private onTimerExpired(): void {
    const want = this.current();
    if (!want) return;
    this.toasts.info(`⏱ Time's up — ${want.name}`);
    this.markWrong(want);
  }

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
  setFlagOutlineQuestion(q: FlagOutlineQuestion): void {
    this.flagOutlineQuestion.set(q);
    this.bothCountryInput = '';
    this.bothCapitalInput = '';
  }
  /** True only for the two modes whose prompt uses a flag or an outline (not the map). */
  isFlagOrOutline(): boolean {
    const m = this.mode();
    return m === 'FLAG_ID' || m === 'OUTLINE_ID';
  }
  /** Capital of the currently-asked country, or null. */
  currentCapitalName(): string | null {
    const c = this.current();
    if (!c) return null;
    const e = capitalFor(c.id);
    return e?.name ?? null;
  }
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
    // STUDY mode
    if (this.difficulty() === 'STUDY') {
      // For Flag ID / Outline ID study, build a flashcard queue instead of showing the map
      if (this.isFlagOrOutline()) {
        this.buildStudyQueue();
        this.started.set(true);
        return;
      }
      // Classic study: enter map view with labels shown, no game flow
      this.started.set(true);
      this.whenSvgReady(() => {
        if (this.view() === 'GLOBE') this.attachGlobeDrag();
        else this.attachFlatZoom();
      });
      return;
    }

    // All modes honor the chosen region (incl. Flag/Outline).
    const list = countriesForRegion(this.region());
    let available = list;

    // Map-based modes (Name-this / Find-this / Outline) need geometry data.
    // Flag ID does NOT — it only needs a flag URL, so small countries that aren't
    // in the simplified 110m world-atlas still work (Monaco, Vatican, Nauru, etc).
    const needsGeometry = this.mode() === 'NAME_THIS'
                       || this.mode() === 'FIND_THIS'
                       || this.mode() === 'OUTLINE_ID';
    if (needsGeometry) {
      available = available.filter(c => this.features().some(f => String(f.id) === c.id));
    }

    // Flag ID: filter out countries that have no flag URL at all (shouldn't happen but safe)
    if (this.mode() === 'FLAG_ID') {
      available = available.filter(c => this.flagFor(c.id) != null);
    }

    // Flag ID in PRACTICE/EXAM also excludes the unreliable flags (still OK for STUDY).
    if (this.mode() === 'FLAG_ID' && this.difficulty() !== 'STUDY') {
      available = available.filter(c => !this.FLAG_PRACTICE_EXCLUDED.has(c.id));
    }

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
    this.wrongCountries.set([]);
    this.revealedName.set(null);
    this.guessInput = '';
    this.started.set(true);
    this.startTime = Date.now();
    if (this.timerEnabled()) this.startTimer();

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

  /** Dismiss the reveal and move to the next question. Called from Enter key or the Next button. */
  continueAfterReveal(): void {
    if (!this.revealLock()) return;
    this.revealedName.set(null);
    this.revealLock.set(false);
    this.advance();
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
    if (this.revealLock()) return;   // ignore map clicks during reveal pause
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

  submitName(): void { this.submitGuess(); }
  submitGuess(): void {
    if (!this.started()) return;
    if (this.revealLock()) return;    // ignore submits during reveal pause
    if (this.mode() === 'FIND_THIS') return;
    const want = this.current();
    if (!want) return;

    // Flag / Outline modes support country / capital / both sub-questions
    if (this.mode() === 'FLAG_ID' || this.mode() === 'OUTLINE_ID') {
      const sub = this.flagOutlineQuestion();
      if (sub === 'COUNTRY') {
        const g = this.guessInput.trim();
        if (!g) return;
        if (matchesCountry(g, want)) this.markCorrect(want);
        else this.markWrong(want);
      } else if (sub === 'CAPITAL') {
        const g = this.guessInput.trim();
        if (!g) return;
        if (matchesCapital(g, want.id)) this.markCorrect(want);
        else this.markWrong(want);
      } else {
        // BOTH — both fields must match
        const gc = this.bothCountryInput.trim();
        const gk = this.bothCapitalInput.trim();
        if (!gc || !gk) return;
        const ok = matchesCountry(gc, want) && matchesCapital(gk, want.id);
        if (ok) this.markCorrect(want);
        else this.markWrong(want);
      }
      return;
    }

    // Default NAME_THIS path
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
    if (this.revealLock()) return;              // can't skip during the reveal pause
    const want = this.current();
    if (!want) return;
    this.markWrong(want);
  }

  canSkip(): boolean { return this.difficulty() !== 'EXAM'; }

  private markCorrect(c: CountryMeta): void {
    this.correct.update(n => n + 1);
    this.recordAnswer(c, 'correct');
    this.toasts.success(`✓ ${c.name}`);
    this.leechService.markCorrect(c.id, this.difficulty() === 'EXAM' ? 'EXAM' : 'PRACTICE');
    this.advance();
  }

  private markWrong(c: CountryMeta): void {
    this.wrong.update(n => n + 1);
    this.recordAnswer(c, 'wrong');
    this.wrongCountries.update(list => list.some(x => x.id === c.id) ? list : [...list, c]);
    // Persist to the leech tracker so weak countries bubble up across sessions
    this.leechService.markWrong(c.id, this.difficulty() === 'EXAM' ? 'EXAM' : 'PRACTICE');
    // In PRACTICE, show the correct answer and WAIT for the user.
    // They press Enter (or the button) to continue — no time-based delay to race with.
    if (this.difficulty() === 'PRACTICE') {
      const cap = capitalFor(c.id)?.name;
      const show = this.isFlagOrOutline() && cap
        ? (this.flagOutlineQuestion() === 'CAPITAL' ? `${cap} (${c.name})` : `${c.name} — ${cap}`)
        : c.name;
      this.revealedName.set(show);
      this.revealLock.set(true);     // stays locked until continueAfterReveal() is called
      return;
    }
    // EXAM / other modes advance immediately
    this.advance();
  }

  private recordAnswer(c: CountryMeta, outcome: 'correct' | 'wrong'): void {
    const m = new Map(this.answered());
    m.set(c.id, outcome);
    this.answered.set(m);
  }

  private advance(): void {
    this.guessInput = '';
    this.bothCountryInput = '';
    this.bothCapitalInput = '';
    this.currentIndex.update(n => n + 1);
    if (this.timerEnabled() && this.started()) this.startTimer();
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

  // ===== Study flashcards =====

  private buildStudyQueue(): void {
    // Study respects the selected region (user can pick e.g. Asia → see just Asian flags)
    const list = countriesForRegion(this.region());
    // Flag study uses all countries with flags (geometry not needed).
    // Outline study still needs geometry.
    const available = this.mode() === 'FLAG_ID'
      ? list.filter(c => this.flagFor(c.id) != null)
      : list.filter(c => this.features().some(f => String(f.id) === c.id));
    if (available.length === 0) {
      this.toasts.error('No countries available to study.');
      return;
    }
    const ordered = this.studyShuffled()
      ? [...available].sort(() => Math.random() - 0.5)
      : [...available].sort((a, b) => a.name.localeCompare(b.name));
    this.studyQueue.set(ordered);
    this.studyIndex.set(0);
  }

  /** The currently-shown flashcard country, or null if the queue is empty. */
  studyCurrent(): CountryMeta | null {
    const q = this.studyQueue();
    const i = this.studyIndex();
    return (i >= 0 && i < q.length) ? q[i] : null;
  }

  studyNext(): void {
    const q = this.studyQueue();
    if (q.length === 0) return;
    this.studyIndex.update(i => (i + 1) % q.length);
  }
  studyPrev(): void {
    const q = this.studyQueue();
    if (q.length === 0) return;
    this.studyIndex.update(i => (i - 1 + q.length) % q.length);
  }
  studyGoTo(index: number): void {
    const q = this.studyQueue();
    if (q.length === 0) return;
    const clamped = Math.max(0, Math.min(index, q.length - 1));
    this.studyIndex.set(clamped);
  }
  setStudyShuffled(shuffled: boolean): void {
    this.studyShuffled.set(shuffled);
    this.buildStudyQueue();
  }
  openGridModal(): void { this.showGridModal.set(true); }
  closeGridModal(): void { this.showGridModal.set(false); }
  /** Called when a grid card is clicked — jump the flashcard to that country and close the modal. */
  jumpToCountry(countryId: string): void {
    const idx = this.studyQueue().findIndex(c => c.id === countryId);
    if (idx >= 0) { this.studyIndex.set(idx); this.closeGridModal(); }
  }
  capitalForId(id: string): string | null { return capitalFor(id)?.name ?? null; }
  studyReshuffle(): void {
    this.buildStudyQueue();
  }
  /** Capital name of the currently-browsed study card. */
  studyCurrentCapital(): string | null {
    const c = this.studyCurrent();
    if (!c) return null;
    return capitalFor(c.id)?.name ?? null;
  }

  /** Start a round focusing only on the user's persistent leech countries. */
  startLeechReview(): void {
    const ids = this.leechService.leechIds();
    if (ids.length === 0) {
      this.toasts.info('No geography leeches yet — keep practicing!');
      return;
    }
    const available = COUNTRIES.filter(c => ids.includes(c.id))
                               .filter(c => this.features().some(f => String(f.id) === c.id));
    if (available.length === 0) {
      this.toasts.error('Leech countries are not loaded on the map.');
      return;
    }
    const shuffled = [...available].sort(() => Math.random() - 0.5);
    this.queue.set(shuffled);
    this.currentIndex.set(0);
    this.correct.set(0);
    this.wrong.set(0);
    this.answered.set(new Map());
    this.wrongCountries.set([]);
    this.revealedName.set(null);
    this.guessInput = '';
    this.bothCountryInput = '';
    this.bothCapitalInput = '';
    // Force into Practice mode for leech review (wrong answers reveal)
    this.difficulty.set('PRACTICE');
    this.started.set(true);
    this.startTime = Date.now();
    if (this.timerEnabled()) this.startTimer();
    this.whenSvgReady(() => {
      if (this.view() === 'GLOBE') { this.attachGlobeDrag(); this.rotateToCurrent(); }
      else this.attachFlatZoom();
    });
    this.toasts.success(`🩹 Reviewing ${shuffled.length} weak countries`);
  }

    /** Restart the round with only the countries the user got wrong. */
  retryWronged(): void {
    const wrongs = this.wrongCountries();
    if (wrongs.length === 0) {
      this.toasts.info('Nothing to retry — you got everything right!');
      return;
    }
    const shuffled = [...wrongs].sort(() => Math.random() - 0.5);
    this.queue.set(shuffled);
    this.currentIndex.set(0);
    this.correct.set(0);
    this.wrong.set(0);
    this.answered.set(new Map());
    this.wrongCountries.set([]);
    this.revealedName.set(null);
    this.guessInput = '';
    this.bothCountryInput = '';
    this.bothCapitalInput = '';
    this.startTime = Date.now();
    if (this.timerEnabled()) this.startTimer();
    this.whenSvgReady(() => {
      if (this.view() === 'GLOBE') { this.attachGlobeDrag(); this.rotateToCurrent(); }
      else this.attachFlatZoom();
    });
    this.toasts.success(`Retrying ${wrongs.length} wrong question${wrongs.length === 1 ? '' : 's'}`);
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
