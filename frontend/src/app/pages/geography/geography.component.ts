import { Component, ElementRef, OnInit, ViewChild, inject, signal, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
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

  // ===== Settings =====
  mode = signal<GameMode>('NAME_THIS');
  view = signal<ViewMode>('FLAT');
  region = signal<GeoRegion>('WORLD');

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

  // Transform-only state (for render loop)
  countryPaths = signal<{ id: string; d: string }[]>([]);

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
      this.rotation(); this.view(); this.features();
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

  setupProjection(): void {
    if (this.view() === 'FLAT') {
      this.projection = geoEquirectangular()
        .scale(150)
        .translate([this.width / 2, this.height / 2]);
    } else {
      this.projection = geoOrthographic()
        .scale(240)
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
  }

  // ===== View controls =====

  setView(v: ViewMode): void {
    this.view.set(v);
    this.setupProjection();
    this.rebuildPaths();
    queueMicrotask(() => {
      if (v === 'GLOBE') this.attachGlobeDrag();
      else this.attachFlatZoom();
    });
  }

  setMode(m: GameMode): void { this.mode.set(m); }
  setRegion(r: GeoRegion): void { this.region.set(r); }

  /** Attach d3-zoom to the flat map. Called after view switches to FLAT. */
  attachFlatZoom(): void {
    const svg = this.mapSvgRef?.nativeElement;
    const g = this.countriesGroupRef?.nativeElement;
    if (!svg || !g) return;
    const sel = select(svg);
    const groupSel = select(g);
    this.zoomBehavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.5, 10])
      .filter((event: any) => {
        // Don't start a zoom when clicking the zoom buttons (they have .zoom-btn class)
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

  zoomIn(): void {
    const svg = this.mapSvgRef?.nativeElement;
    if (!svg || !this.zoomBehavior) return;
    this.zoomBehavior.scaleBy(select(svg), 1.5);
  }

  zoomOut(): void {
    const svg = this.mapSvgRef?.nativeElement;
    if (!svg || !this.zoomBehavior) return;
    this.zoomBehavior.scaleBy(select(svg), 1 / 1.5);
  }

  resetZoom(): void {
    const svg = this.mapSvgRef?.nativeElement;
    if (!svg || !this.zoomBehavior) return;
    this.zoomBehavior.transform(select(svg), zoomIdentity);
  }

  attachGlobeDrag(): void {
    const svg = this.mapSvgRef?.nativeElement;
    if (!svg) return;
    const sel = select(svg);
    sel.call(drag<SVGSVGElement, unknown>()
      .on('drag', (event) => {
        const [yaw, pitch, roll] = this.rotation();
        const newYaw = yaw + event.dx * 0.5;
        const newPitch = Math.max(-90, Math.min(90, pitch - event.dy * 0.5));
        this.rotation.set([newYaw, newPitch, roll]);
      })
    );
  }

  // ===== Game flow =====

  start(): void {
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
    queueMicrotask(() => {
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
    if (!this.started()) return;
    if (this.mode() !== 'FIND_THIS') return;
    const want = this.current();
    if (!want) return;
    if (this.answered().has(want.id)) return;  // already processed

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
    const want = this.current();
    if (!want) return;
    this.markWrong(want);
  }

  private markCorrect(c: CountryMeta): void {
    this.correct.update(n => n + 1);
    this.recordAnswer(c, 'correct');
    this.toasts.success(`✓ ${c.name}`);
    this.advance();
  }

  private markWrong(c: CountryMeta): void {
    this.wrong.update(n => n + 1);
    this.recordAnswer(c, 'wrong');
    this.revealedName.set(c.name);
    setTimeout(() => this.revealedName.set(null), 1500);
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
    this.http.post('/api/geography/scores', {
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

  isCurrentCountry(id: string): boolean {
    const c = this.current();
    return !!c && c.id === id && this.mode() === 'FIND_THIS';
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
