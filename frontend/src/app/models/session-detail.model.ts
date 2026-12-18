import { ExamMode, QuestionType } from './exam.model';
import { ChoiceDetail, MatchPairDetail } from './question-detail.model';

export interface AnsweredQuestion {
  questionId: number;
  type: QuestionType;
  questionText: string;
  imageUrl: string | null;
  hint: string | null;
  notes: string | null;
  userAnswer: string | null;
  correctAnswer: string | null;
  acceptedAnswers: string[];
  choices: ChoiceDetail[];
  matchPairs: MatchPairDetail[];
  correct: boolean;
  pointsEarned: number;
  pointsPossible: number;
  explanation: string | null;
  answeredAt: string;
}

export interface SessionDetail {
  sessionId: number;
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
  answers: AnsweredQuestion[];
}
