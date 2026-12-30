import { Component, HostListener, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { geoPath, geoMercator } from 'd3-geo';
import * as topojson from 'topojson-client';
import { COUNTRIES, CountryMeta, GeoRegion } from '../../data/countries';
import { flagUrlFor } from '../../data/country-iso2';
import { capitalFor } from '../../data/country-capitals';
import { GeographyLeechService } from '../../services/geography-leech.service';

type BrowseMode = 'FLAG_ID' | 'OUTLINE_ID';

interface Feature {
  id: string;
  geometry: any;
  properties: { name?: string };
}

@Component({
  selector: 'app-geography-browse',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './geography-browse.component.html',
  styleUrl: './geography-browse.component.scss'
})
export class GeographyBrowseComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  readonly leechService = inject(GeographyLeechService);

  mode = signal<BrowseMode>('FLAG_ID');
  features = signal<Feature[]>([]);
  mapReady = signal(false);
  region = signal<GeoRegion>('WORLD');
  searchText = signal('');
  favoriteIds = signal<Set<string>>(this.loadFavorites());
  showFavoritesOnly = signal(false);

  private readonly FAVORITES_KEY = 'geo.browse.favorites';
  private loadFavorites(): Set<string> {
    try {
      const raw = localStorage.getItem(this.FAVORITES_KEY);
      if (!raw) return new Set();
      return new Set(JSON.parse(raw) as string[]);
    } catch { return new Set(); }
  }
  private persistFavorites(): void {
    try {
      localStorage.setItem(this.FAVORITES_KEY, JSON.stringify(Array.from(this.favoriteIds())));
    } catch {}
  }
  isFavorite(countryId: string): boolean { return this.favoriteIds().has(countryId); }
  toggleFavorite(countryId: string, event?: Event): void {
    event?.stopPropagation();
    event?.preventDefault();
    const next = new Set(this.favoriteIds());
    if (next.has(countryId)) next.delete(countryId);
    else next.add(countryId);
    this.favoriteIds.set(next);
    this.persistFavorites();
  }
  favoriteCount(): number { return this.favoriteIds().size; }

  readonly regionList: GeoRegion[] = ['WORLD', 'EUROPE', 'ASIA', 'AFRICA', 'AMERICAS', 'OCEANIA'];
  readonly regionLabels: Record<GeoRegion, string> = {
    WORLD: '🌍 World',
    EUROPE: '🇪🇺 Europe',
    ASIA: '🌏 Asia',
    AFRICA: '🌍 Africa',
    AMERICAS: '🌎 Americas',
    OCEANIA: '🏝 Oceania',
  };

  featureById = computed<Map<string, Feature>>(() => {
    const m = new Map<string, Feature>();
    for (const f of this.features()) m.set(String(f.id), f);
    return m;
  });

  /** Favorites shown in the current region+search filter (NOT narrowed by favorites-only). */
  favoritesVisible = computed<CountryMeta[]>(() => {
    const favs = this.favoriteIds();
    return this.filtered().filter(c => favs.has(c.id));
  });
  /** Non-favorites in the current region+search filter. */
  nonFavoritesVisible = computed<CountryMeta[]>(() => {
    const favs = this.favoriteIds();
    return this.filtered().filter(c => !favs.has(c.id));
  });

  filtered = computed<CountryMeta[]>(() => {
    const q = this.searchText().trim().toLowerCase();
    const r = this.region();
    const favOnly = this.showFavoritesOnly();
    const favs = this.favoriteIds();
    const list = COUNTRIES.filter(c => {
      if (r !== 'WORLD' && c.region !== r) return false;
      if (favOnly && !favs.has(c.id)) return false;
      if (q) {
        const haystack = `${c.name} ${(c.aliases || []).join(' ')}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
    // Favorites first, then alphabetical
    return list.sort((a, b) => {
      const af = favs.has(a.id) ? 1 : 0;
      const bf = favs.has(b.id) ? 1 : 0;
      if (af !== bf) return bf - af;
      return a.name.localeCompare(b.name);
    });
  });

  ngOnInit(): void {
    // Honor ?mode= + ?region= query params for deep-linking
    const modeParam = this.route.snapshot.queryParamMap.get('mode');
    if (modeParam === 'FLAG_ID' || modeParam === 'OUTLINE_ID') this.mode.set(modeParam);
    const regionParam = this.route.snapshot.queryParamMap.get('region') as GeoRegion | null;
    if (regionParam && this.regionList.includes(regionParam)) {
      this.region.set(regionParam);
    }

    this.http.get<any>('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')
      .subscribe({
        next: topo => {
          const geo = topojson.feature(topo, topo.objects.countries) as any;
          this.features.set(geo.features as Feature[]);
          this.mapReady.set(true);
        },
        error: () => this.mapReady.set(true)
      });
  }

  setMode(m: BrowseMode): void { this.mode.set(m); }
  setRegion(r: GeoRegion): void { this.region.set(r); }

  flagFor(id: string): string | null { return flagUrlFor(id, 320); }
  capitalFor(id: string): string | null { return capitalFor(id)?.name ?? null; }

  /** Only used by outline mode — same scatter-polygon logic as the main component. */
  rawPathFor(feat: Feature): string {
    const geometry = this.focusGeometry(feat);
    const proj = geoMercator().fitExtent([[12, 12], [388, 288]], geometry);
    const path = geoPath(proj);
    return path(geometry) || '';
  }

  private focusGeometry(feat: Feature): any {
    const g = feat.geometry;
    if (!g) return g;
    const scatteredIds = new Set(['250','242','554','578','840','643','528','826','724','620']);
    if (!scatteredIds.has(feat.id) || g.type !== 'MultiPolygon') return g;
    const polygons: number[][][][] = g.coordinates;
    let bestIdx = 0, bestArea = 0;
    for (let i = 0; i < polygons.length; i++) {
      const ring = polygons[i][0];
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const [x, y] of ring) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      const area = (maxX - minX) * (maxY - minY);
      if (area > bestArea) { bestArea = area; bestIdx = i; }
    }
    return { type: 'Polygon', coordinates: polygons[bestIdx] };
  }

  clearFilters(): void {
    this.searchText.set('');
    this.region.set('WORLD');
    this.showFavoritesOnly.set(false);
  }
}
