export type QuestionType = 'IDENTIFICATION' | 'MULTIPLE_CHOICE';
export type ExamMode = 'PRACTICE' | 'ACTUAL';

export interface ChoiceDto {
  id: number;
  text: string;
}

export interface QuestionDto {
  id: number;
  type: QuestionType;
  text: string;
  choices: ChoiceDto[];
}

export interface StartExamRequest {
  categoryId: number;
  mode: ExamMode;
  questionLimit?: number;
}

export interface SubmitAnswerRequest {
  sessionId: number | null;
  questionId: number;
  choiceId?: number;
  textAnswer?: string;
}

export interface AnswerResult {
  questionId: number;
  correct: boolean;
  correctAnswer: string | null;
  explanation: string | null;
}

export interface ExamSessionDto {
  sessionId: number | null;
  mode: ExamMode;
  categoryId: number;
  categoryName: string;
  startedAt: string;
  completedAt: string | null;
  totalQuestions: number;
  correctCount: number;
  questions: QuestionDto[];
}
