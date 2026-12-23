export interface BankHealth {
  totalCategories: number;
  totalQuestions: number;
  neverAnswered: number;
  withImages: number;
  withoutImages: number;
  easy: number;
  medium: number;
  hard: number;
  unsetDifficulty: number;
  categoriesWithoutHard: CategoryGap[];
  categoriesEmpty: CategoryGap[];
}
export interface CategoryGap {
  id: number;
  name: string;
  questionCount: number;
}
