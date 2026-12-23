export type QuestionType =
  | 'IDENTIFICATION'
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'
  | 'ENUMERATION'
  | 'MULTI_SELECT'
  | 'MATCHING'
  | 'CLOZE'
  | 'ORDERING';

export type ScoringMode = 'BINARY' | 'PARTIAL' | 'RIGHT_MINUS_WRONG';

export type ExamMode = 'PRACTICE' | 'ACTUAL' | 'QUICKFIRE' | 'SIMULATION' | 'INTERLEAVED' | 'LEECH_REVIEW';

export interface ChoiceDto {
  id: number;
  text: string;
  imageUrl: string | null;
}

export interface MatchItemDto {
  id: number;
  text: string;
}

export interface OrderingItemDto {
  id: number;
  text: string;
  correctPosition: number;
}

export interface QuestionDto {
  id: number;
  type: QuestionType;
  text: string;
  imageUrl: string | null;
  hint: string | null;
  points: number;
  choices: ChoiceDto[];
  expectedCount: number | null;
  leftItems: MatchItemDto[] | null;
  rightItems: MatchItemDto[] | null;
  clozeBlankCount: number | null;
  orderingItems: OrderingItemDto[] | null;
  difficulty: string | null;
  images: string[];
}

export interface StartExamRequest {
  /** Null = "across all categories" (only valid with favoritesOnly=true, tagId, or random mix). */
  categoryId: number | null;
  mode: ExamMode;
  questionLimit?: number;
  favoritesOnly?: boolean;
  /** If set, use exactly these questions (e.g. "retake only what I got wrong"). */
  questionIds?: number[];
  /** INTERLEAVED mode: draw questions from this set of categories. */
  categoryIds?: number[];
}

export interface MatchSubmission {
  leftId: number;
  rightId: number;
}

export interface SubmitAnswerRequest {
  sessionId: number | null;
  questionId: number;
  choiceId?: number;
  choiceIds?: number[];
  textAnswer?: string;
  textAnswers?: string[];
  matchPairs?: MatchSubmission[];
  orderedItemIds?: number[];
}

export interface CorrectMatchPair {
  leftText: string;
  rightText: string;
}

export interface ClozeBlankResult {
  blankIndex: number;
  userAnswer: string;
  correct: boolean;
  accepted: string[];
}

export interface AnswerResult {
  questionId: number;
  correct: boolean;
  pointsEarned: number;
  pointsPossible: number;
  correctAnswer: string | null;
  explanation: string | null;
  correctChoiceIds: number[] | null;
  expectedItems: string[] | null;
  correctItems: string[] | null;
  missedItems: string[] | null;
  extraItems: string[] | null;
  correctPairs: CorrectMatchPair[] | null;
  clozeBlanks: ClozeBlankResult[] | null;
  correctOrdering: string[] | null;
}

export interface ExamSessionDto {
  sessionId: number | null;
  mode: ExamMode;
  categoryId: number;
  categoryName: string;
  startedAt: string;
  completedAt: string | null;
  expiresAt: string | null;
  timeLimitMinutes: number | null;
  perQuestionSeconds: number | null;
  timeExpired: boolean;
  totalQuestions: number;
  correctCount: number;
  pointsEarned: number;
  pointsPossible: number;
  questions: QuestionDto[];
}
