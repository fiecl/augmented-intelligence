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
    private final SrsService srsService;
    private final AchievementService achievementService;
    private final ExamSessionRepository sessionRepository;
    private final UserRepository userRepository;
    private final StreakService streakService;

    @Transactional
    public ExamSessionDto startExam(String username, StartExamRequest req) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));
        streakService.recordActivity(user);

        boolean favoritesOnly = Boolean.TRUE.equals(req.favoritesOnly());
        boolean specificIds = req.questionIds() != null && !req.questionIds().isEmpty();
        int limit = req.questionLimit() != null ? req.questionLimit() : UNLIMITED;

        Category category = null;
        List<Question> questions;
        String categoryName;
        Long categoryIdForDto;
        Integer timeLimitMinutes = null;

        if (req.mode() == ExamMode.INTERLEAVED && req.categoryIds() != null && !req.categoryIds().isEmpty()) {
            List<Question> picked = questionRepository.findRandomAcrossCategories(
                    req.categoryIds(), limit == UNLIMITED ? 50 : limit);
            if (picked.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "No questions in the selected categories");
            }
            questions = picked;
            category = picked.get(0).getCategory();
            categoryName = "Interleaved (" + req.categoryIds().size() + " categories)";
            categoryIdForDto = category != null ? category.getId() : null;
        } else if (specificIds) {
            // Explicit question list (e.g. "retake only what I got wrong").
            // We still scope to a category for the session row, when given one.
            List<Question> fetched = questionRepository.findAllById(req.questionIds());
            if (fetched.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "None of the requested questions could be found (they may have been deleted).");
            }
            // Shuffle so the retake isn't in the same order as the original exam
            List<Question> shuffled = new ArrayList<>(fetched);
            Collections.shuffle(shuffled);
            questions = shuffled;

            if (req.categoryId() != null) {
                category = categoryRepository.findById(req.categoryId()).orElse(null);
            } else {
                // No category given — infer from the first question
                category = questions.get(0).getCategory();
            }
            categoryName = category != null ? "🔁 Retake: " + category.getName() : "🔁 Retake";
            categoryIdForDto = category != null ? category.getId() : null;
        } else if (req.categoryId() != null) {
            category = categoryRepository.findById(req.categoryId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
            questions = favoritesOnly
                    ? questionRepository.findRandomFavoriteByCategory(category.getId(), limit)
                    : questionRepository.findRandomByCategory(category.getId(), limit);
            if (questions.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        favoritesOnly
                                ? "No favorited questions in this category yet"
                                : "No questions in this category yet");
            }
            categoryName = category.getName();
            categoryIdForDto = category.getId();
            timeLimitMinutes = category.getTimeLimitMinutes();
        } else {
            // Cross-category exam: favoritesOnly picks from flagged pool; otherwise random across all
            if (favoritesOnly) {
                questions = questionRepository.findRandomFavoriteAcrossForUser(user.getId(), limit);
                if (questions.isEmpty()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "You haven't favorited any questions yet");
                }
                categoryName = "⭐ Favorites (all categories)";
            } else {
                questions = questionRepository.findRandomAcrossForUser(user.getId(), limit);
                if (questions.isEmpty()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "No questions in any category yet");
                }
                categoryName = "🎲 Random mix (all categories)";
            }
            categoryIdForDto = null;
        }

        List<QuestionDto> questionDtos = questions.stream().map(this::toQuestionDto).toList();

        Long sessionId = null;
        Instant startedAt = Instant.now();
        Instant expiresAt = null;
        if (category != null && category.getTimeLimitMinutes() != null && category.getTimeLimitMinutes() > 0) {
            expiresAt = startedAt.plus(Duration.ofMinutes(category.getTimeLimitMinutes()));
        }

        BigDecimal pointsPossible = questions.stream()
                .map(Question::getPoints)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        // Persist a session for ACTUAL (with a real category) AND for QUICKFIRE
        // (so QuickFire rounds contribute to history + dedicated QuickFire analytics).
        boolean persistThis =
                (req.mode() == ExamMode.ACTUAL && category != null && !specificIds) ||
                (req.mode() == ExamMode.PRACTICE && category != null && !specificIds) ||
                (req.mode() == ExamMode.QUICKFIRE && category != null) ||
                (req.mode() == ExamMode.SIMULATION && category != null) ||
                (req.mode() == ExamMode.INTERLEAVED && category != null) ||
                (req.mode() == ExamMode.LEECH_REVIEW && category != null);
        if (persistThis) {
            ExamSession session = ExamSession.builder()
                    .user(user)
                    .category(category)
                    .mode(req.mode())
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

        Integer perQuestionSecondsDto = category != null ? category.getPerQuestionSeconds() : null;
        return new ExamSessionDto(sessionId, req.mode(), categoryIdForDto, categoryName,
                startedAt, null, expiresAt, timeLimitMinutes, perQuestionSecondsDto, false,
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
            case CLOZE -> gradeCloze(question, req);
            case ORDERING -> gradeOrdering(question, req);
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

            // Spaced-repetition hook: update SRS state for this (user, question) if enabled
            if (question.getCategory() != null && question.getCategory().isSrsEnabled()) {
                int quality = srsService.qualityFromOutcome(fullyCorrect, pointsEarned.signum() > 0);
                srsService.applyReview(session.getUser(), question, quality);
            }

            // Achievement check (best-effort)
            try { achievementService.checkAfterAnswer(session.getUser()); } catch (Exception ignored) {}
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
                outcome.correctPairs,
                outcome.clozeBlanks,
                outcome.correctOrdering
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

    private AnswerOutcome gradeCloze(Question q, SubmitAnswerRequest req) {
        List<String> submitted = req.textAnswers() == null ? List.of() : req.textAnswers();

        // Group accepted answers by blankIndex
        java.util.TreeMap<Integer, List<AcceptedAnswer>> byBlank = new java.util.TreeMap<>();
        for (AcceptedAnswer a : q.getAcceptedAnswers()) {
            byBlank.computeIfAbsent(a.getBlankIndex(), k -> new ArrayList<>()).add(a);
        }

        int totalBlanks = byBlank.size();
        int correct = 0;
        List<AnswerResultDto.ClozeBlankResult> perBlank = new ArrayList<>();
        List<String> displayAnswer = new ArrayList<>();

        for (var entry : byBlank.entrySet()) {
            int idx = entry.getKey();
            List<AcceptedAnswer> accepted = entry.getValue();
            String userStr = idx < submitted.size() ? submitted.get(idx) : "";
            String norm = AnswerNormalizer.normalize(userStr == null ? "" : userStr);
            boolean matched = accepted.stream()
                    .anyMatch(a -> AnswerNormalizer.normalize(a.getAnswerText()).equals(norm));
            if (matched) correct++;
            perBlank.add(new AnswerResultDto.ClozeBlankResult(
                    idx,
                    userStr == null ? "" : userStr,
                    matched,
                    accepted.stream().map(AcceptedAnswer::getAnswerText).toList()
            ));
            // first accepted spelling is the "display" answer
            displayAnswer.add(accepted.get(0).getAnswerText());
        }

        AnswerOutcome o = new AnswerOutcome();
        o.totalExpected = totalBlanks;
        o.correctCount = correct;
        o.wrongCount = totalBlanks - correct;
        o.userAnswerForLog = String.join(" | ", submitted);
        o.correctAnswerDisplay = String.join(" | ", displayAnswer);
        o.clozeBlanks = perBlank;
        return o;
    }

    private AnswerOutcome gradeOrdering(Question q, SubmitAnswerRequest req) {
        List<Long> userOrder = req.orderedItemIds() == null ? List.of() : req.orderedItemIds();

        // Items in correct order (displayOrder is the correct position)
        List<AcceptedAnswer> itemsInOrder = q.getAcceptedAnswers().stream()
                .sorted(Comparator.comparingInt(AcceptedAnswer::getDisplayOrder))
                .toList();
        int total = itemsInOrder.size();

        // Map id -> correct position (0-indexed)
        java.util.Map<Long, Integer> correctPositionById = new java.util.HashMap<>();
        for (int i = 0; i < itemsInOrder.size(); i++) {
            correctPositionById.put(itemsInOrder.get(i).getId(), i);
        }

        int correct = 0;
        for (int i = 0; i < userOrder.size() && i < total; i++) {
            Integer expected = correctPositionById.get(userOrder.get(i));
            if (expected != null && expected == i) correct++;
        }

        // Build the "user answer" log as the ordered text list
        java.util.Map<Long, String> textById = new java.util.HashMap<>();
        for (AcceptedAnswer a : itemsInOrder) textById.put(a.getId(), a.getAnswerText());
        String userLog = userOrder.stream()
                .map(id -> textById.getOrDefault(id, "?"))
                .collect(java.util.stream.Collectors.joining(" → "));

        AnswerOutcome o = new AnswerOutcome();
        o.totalExpected = total;
        o.correctCount = correct;
        o.wrongCount = total - correct;
        o.userAnswerForLog = userLog;
        o.correctAnswerDisplay = itemsInOrder.stream()
                .map(AcceptedAnswer::getAnswerText)
                .collect(java.util.stream.Collectors.joining(" → "));
        o.correctOrdering = itemsInOrder.stream().map(AcceptedAnswer::getAnswerText).toList();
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
                q.getNotes(),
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
            // Achievement check on session completion (best-effort)
            try { achievementService.checkAfterSession(session.getUser(), session); } catch (Exception ignored) {}
        }

        return toSessionSummary(session);
    }

    @Transactional(readOnly = true)
    public StatsDto getStats(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));

        List<ExamSession> sessions = sessionRepository.findByUserIdOrderByStartedAtDesc(user.getId());
        List<ExamSession> completed = sessions.stream()
                .filter(s -> s.getCompletedAt() != null && s.getPointsPossible().signum() > 0)
                .toList();

        // Sort ascending for the time series; keep descending in sessions
        List<ExamSession> timeAsc = new ArrayList<>(completed);
        timeAsc.sort(Comparator.comparing(ExamSession::getCompletedAt));

        List<StatsDto.SessionPoint> points = timeAsc.stream()
                .map(s -> new StatsDto.SessionPoint(
                        s.getId(),
                        s.getCategory().getId(),
                        s.getCategory().getName(),
                        s.getCompletedAt(),
                        percent(s.getPointsEarned(), s.getPointsPossible()),
                        s.getPointsEarned(),
                        s.getPointsPossible()))
                .toList();

        // Aggregate per-category
        java.util.Map<Long, List<ExamSession>> byCategory = new java.util.LinkedHashMap<>();
        for (ExamSession s : completed) {
            byCategory.computeIfAbsent(s.getCategory().getId(), k -> new ArrayList<>()).add(s);
        }
        List<StatsDto.CategoryBreakdown> perCategory = byCategory.entrySet().stream()
                .map(e -> {
                    List<ExamSession> list = e.getValue();
                    BigDecimal avg = averagePercent(list);
                    BigDecimal best = list.stream()
                            .map(s -> percent(s.getPointsEarned(), s.getPointsPossible()))
                            .max(BigDecimal::compareTo).orElse(BigDecimal.ZERO);
                    Instant last = list.stream()
                            .map(ExamSession::getCompletedAt)
                            .max(Instant::compareTo).orElse(null);
                    return new StatsDto.CategoryBreakdown(
                            e.getKey(),
                            list.get(0).getCategory().getName(),
                            list.size(), avg, best, last);
                })
                .sorted(Comparator.comparing(StatsDto.CategoryBreakdown::categoryName))
                .toList();

        int totalQuestions = completed.stream().mapToInt(ExamSession::getTotalQuestions).sum();
        BigDecimal overallAvg = averagePercent(completed);

        return new StatsDto(completed.size(), totalQuestions, overallAvg, points, perCategory);
    }

    private static BigDecimal percent(BigDecimal earned, BigDecimal possible) {
        if (possible == null || possible.signum() <= 0) return BigDecimal.ZERO;
        return earned.multiply(BigDecimal.valueOf(100))
                .divide(possible, 2, RoundingMode.HALF_UP);
    }

    private static BigDecimal averagePercent(List<ExamSession> list) {
        if (list.isEmpty()) return BigDecimal.ZERO;
        BigDecimal sum = BigDecimal.ZERO;
        for (ExamSession s : list) sum = sum.add(percent(s.getPointsEarned(), s.getPointsPossible()));
        return sum.divide(BigDecimal.valueOf(list.size()), 2, RoundingMode.HALF_UP);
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
                s.getCategory().getPerQuestionSeconds(),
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
        Integer clozeBlankCount = null;
        List<OrderingItemDto> orderingItems = null;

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
            case CLOZE -> {
                java.util.Set<Integer> uniqueBlanks = new java.util.HashSet<>();
                q.getAcceptedAnswers().forEach(a -> uniqueBlanks.add(a.getBlankIndex()));
                clozeBlankCount = uniqueBlanks.isEmpty()
                        ? QuestionImportService.countBlanks(q.getQuestionText())
                        : uniqueBlanks.size();
            }
            case ORDERING -> {
                List<AcceptedAnswer> sorted = q.getAcceptedAnswers().stream()
                        .sorted(Comparator.comparingInt(AcceptedAnswer::getDisplayOrder))
                        .toList();
                List<OrderingItemDto> items = new ArrayList<>();
                for (int i = 0; i < sorted.size(); i++) {
                    items.add(new OrderingItemDto(sorted.get(i).getId(), sorted.get(i).getAnswerText(), i));
                }
                Collections.shuffle(items);
                orderingItems = items;
            }
            default -> {}
        }

        // Carousel images — prefer the new multi-image set, fall back to the legacy single imageUrl
        java.util.List<String> imgs;
        if (q.getImages() != null && !q.getImages().isEmpty()) {
            imgs = q.getImages().stream()
                    .sorted(java.util.Comparator.comparingInt(com.fiecl.exampractice.domain.QuestionImage::getDisplayOrder))
                    .map(com.fiecl.exampractice.domain.QuestionImage::getUrl)
                    .toList();
        } else if (q.getImageUrl() != null && !q.getImageUrl().isBlank()) {
            imgs = java.util.List.of(q.getImageUrl());
        } else {
            imgs = java.util.List.of();
        }
        return new QuestionDto(q.getId(), q.getQuestionType(), q.getQuestionText(),
                               q.getImageUrl(), q.getHint(), q.getPoints(),
                               choices, expectedCount, leftItems, rightItems,
                               clozeBlankCount, orderingItems, q.getDifficulty(), imgs);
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
        List<AnswerResultDto.ClozeBlankResult> clozeBlanks;
        List<String> correctOrdering;
    }
}
