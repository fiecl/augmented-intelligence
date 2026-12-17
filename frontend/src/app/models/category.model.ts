export interface Category {
  id: number;
  name: string;
  description: string | null;
  timeLimitMinutes: number | null;
  questionCount: number;
}
