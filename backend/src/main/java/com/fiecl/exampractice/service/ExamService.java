package com.fiecl.exampractice.service;

import com.fiecl.exampractice.domain.*;
import com.fiecl.exampractice.dto.*;
import com.fiecl.exampractice.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Orchestrates exam lifecycle:
 *   - start (random question set)
 *   - submit (grade + feedback)
 *   - complete (finalize score)
 *
 * PRACTICE mode: no persistence of session or answers.
 * ACTUAL mode:   session + each answer saved.
 */
@Service
@RequiredArgsConstructor
public class ExamService {

    private static final int DEFAULT_QUESTION_LIMIT = 10;

    private final CategoryRepository categoryRepository;
    private final QuestionRepository questionRepository;
    private final ExamSessionRepository sessionRepository;
    private final UserRepository userRepository;

    @Transactional
    public ExamSessionDto startExam(String username, StartExamRequest req) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));

        Category category = categoryRepository.findById(req.categoryId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));

        int limit = req.questionLimit() != null ? req.questionLimit() : DEFAULT_QUESTION_LIMIT;
        List<Question> questions = questionRepository.findRandomByCategory(category.getId(), limit);
        if (questions.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No questions in this category yet");
        }

        List<QuestionDto> questionDtos = questions.stream().map(this::toQuestionDto).toList();

        Long sessionId = null;
        Instant startedAt = Instant.now();

        if (req.mode() == ExamMode.ACTUAL) {
            ExamSession session = ExamSession.builder()
                    .user(user)
                    .category(category)
                    .mode(ExamMode.ACTUAL)
                    .startedAt(startedAt)
                    .totalQuestions(questions.size())
                    .correctCount(0)
                    .build();
            session = sessionRepository.save(session);
            sessionId = session.getId();
        }

        return new ExamSessionDto(
                sessionId,
                req.mode(),
                category.getId(),
                category.getName(),
                startedAt,
                null,
                questions.size(),
                0,
                questionDtos
        );
    }

    @Transactional
    public AnswerResultDto submitAnswer(String username, SubmitAnswerRequest req) {
        Question question = questionRepository.findById(req.questionId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Question not found"));

        boolean correct;
        String correctAnswerDisplay;
        String userAnswerText;

        if (question.getQuestionType() == QuestionType.MULTIPLE_CHOICE) {
            if (req.choiceId() == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "choiceId required for MULTIPLE_CHOICE");
            }
            QuestionChoice chosen = question.getChoices().stream()
                    .filter(c -> c.getId().equals(req.choiceId()))
                    .findFirst()
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "Choice does not belong to this question"));
            correct = chosen.isCorrect();
            userAnswerText = chosen.getChoiceText();
            correctAnswerDisplay = question.getChoices().stream()
                    .filter(QuestionChoice::isCorrect)
                    .findFirst()
                    .map(QuestionChoice::getChoiceText)
                    .orElse(null);
        } else { // IDENTIFICATION
            if (req.textAnswer() == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "textAnswer required for IDENTIFICATION");
            }
            userAnswerText = req.textAnswer();
            correct = normalize(req.textAnswer()).equals(normalize(question.getCorrectAnswerText()));
            correctAnswerDisplay = question.getCorrectAnswerText();
        }

        // Persist answer if this is an ACTUAL session
        if (req.sessionId() != null) {
            ExamSession session = sessionRepository.findById(req.sessionId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));

            if (!session.getUser().getUsername().equals(username)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your session");
            }

            ExamAnswer answer = ExamAnswer.builder()
                    .question(question)
                    .userAnswer(userAnswerText)
                    .correct(correct)
                    .build();
            session.addAnswer(answer);
            if (correct) {
                session.setCorrectCount(session.getCorrectCount() + 1);
            }
        }

        return new AnswerResultDto(
                question.getId(),
                correct,
                correctAnswerDisplay,
                question.getExplanation()
        );
    }

    @Transactional
    public ExamSessionDto completeSession(String username, Long sessionId) {
        ExamSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));

        if (!session.getUser().getUsername().equals(username)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your session");
        }

        session.setCompletedAt(Instant.now());

        return new ExamSessionDto(
                session.getId(),
                session.getMode(),
                session.getCategory().getId(),
                session.getCategory().getName(),
                session.getStartedAt(),
                session.getCompletedAt(),
                session.getTotalQuestions(),
                session.getCorrectCount(),
                List.of()
        );
    }

    @Transactional
    public void deleteSession(String username, Long sessionId) {
        ExamSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));

        if (!session.getUser().getUsername().equals(username)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your session");
        }
        sessionRepository.delete(session);
    }

    @Transactional(readOnly = true)
    public List<ExamSessionDto> listHistory(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));

        return sessionRepository.findByUserIdOrderByStartedAtDesc(user.getId()).stream()
                .map(s -> new ExamSessionDto(
                        s.getId(),
                        s.getMode(),
                        s.getCategory().getId(),
                        s.getCategory().getName(),
                        s.getStartedAt(),
                        s.getCompletedAt(),
                        s.getTotalQuestions(),
                        s.getCorrectCount(),
                        List.of()
                ))
                .toList();
    }

    private QuestionDto toQuestionDto(Question q) {
        List<ChoiceDto> choices;
        if (q.getQuestionType() == QuestionType.MULTIPLE_CHOICE) {
            // Shuffle per request so the correct answer isn't always in the same slot
            List<ChoiceDto> shuffled = new ArrayList<>(
                    q.getChoices().stream()
                            .map(c -> new ChoiceDto(c.getId(), c.getChoiceText()))
                            .toList()
            );
            Collections.shuffle(shuffled);
            choices = shuffled;
        } else {
            choices = List.of();
        }
        return new QuestionDto(q.getId(), q.getQuestionType(), q.getQuestionText(), choices);
    }

    private static String normalize(String s) {
        return s == null ? "" : s.trim().toLowerCase();
    }
}
