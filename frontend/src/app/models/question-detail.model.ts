import { QuestionType, ScoringMode } from './exam.model';

export interface ChoiceDetail {
  id: number;
  text: string;
  correct: boolean;
  displayOrder: number;
  imageUrl: string | null;
}

export interface MatchPairDetail {
  id: number;
  leftText: string;
  rightText: string;
  displayOrder: number;
}

export interface QuestionDetail {
  id: number;
  categoryId: number;
  categoryName: string;
  type: QuestionType;
  text: string;
  explanation: string | null;
  imageUrl: string | null;
  hint: string | null;
  points: number;
  scoringMode: ScoringMode;
  correctAnswerText: string | null;
  acceptedAnswers: string[];
  choices: ChoiceDetail[];
  matchPairs: MatchPairDetail[];
}

export interface ChoiceInput {
  text: string;
  correct: boolean;
  imageUrl?: string | null;
}

export interface PairInput {
  left: string;
  right: string;
}

export interface CreateQuestionRequest {
  categoryId: number;
  type: QuestionType;
  text: string;
  explanation?: string | null;
  imageUrl?: string | null;
  hint?: string | null;
  points?: number;
  scoringMode?: ScoringMode;
  answer?: string[] | null;
  items?: string[] | null;
  choices?: ChoiceInput[];
  pairs?: PairInput[];
}

export interface UpdateQuestionRequest {
  text: string;
  explanation?: string | null;
  imageUrl?: string | null;
  hint?: string | null;
  points?: number;
  scoringMode?: ScoringMode;
  answer?: string[] | null;
  items?: string[] | null;
  choices?: ChoiceInput[];
  pairs?: PairInput[];
}

export interface UpdateCategoryRequest {
  name: string;
  description?: string | null;
  timeLimitMinutes?: number | null;
}
