export interface Category {
  id: number;
  name: string;
  description: string | null;
  timeLimitMinutes: number | null;
  favorite: boolean;
  questionCount: number;
  favoriteQuestionCount: number;
  examDate: string | null;      // ISO date "YYYY-MM-DD"
  parentId: number | null;
  daysToExam: number | null;    // computed by server
}

export interface CategoryNode extends Category {
  children: CategoryNode[];
  depth: number;
}
