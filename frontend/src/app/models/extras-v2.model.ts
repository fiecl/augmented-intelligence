export interface AchievementModel {
  code: string; title: string; description: string; icon: string; earnedAt: string;
}
export interface AchievementCatalogItem {
  code: string; title: string; description: string; icon: string;
  earned: boolean; earnedAt: string | null;
}
export interface SearchResult {
  questionId: number; categoryId: number | null; categoryName: string;
  questionText: string;
  correctAnswerText: string | null;
  hasImage: boolean;
  type: string; difficulty: string | null; favorite: boolean;
}
export interface StudyPlan {
  categoryId: number; categoryName: string;
  daysToExam: number | null; totalQuestions: number; neverAnswered: number;
  questionsPerDay: number; recommendation: string;
}
export interface CategoryMastery {
  categoryId: number; categoryName: string;
  totalAnswers: number; correctAnswers: number;
  accuracy: number; level: 'NEW' | 'STRUGGLING' | 'LEARNING' | 'PROFICIENT' | 'MASTERED';
}
export interface WeeklyGoal {
  weeklyGoal: number; answeredThisWeek: number; pctComplete: number;
}

export interface Leech {
  questionId: number; categoryId: number | null; categoryName: string | null;
  questionText: string; type: string; difficulty: string | null;
  timesAnswered: number; timesWrong: number;
  accuracy: number; consecutiveWrong: number;
  correctAnswerPreview: string | null;
}

export interface HeatmapCell { date: string; count: number; }

export interface TrendPoint { bucketStart: string; answered: number; correct: number; accuracy: number; }
export interface TrendSeries { categoryId: number; categoryName: string; points: TrendPoint[]; }
