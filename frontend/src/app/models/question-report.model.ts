export interface QuestionReport {
  id: number;
  questionId: number;
  questionText: string;
  categoryId: number | null;
  categoryName: string | null;
  reason: string;
  details: string | null;
  resolved: boolean;
  createdAt: string;
}

export interface SubmitReportRequest {
  reason: string;         // TYPO | WRONG_ANSWER | UNCLEAR | OUTDATED | OTHER
  details?: string | null;
}
