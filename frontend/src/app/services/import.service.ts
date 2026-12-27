import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';

export interface ImportResult {
  imported: number;
  category: string;
}

export interface BundleImportResult extends ImportResult {
  imagesExtracted: number;
  warnings: string[];
}

@Injectable({ providedIn: 'root' })
export class ImportService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/import`;

  importQuestions(payload: unknown): Observable<ImportResult> {
    return this.http.post<ImportResult>(`${this.baseUrl}/questions`, payload);
  }

  importBundle(zipFile: File): Observable<BundleImportResult> {
    const fd = new FormData();
    fd.append('file', zipFile);
    return this.http.post<BundleImportResult>(`${this.baseUrl}/questions-bundle`, fd);
  }
}
