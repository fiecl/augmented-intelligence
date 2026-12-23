import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class SrsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/srs`;

  dueInCategory(categoryId: number): Observable<number[]> {
    return this.http.get<number[]>(`${this.baseUrl}/due/category/${categoryId}`);
  }

  dueAll(): Observable<number[]> {
    return this.http.get<number[]>(`${this.baseUrl}/due/all`);
  }

  dueCountsByCategory(): Observable<Record<number, number>> {
    return this.http.get<Record<number, number>>(`${this.baseUrl}/due-counts`);
  }
}
