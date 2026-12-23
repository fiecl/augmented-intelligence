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

export interface ClozeBlank {
  blankIndex: number;
  acceptedAnswers: string[];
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
  favorite: boolean;
  notes: string | null;
  correctAnswerText: string | null;
  acceptedAnswers: string[];
  clozeBlanks: ClozeBlank[];
  orderingItems: string[];
  choices: ChoiceDetail[];
  matchPairs: MatchPairDetail[];
  difficulty: string | null;
  images: string[];
  updatedAt: string;  // ISO timestamp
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

export interface ClozeBlankInput {
  accepted: string[];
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
  favorite?: boolean;
  notes?: string | null;
  answer?: string[] | null;
  items?: string[] | null;
  choices?: ChoiceInput[];
  pairs?: PairInput[];
  blanks?: ClozeBlankInput[];
  difficulty?: string | null;
  images?: string[];
}

export interface UpdateQuestionRequest {
  text: string;
  explanation?: string | null;
  imageUrl?: string | null;
  hint?: string | null;
  points?: number;
  scoringMode?: ScoringMode;
  favorite?: boolean;
  notes?: string | null;
  answer?: string[] | null;
  items?: string[] | null;
  choices?: ChoiceInput[];
  pairs?: PairInput[];
  blanks?: ClozeBlankInput[];
  difficulty?: string | null;
  images?: string[];
}

export interface UpdateCategoryRequest {
  name: string;
  description?: string | null;
  timeLimitMinutes?: number | null;
  favorite?: boolean;
  examDate?: string | null;    // ISO YYYY-MM-DD
  parentId?: number | null;
  srsEnabled?: boolean | null;
  perQuestionSeconds?: number | null;
}
