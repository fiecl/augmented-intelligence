export interface QuickFireSession {
  sessionId: number;
  startedAt: string;
  completedAt: string | null;
  totalQuestions: number;
  correctCount: number;
  accuracy: number;
}

export interface QuickFireQuestionStat {
  questionId: number;
  questionText: string;
  correctAnswerText: string | null;
  totalAttempts: number;
  wrongCount: number;
  wrongRate: number;
}
