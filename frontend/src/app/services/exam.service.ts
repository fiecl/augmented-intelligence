import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  AnswerResult,
  ExamSessionDto,
  StartExamRequest,
  SubmitAnswerRequest
} from '../models/exam.model';
import { SessionDetail } from '../models/session-detail.model';

@Injectable({ providedIn: 'root' })
export class ExamService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/api/exams`;

  start(req: StartExamRequest): Observable<ExamSessionDto> {
    return this.http.post<ExamSessionDto>(`${this.baseUrl}/start`, req);
  }

  submitAnswer(req: SubmitAnswerRequest): Observable<AnswerResult> {
    return this.http.post<AnswerResult>(`${this.baseUrl}/answer`, req);
  }

  complete(sessionId: number): Observable<ExamSessionDto> {
    return this.http.post<ExamSessionDto>(`${this.baseUrl}/${sessionId}/complete`, {});
  }

  history(): Observable<ExamSessionDto[]> {
    return this.http.get<ExamSessionDto[]>(`${this.baseUrl}/history`);
  }

  sessionDetail(sessionId: number): Observable<SessionDetail> {
    return this.http.get<SessionDetail>(`${this.baseUrl}/sessions/${sessionId}`);
  }

  deleteSession(sessionId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${sessionId}`);
  }
}
