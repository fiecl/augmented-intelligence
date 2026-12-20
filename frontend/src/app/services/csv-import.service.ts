import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CsvImportRequest, CsvImportResult } from '../models/csv-import.model';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class CsvImportService {
  private readonly http = inject(HttpClient);
  importCsv(req: CsvImportRequest): Observable<CsvImportResult> {
    return this.http.post<CsvImportResult>(`${environment.apiBaseUrl}/api/import/csv`, req);
  }
}
