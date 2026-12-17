export interface SessionPoint {
  sessionId: number;
  categoryId: number;
  categoryName: string;
  completedAt: string;
  scorePercent: number;
  pointsEarned: number;
  pointsPossible: number;
}

export interface CategoryBreakdown {
  categoryId: number;
  categoryName: string;
  sessions: number;
  averageScorePercent: number;
  bestScorePercent: number;
  lastCompletedAt: string | null;
}

export interface Stats {
  totalSessions: number;
  totalQuestionsAnswered: number;
  averageScorePercent: number;
  sessionsOverTime: SessionPoint[];
  perCategory: CategoryBreakdown[];
}
