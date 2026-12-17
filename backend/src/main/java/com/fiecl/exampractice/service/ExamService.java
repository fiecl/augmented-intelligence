package com.fiecl.exampractice.service;

import com.fiecl.exampractice.domain.*;
import com.fiecl.exampractice.dto.*;
import com.fiecl.exampractice.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ExamService {

    private static final int UNLIMITED = Integer.MAX_VALUE;
    private static final int SCALE = 2;
    /** Grace period for clock skew / network latency when enforcing the timer. */
    private static final Duration SERVER_GRACE = Duration.ofSeconds(3);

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

        int limit = req.questionLimit() != null ? req.questionLimit() : UNLIMITED;
        List<Question> questions = questionRepository.findRandomByCategory(category.getId(), limit);
        if (questions.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No questions in this category yet");
        }

        List<QuestionDto> questionDtos = questions.stream().map(this::toQuestionDto).toList();

        Long sessionId = null;
        Instant startedAt = Instant.now();
        Instant expiresAt = null;
        if (category.getTimeLimitMinutes() != null && category.getTimeLimitMinutes() > 0) {
            expiresAt = startedAt.plus(Duration.ofMinutes(category.getTimeLimitMinutes()));
        }

        BigDecimal pointsPossible = questions.stream()
                .map(Question::getPoints)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        if (req.mode() == ExamMode.ACTUAL) {
            ExamSession session = ExamSession.builder()
                    .user(user)
                    .category(category)
                    .mode(ExamMode.ACTUAL)
                    .startedAt(startedAt)
                    .expiresAt(expiresAt)
                    .totalQuestions(questions.size())
                    .correctCount(0)
                    .pointsEarned(BigDecimal.ZERO)
                    .pointsPossible(pointsPossible)
                    .build();
            session = sessionRepository.save(session);
            sessionId = session.getId();
        }

        return new ExamSessionDto(sessionId, req.mode(), category.getId(), category.getName(),
                startedAt, null, expiresAt, category.getTimeLimitMinutes(), false,
                questions.size(), 0,
                BigDecimal.ZERO, pointsPossible, questionDtos);
    }

    @Transactional
    public AnswerResultDto submitAnswer(String username, SubmitAnswerRequest req) {
        Question question = questionRepository.findById(req.questionId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Question not found"));

        // --- Timer enforcement for ACTUAL sessions ---
        ExamSession session = null;
        if (req.sessionId() != null) {
            session = sessionRepository.findById(req.sessionId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));
            if (!session.getUser().getUsername().equals(username)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your session");
            }
            if (session.getCompletedAt() != null) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "This session is already completed");
            }
            if (session.getExpiresAt() != null
                    && Instant.now().isAfter(session.getExpiresAt().plus(SERVER_GRACE))) {
                // Auto-complete on first expired submit
                session.setTimeExpired(true);
                session.setCompletedAt(Instant.now());
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Time is up — this exam has been automatically submitted.");
            }
        }

        AnswerOutcome outcome = switch (question.getQuestionType()) {
            case MULTIPLE_CHOICE -> gradeMultipleChoice(question, req);
            case IDENTIFICATION -> gradeIdentification(question, req);
            case TRUE_FALSE -> gradeTrueFalse(question, req);
            case ENUMERATION -> gradeEnumeration(question, req);
            case MULTI_SELECT -> gradeMultiSelect(question, req);
            case MATCHING -> gradeMatching(question, req);
        };

        BigDecimal pointsPossible = question.getPoints();
        BigDecimal pointsEarned = computePointsEarned(
                outcome.correctCount, outcome.wrongCount, outcome.totalExpected,
                question.getScoringMode(), pointsPossible);

        boolean fullyCorrect = outcome.correctCount == outcome.totalExpected
                && outcome.wrongCount == 0;

        if (session != null) {
            ExamAnswer answer = ExamAnswer.builder()
                    .question(question)
                    .userAnswer(outcome.userAnswerForLog)
                    .correct(fullyCorrect)
                    .pointsEarned(pointsEarned)
                    .pointsPossible(pointsPossible)
                    .build();
            session.addAnswer(answer);
            if (pointsEarned.signum() > 0) {
                session.setCorrectCount(session.getCorrectCount() + 1);
            }
            session.setPointsEarned(session.getPointsEarned().add(pointsEarned));
        }

        return new AnswerResultDto(
                question.getId(),
                fullyCorrect,
                pointsEarned,
                pointsPossible,
                outcome.correctAnswerDisplay,
                question.getExplanation(),
                outcome.correctChoiceIds,
                outcome.expectedItems,
                outcome.correctItems,
                outcome.missedItems,
                outcome.extraItems,
                outcome.correctPairs
        );
    }

    /**
     * Compute final points earned based on counts and the scoring mode.
     *   BINARY             : full points iff correctCount == total && wrongCount == 0, else 0
     *   PARTIAL            : (correctCount / total) × points
     *   RIGHT_MINUS_WRONG  : max(0, (correctCount - wrongCount) / total) × points
     */
    private static BigDecimal computePointsEarned(int correctCount, int wrongCount, int totalExpected,
                                                   ScoringMode mode, BigDecimal maxPoints) {
        if (totalExpected <= 0) return BigDecimal.ZERO;
        return switch (mode) {
            case BINARY -> (correctCount == totalExpected && wrongCount == 0)
                    ? maxPoints
                    : BigDecimal.ZERO;
            case PARTIAL -> fraction(correctCount, totalExpected).multiply(maxPoints)
                    .setScale(SCALE, RoundingMode.HALF_UP);
            case RIGHT_MINUS_WRONG -> {
                int net = Math.max(0, correctCount - wrongCount);
                yield fraction(net, totalExpected).multiply(maxPoints)
                        .setScale(SCALE, RoundingMode.HALF_UP);
            }
        };
    }

    private static BigDecimal fraction(int num, int den) {
        return BigDecimal.valueOf(num).divide(BigDecimal.valueOf(den), 6, RoundingMode.HALF_UP);
    }

    // ===== grading =====

    private AnswerOutcome gradeMultipleChoice(Question q, SubmitAnswerRequest req) {
        if (req.choiceId() == null) throw badReq("choiceId required for MULTIPLE_CHOICE");
        QuestionChoice chosen = q.getChoices().stream()
                .filter(c -> c.getId().equals(req.choiceId()))
                .findFirst()
                .orElseThrow(() -> badReq("Choice does not belong to this question"));
        QuestionChoice correctChoice = q.getChoices().stream()
                .filter(QuestionChoice::isCorrect).findFirst().orElse(null);

        AnswerOutcome o = new AnswerOutcome();
        o.totalExpected = 1;
        o.correctCount = chosen.isCorrect() ? 1 : 0;
        o.wrongCount   = chosen.isCorrect() ? 0 : 1;
        o.userAnswerForLog = chosen.getChoiceText();
        o.correctAnswerDisplay = correctChoice != null ? correctChoice.getChoiceText() : null;
        o.correctChoiceIds = correctChoice != null ? List.of(correctChoice.getId()) : List.of();
        return o;
    }

    private AnswerOutcome gradeMultiSelect(Question q, SubmitAnswerRequest req) {
        List<Long> submitted = req.choiceIds() == null ? List.of() : req.choiceIds();
        Set<Long> userSet = new HashSet<>(submitted);
        Set<Long> correctSet = q.getChoices().stream()
                .filter(QuestionChoice::isCorrect)
                .map(QuestionChoice::getId)
                .collect(Collectors.toSet());

        int correct = (int) userSet.stream().filter(correctSet::contains).count();
        int wrong = (int) userSet.stream().filter(id -> !correctSet.contains(id)).count();

        AnswerOutcome o = new AnswerOutcome();
        o.totalExpected = correctSet.size();
        o.correctCount = correct;
        o.wrongCount = wrong;
        o.userAnswerForLog = q.getChoices().stream()
                .filter(c -> userSet.contains(c.getId()))
                .map(QuestionChoice::getChoiceText)
                .collect(Collectors.joining(", "));
        o.correctAnswerDisplay = q.getChoices().stream()
                .filter(QuestionChoice::isCorrect)
                .map(QuestionChoice::getChoiceText)
                .collect(Collectors.joining(", "));
        o.correctChoiceIds = q.getChoices().stream()
                .filter(QuestionChoice::isCorrect)
                .map(QuestionChoice::getId)
                .toList();
        return o;
    }

    private AnswerOutcome gradeIdentification(Question q, SubmitAnswerRequest req) {
        if (req.textAnswer() == null) throw badReq("textAnswer required for IDENTIFICATION");
        String normalizedUser = AnswerNormalizer.normalize(req.textAnswer());
        List<AcceptedAnswer> accepted = q.getAcceptedAnswers();

        boolean matched;
        if (accepted.isEmpty() && q.getCorrectAnswerText() != null) {
            matched = normalizedUser.equals(AnswerNormalizer.normalize(q.getCorrectAnswerText()));
        } else {
            matched = accepted.stream()
                    .anyMatch(a -> AnswerNormalizer.normalize(a.getAnswerText()).equals(normalizedUser));
        }

        AnswerOutcome o = new AnswerOutcome();
        o.totalExpected = 1;
        o.correctCount = matched ? 1 : 0;
        o.wrongCount = matched ? 0 : 1;
        o.userAnswerForLog = req.textAnswer();
        o.correctAnswerDisplay = q.getCorrectAnswerText();
        return o;
    }

    private AnswerOutcome gradeTrueFalse(Question q, SubmitAnswerRequest req) {
        if (req.textAnswer() == null) throw badReq("textAnswer required for TRUE_FALSE");
        String normalized = AnswerNormalizer.normalize(req.textAnswer());
        boolean matched = normalized.equals(AnswerNormalizer.normalize(q.getCorrectAnswerText()));

        AnswerOutcome o = new AnswerOutcome();
        o.totalExpected = 1;
        o.correctCount = matched ? 1 : 0;
        o.wrongCount = matched ? 0 : 1;
        o.userAnswerForLog = normalized;
        o.correctAnswerDisplay = q.getCorrectAnswerText();
        return o;
    }

    private AnswerOutcome gradeEnumeration(Question q, SubmitAnswerRequest req) {
        List<String> submitted = req.textAnswers() == null ? List.of() : req.textAnswers();
        List<String> expected = q.getAcceptedAnswers().stream()
                .sorted(Comparator.comparingInt(AcceptedAnswer::getDisplayOrder))
                .map(AcceptedAnswer::getAnswerText)
                .toList();

        Set<String> expectedNorm = expected.stream()
                .map(AnswerNormalizer::normalize)
                .collect(Collectors.toSet());

        List<String> correctItems = new ArrayList<>();
        List<String> extraItems = new ArrayList<>();
        Set<String> matchedNorm = new HashSet<>();

        for (String s : submitted) {
            if (s == null || s.isBlank()) continue;
            String norm = AnswerNormalizer.normalize(s);
            if (expectedNorm.contains(norm) && !matchedNorm.contains(norm)) {
                correctItems.add(s.trim());
                matchedNorm.add(norm);
            } else {
                extraItems.add(s.trim());
            }
        }

        List<String> missedItems = expected.stream()
                .filter(e -> !matchedNorm.contains(AnswerNormalizer.normalize(e)))
                .toList();

        AnswerOutcome o = new AnswerOutcome();
        o.totalExpected = expected.size();
        o.correctCount = correctItems.size();
        o.wrongCount = extraItems.size();
        o.userAnswerForLog = String.join(", ", submitted);
        o.correctAnswerDisplay = String.join(", ", expected);
        o.expectedItems = expected;
        o.correctItems = correctItems;
        o.missedItems = missedItems;
        o.extraItems = extraItems;
        return o;
    }

    private AnswerOutcome gradeMatching(Question q, SubmitAnswerRequest req) {
        List<SubmitAnswerRequest.MatchSubmission> submitted =
                req.matchPairs() == null ? List.of() : req.matchPairs();

        int correctCount = 0;
        int wrongCount = 0;
        for (var s : submitted) {
            if (s.leftId() == null || s.rightId() == null) continue;
            if (s.leftId().equals(s.rightId())) correctCount++;
            else wrongCount++;
        }

        List<MatchPair> expected = q.getMatchPairs();

        AnswerOutcome o = new AnswerOutcome();
        o.totalExpected = expected.size();
        o.correctCount = correctCount;
        o.wrongCount = wrongCount;
        o.userAnswerForLog = submitted.stream()
                .map(s -> {
                    String left = expected.stream()
                            .filter(p -> p.getId().equals(s.leftId()))
                            .map(MatchPair::getLeftText)
                            .findFirst().orElse("?");
                    String right = expected.stream()
                            .filter(p -> p.getId().equals(s.rightId()))
                            .map(MatchPair::getRightText)
                            .findFirst().orElse("?");
                    return left + " → " + right;
                })
                .collect(Collectors.joining("; "));
        o.correctAnswerDisplay = expected.stream()
                .sorted(Comparator.comparingInt(MatchPair::getDisplayOrder))
                .map(p -> p.getLeftText() + " → " + p.getRightText())
                .collect(Collectors.joining("; "));
        o.correctPairs = expected.stream()
                .sorted(Comparator.comparingInt(MatchPair::getDisplayOrder))
                .map(p -> new AnswerResultDto.CorrectMatchPair(p.getLeftText(), p.getRightText()))
                .toList();
        return o;
    }

    // ===== session ops =====

    @Transactional(readOnly = true)
    public SessionDetailDto getSessionDetail(String username, Long sessionId) {
        ExamSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));

        if (!session.getUser().getUsername().equals(username)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your session");
        }

        List<AnsweredQuestionDto> answers = session.getAnswers().stream()
                .sorted(Comparator.comparing(ExamAnswer::getAnsweredAt))
                .map(this::toAnsweredQuestion)
                .toList();

        return new SessionDetailDto(
                session.getId(),
                session.getMode(),
                session.getCategory().getId(),
                session.getCategory().getName(),
                session.getStartedAt(),
                session.getCompletedAt(),
                session.getExpiresAt(),
                session.getCategory().getTimeLimitMinutes(),
                session.isTimeExpired(),
                session.getTotalQuestions(),
                session.getCorrectCount(),
                session.getPointsEarned(),
                session.getPointsPossible(),
                answers
        );
    }

    private AnsweredQuestionDto toAnsweredQuestion(ExamAnswer a) {
        Question q = a.getQuestion();
        List<ChoiceDetailDto> choices = (q.getQuestionType() == QuestionType.MULTIPLE_CHOICE
                                      || q.getQuestionType() == QuestionType.MULTI_SELECT)
                ? q.getChoices().stream()
                    .sorted(Comparator.comparingInt(QuestionChoice::getDisplayOrder))
                    .map(c -> new ChoiceDetailDto(c.getId(), c.getChoiceText(), c.isCorrect(),
                                                  c.getDisplayOrder(), c.getImageUrl()))
                    .toList()
                : List.of();
        List<MatchPairDetailDto> matchPairs = q.getQuestionType() == QuestionType.MATCHING
                ? q.getMatchPairs().stream()
                    .sorted(Comparator.comparingInt(MatchPair::getDisplayOrder))
                    .map(p -> new MatchPairDetailDto(p.getId(), p.getLeftText(), p.getRightText(),
                                                     p.getDisplayOrder()))
                    .toList()
                : List.of();
        return new AnsweredQuestionDto(
                q.getId(),
                q.getQuestionType(),
                q.getQuestionText(),
                q.getImageUrl(),
                q.getHint(),
                a.getUserAnswer(),
                q.getCorrectAnswerText(),
                q.getAcceptedAnswers().stream()
                        .sorted(Comparator.comparingInt(AcceptedAnswer::getDisplayOrder))
                        .map(AcceptedAnswer::getAnswerText).toList(),
                choices,
                matchPairs,
                a.isCorrect(),
                a.getPointsEarned(),
                a.getPointsPossible(),
                q.getExplanation(),
                a.getAnsweredAt()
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

    @Transactional
    public ExamSessionDto completeSession(String username, Long sessionId) {
        ExamSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));

        if (!session.getUser().getUsername().equals(username)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not your session");
        }

        if (session.getCompletedAt() == null) {
            session.setCompletedAt(Instant.now());
            // Mark as time-expired if the deadline had passed
            if (session.getExpiresAt() != null
                    && session.getCompletedAt().isAfter(session.getExpiresAt())) {
                session.setTimeExpired(true);
            }
        }

        return toSessionSummary(session);
    }

    @Transactional(readOnly = true)
    public List<ExamSessionDto> listHistory(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));

        return sessionRepository.findByUserIdOrderByStartedAtDesc(user.getId()).stream()
                .map(this::toSessionSummary)
                .toList();
    }

    private ExamSessionDto toSessionSummary(ExamSession s) {
        return new ExamSessionDto(
                s.getId(),
                s.getMode(),
                s.getCategory().getId(),
                s.getCategory().getName(),
                s.getStartedAt(),
                s.getCompletedAt(),
                s.getExpiresAt(),
                s.getCategory().getTimeLimitMinutes(),
                s.isTimeExpired(),
                s.getTotalQuestions(),
                s.getCorrectCount(),
                s.getPointsEarned(),
                s.getPointsPossible(),
                List.of()
        );
    }

    private QuestionDto toQuestionDto(Question q) {
        List<ChoiceDto> choices = List.of();
        Integer expectedCount = null;
        List<MatchItemDto> leftItems = null;
        List<MatchItemDto> rightItems = null;

        switch (q.getQuestionType()) {
            case MULTIPLE_CHOICE, MULTI_SELECT -> {
                List<ChoiceDto> list = new ArrayList<>(
                        q.getChoices().stream()
                                .map(c -> new ChoiceDto(c.getId(), c.getChoiceText(), c.getImageUrl()))
                                .toList()
                );
                Collections.shuffle(list);
                choices = list;
            }
            case ENUMERATION -> expectedCount = q.getAcceptedAnswers().size();
            case MATCHING -> {
                List<MatchItemDto> lefts = new ArrayList<>(
                        q.getMatchPairs().stream()
                                .map(p -> new MatchItemDto(p.getId(), p.getLeftText()))
                                .toList()
                );
                List<MatchItemDto> rights = new ArrayList<>(
                        q.getMatchPairs().stream()
                                .map(p -> new MatchItemDto(p.getId(), p.getRightText()))
                                .toList()
                );
                Collections.shuffle(lefts);
                Collections.shuffle(rights);
                leftItems = lefts;
                rightItems = rights;
            }
            default -> {}
        }

        return new QuestionDto(q.getId(), q.getQuestionType(), q.getQuestionText(),
                               q.getImageUrl(), q.getHint(), q.getPoints(),
                               choices, expectedCount, leftItems, rightItems);
    }

    private static ResponseStatusException badReq(String msg) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, msg);
    }

    private static class AnswerOutcome {
        int totalExpected;
        int correctCount;
        int wrongCount;
        String userAnswerForLog;
        String correctAnswerDisplay;
        List<Long> correctChoiceIds;
        List<String> expectedItems;
        List<String> correctItems;
        List<String> missedItems;
        List<String> extraItems;
        List<AnswerResultDto.CorrectMatchPair> correctPairs;
    }
}
