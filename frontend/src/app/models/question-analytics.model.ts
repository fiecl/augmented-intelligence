export interface QuestionAnalytics {
  questionId: number;
  categoryId: number;
  categoryName: string;
  questionText: string;
  type: string;
  difficulty: string | null;
  favorite: boolean;
  timesAnswered: number;
  timesFullyCorrect: number;
  timesWrong: number;
  lastAnsweredAt: string | null;
  correctAnswerText: string | null;
}
