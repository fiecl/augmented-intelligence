export type QuestionType =
  | 'IDENTIFICATION'
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'
  | 'ENUMERATION'
  | 'MULTI_SELECT'
  | 'MATCHING';

export type ScoringMode = 'BINARY' | 'PARTIAL' | 'RIGHT_MINUS_WRONG';

export type ExamMode = 'PRACTICE' | 'ACTUAL';

export interface ChoiceDto {
  id: number;
  text: string;
  imageUrl: string | null;
}

export interface MatchItemDto {
  id: number;
  text: string;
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
}

export interface StartExamRequest {
  categoryId: number;
  mode: ExamMode;
  questionLimit?: number;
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
}

export interface CorrectMatchPair {
  leftText: string;
  rightText: string;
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
  timeExpired: boolean;
  totalQuestions: number;
  correctCount: number;
  pointsEarned: number;
  pointsPossible: number;
  questions: QuestionDto[];
}
