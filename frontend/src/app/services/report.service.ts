import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { QuestionReport, SubmitReportRequest } from '../models/question-report.model';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/reports`;

  submit(questionId: number, req: SubmitReportRequest): Observable<QuestionReport> {
    return this.http.post<QuestionReport>(`${this.baseUrl}/questions/${questionId}`, req);
  }

  listOpen(): Observable<QuestionReport[]> {
    return this.http.get<QuestionReport[]>(`${this.baseUrl}/open`);
  }

  reportedIdsForCategory(categoryId: number): Observable<number[]> {
    return this.http.get<number[]>(`${this.baseUrl}/category/${categoryId}/question-ids`);
  }

  resolve(reportId: number): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/${reportId}/resolve`, {});
  }
}
