import { QuestionType } from './exam.model';

export interface ChoiceDetail {
  id: number;
  text: string;
  correct: boolean;
  displayOrder: number;
}

export interface QuestionDetail {
  id: number;
  categoryId: number;
  categoryName: string;
  type: QuestionType;
  text: string;
  explanation: string | null;
  correctAnswerText: string | null;
  choices: ChoiceDetail[];
}

export interface ChoiceInput {
  text: string;
  correct: boolean;
}

export interface CreateQuestionRequest {
  categoryId: number;
  type: QuestionType;
  text: string;
  explanation?: string | null;
  answer?: string | null;
  choices?: ChoiceInput[];
}

export interface UpdateQuestionRequest {
  text: string;
  explanation?: string | null;
  answer?: string | null;
  choices?: ChoiceInput[];
}

export interface UpdateCategoryRequest {
  name: string;
  description?: string | null;
}
