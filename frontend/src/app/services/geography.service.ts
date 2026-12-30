import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface GeographyScoreDto {
  id: number;
  mode: string;       // NAME_THIS | FIND_THIS | FLAG_ID | OUTLINE_ID
  region: string;     // WORLD | EUROPE | ...
  viewMode: string;   // FLAT | GLOBE
  correctCount: number;
  totalCount: number;
  durationSeconds: number;
  playedAt: string;   // ISO instant
}

@Injectable({ providedIn: 'root' })
export class GeographyService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl + '/api/geography';

  /** Returns the user's recent geography rounds (newest first). */
  recent(): Observable<GeographyScoreDto[]> {
    return this.http.get<GeographyScoreDto[]>(`${this.base}/scores/recent`);
  }
}
