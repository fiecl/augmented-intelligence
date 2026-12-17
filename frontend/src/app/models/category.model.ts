export interface Category {
  id: number;
  name: string;
  description: string | null;
  timeLimitMinutes: number | null;
  favorite: boolean;
  questionCount: number;
  favoriteQuestionCount: number;
}
