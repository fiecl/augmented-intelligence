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
  srsEnabled: boolean;
  perQuestionSeconds: number | null;
  srsDueCount?: number;        // enriched client-side from /api/srs/due-counts
}

export interface CategoryNode extends Category {
  children: CategoryNode[];
  depth: number;
}
