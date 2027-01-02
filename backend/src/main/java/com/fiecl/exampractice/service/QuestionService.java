package com.fiecl.exampractice.service;

import com.fiecl.exampractice.domain.*;
import com.fiecl.exampractice.dto.*;
import com.fiecl.exampractice.repository.CategoryRepository;
import com.fiecl.exampractice.repository.ExamAnswerRepository;
import com.fiecl.exampractice.repository.QuestionRepository;
import com.fiecl.exampractice.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

@Service
@RequiredArgsConstructor
public class QuestionService {

    private final QuestionRepository questionRepository;
    private final CategoryRepository categoryRepository;
    private final ExamAnswerRepository examAnswerRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<QuestionDetailDto> listByCategory(Long categoryId, String username) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));
        if (categoryRepository.findByIdAndOwner_Id(categoryId, user.getId()).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found");
        }
        return questionRepository.findByCategoryIdOrderByIdAsc(categoryId).stream()
                .map(this::toDetail)
                .toList();
    }

    /** Fetch questions by ID list, user-scoped via category ownership. */
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public List<QuestionDetailDto> listByIds(List<Long> ids, String username) {
        if (ids == null || ids.isEmpty()) return List.of();
        var user = userRepository.findByUsername(username).orElseThrow(() ->
            new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.UNAUTHORIZED, "Unknown user"));
        var qs = questionRepository.findAllById(ids);
        // Filter to only questions in the user's own categories
        return qs.stream()
            .filter(q -> q.getCategory() != null
                      && q.getCategory().getOwner() != null
                      && q.getCategory().getOwner().getId().equals(user.getId()))
            .map(this::toDetail)
            .toList();
    }

        /** All favorited questions of a given type owned by the signed-in user, across every category.
     *  @Transactional keeps the Hibernate session open across toDetail() so lazy collections
     *  (acceptedAnswers, choices, pairs) can be initialized. */
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public List<QuestionDetailDto> listFavoriteByType(String typeStr, String username) {
        var user = userRepository.findByUsername(username).orElseThrow(() ->
            new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.UNAUTHORIZED, "Unknown user"));
        java.util.List<com.fiecl.exampractice.domain.Question> qs;
        if (typeStr == null || typeStr.isBlank()) {
            qs = questionRepository.findAllFavoritesByOwner(user.getId());
        } else {
            com.fiecl.exampractice.domain.QuestionType qt;
            try {
                qt = com.fiecl.exampractice.domain.QuestionType.valueOf(typeStr);
            } catch (IllegalArgumentException ex) {
                throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST,
                    "Unknown question type: " + typeStr);
            }
            qs = questionRepository.findFavoriteByTypeAndOwner(user.getId(), qt);
        }
        return qs.stream().map(this::toDetail).toList();
    }

    private Question requireOwnedQuestion(Long questionId, String username) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));
        Question q = questionRepository.findById(questionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Question not found"));
        if (q.getCategory() == null
                || q.getCategory().getOwner() == null
                || !q.getCategory().getOwner().getId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Question not found");
        }
        return q;
    }

    @Transactional(readOnly = true)
    public QuestionDetailDto get(Long id, String username) {
        return toDetail(requireOwnedQuestion(id, username));
    }

    @Transactional
    public QuestionDetailDto create(CreateQuestionRequest req, String username) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));
        Category category = categoryRepository.findByIdAndOwner_Id(req.categoryId(), user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));

        Question q = Question.builder()
                .category(category)
                .questionType(req.type())
                .questionText(req.text())
                .explanation(req.explanation())
                .imageUrl(QuestionImportService.nullIfBlank(req.imageUrl()))
                .hint(QuestionImportService.nullIfBlank(req.hint()))
                .points(QuestionImportService.resolvePoints(req.points()))
                .scoringMode(QuestionImportService.resolveScoringMode(req.scoringMode(), req.type()))
                .favorite(Boolean.TRUE.equals(req.favorite()))
                .notes(QuestionImportService.nullIfBlank(req.notes()))
                .difficulty(normalizeDifficulty(req.difficulty()))
                .build();

        applyByType(q, req.type(), req.answer(), req.items(), req.choices(), req.pairs(), req.blanks());
        applyImages(q, req.images());

        return toDetail(questionRepository.saveAndFlush(q));
    }

    @Transactional
    public QuestionDetailDto update(Long id, UpdateQuestionRequest req, String username) {
        Question q = requireOwnedQuestion(id, username);

        q.setQuestionText(req.text());
        q.setExplanation(req.explanation());
        q.setImageUrl(QuestionImportService.nullIfBlank(req.imageUrl()));
        q.setHint(QuestionImportService.nullIfBlank(req.hint()));
        q.setPoints(QuestionImportService.resolvePoints(req.points()));
        q.setScoringMode(QuestionImportService.resolveScoringMode(req.scoringMode(), q.getQuestionType()));
        if (req.favorite() != null) q.setFavorite(req.favorite());
        q.setNotes(QuestionImportService.nullIfBlank(req.notes()));
        q.setDifficulty(normalizeDifficulty(req.difficulty()));

        q.getAcceptedAnswers().clear();
        q.getChoices().clear();
        q.getMatchPairs().clear();
        q.setCorrectAnswerText(null);

        applyByType(q, q.getQuestionType(), req.answer(), req.items(), req.choices(), req.pairs(), req.blanks());
        applyImages(q, req.images());

        // Explicit save+flush ensures the ManyToMany tag change is written to the join
        // table NOW, not deferred till commit. Prevents 'tag applied but not showing'.
        Question saved = questionRepository.saveAndFlush(q);
        return toDetail(saved);
    }

    @Transactional
    public void delete(Long id, String username) {
        requireOwnedQuestion(id, username);
        try {
            questionRepository.deleteById(id);
            questionRepository.flush();
        } catch (DataIntegrityViolationException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cannot delete: this question has been answered in a past exam.");
        }
    }

    @Transactional
    public QuestionDetailDto setFavorite(Long id, boolean favorite, String username) {
        Question q = requireOwnedQuestion(id, username);
        q.setFavorite(favorite);
        return toDetail(q);
    }

    /** Bulk delete; returns ids that couldn't be removed (referenced in exam history). */
    @Transactional
    public List<Long> bulkDelete(List<Long> ids, String username) {
        if (ids == null || ids.isEmpty()) return List.of();
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));
        List<Long> failed = new ArrayList<>();
        for (Long id : ids) {
            try {
                var qOpt = questionRepository.findById(id);
                if (qOpt.isPresent()
                        && qOpt.get().getCategory() != null
                        && qOpt.get().getCategory().getOwner() != null
                        && qOpt.get().getCategory().getOwner().getId().equals(user.getId())) {
                    questionRepository.deleteById(id);
                    questionRepository.flush();
                } else {
                    failed.add(id);
                    continue;
                }
            } catch (DataIntegrityViolationException e) {
                failed.add(id);
            }
        }
        return failed;
    }

    /** Bulk field update: any of favorite / points / scoringMode. Null fields are skipped. */
    @Transactional
    public int bulkUpdate(List<Long> ids, Boolean favorite, BigDecimal points, ScoringMode scoringMode,
                          String difficulty, Long categoryId) {
        return bulkUpdate(ids, favorite, points, scoringMode, difficulty, categoryId, null);
    }

    @Transactional
    public int bulkUpdate(List<Long> ids, Boolean favorite, BigDecimal points, ScoringMode scoringMode,
                          String difficulty, Long categoryId, Long userId) {
        if (ids == null || ids.isEmpty()) return 0;
        // Resolve target category once (if provided)
        com.fiecl.exampractice.domain.Category targetCategory = null;
        if (categoryId != null && userId != null) {
            targetCategory = categoryRepository.findByIdAndOwner_Id(categoryId, userId).orElse(null);
            if (targetCategory == null) return 0;  // bad target → no-op
        } else if (categoryId != null) {
            targetCategory = categoryRepository.findById(categoryId).orElse(null);
            if (targetCategory == null) return 0;
        }
        // Normalize difficulty input (blank/"NONE" → clear)
        String difficultyNormalized = difficulty;
        boolean clearDifficulty = false;
        if (difficulty != null) {
            String d = difficulty.trim();
            if (d.isEmpty() || "NONE".equalsIgnoreCase(d)) {
                clearDifficulty = true;
                difficultyNormalized = null;
            } else {
                difficultyNormalized = d.toUpperCase();
            }
        }
        int n = 0;
        for (Long id : ids) {
            Question q = questionRepository.findById(id).orElse(null);
            if (q == null) continue;
            if (favorite != null) q.setFavorite(favorite);
            if (points != null && points.signum() > 0) q.setPoints(points);
            if (scoringMode != null) q.setScoringMode(scoringMode);
            if (clearDifficulty) q.setDifficulty(null);
            else if (difficultyNormalized != null) q.setDifficulty(difficultyNormalized);
            if (targetCategory != null) q.setCategory(targetCategory);
            n++;
        }
        return n;
    }

    private void applyByType(Question q, QuestionType type,
                             List<String> answer,
                             List<String> items,
                             List<CreateQuestionRequest.ChoiceInput> choices,
                             List<CreateQuestionRequest.PairInput> pairs,
                             List<CreateQuestionRequest.ClozeBlankInput> blanks) {
        switch (type) {
            case IDENTIFICATION -> applyIdentification(q, answer);
            case MULTIPLE_CHOICE -> applyChoices(q, choices, false);
            case TRUE_FALSE -> applyTrueFalse(q, answer);
            case ENUMERATION -> applyEnumeration(q, items);
            case MULTI_SELECT -> applyChoices(q, choices, true);
            case MATCHING -> applyMatching(q, pairs);
            case CLOZE -> applyCloze(q, blanks);
            case ORDERING -> applyOrdering(q, items);
        }
    }

    private void applyIdentification(Question q, List<String> answers) {
        List<String> cleaned = QuestionImportService.cleanAnswers(answers);
        if (cleaned.isEmpty()) throw badRequest("IDENTIFICATION requires at least one answer");
        q.setCorrectAnswerText(cleaned.get(0));
        int order = 0;
        for (String a : cleaned) {
            q.addAcceptedAnswer(AcceptedAnswer.builder()
                    .answerText(a).displayOrder(order++).blankIndex(0).build());
        }
    }

    private void applyTrueFalse(Question q, List<String> answers) {
        List<String> cleaned = QuestionImportService.cleanAnswers(answers);
        if (cleaned.isEmpty()) throw badRequest("TRUE_FALSE requires an answer");
        String a = cleaned.get(0).toLowerCase();
        if (!a.equals("true") && !a.equals("false")) {
            throw badRequest("TRUE_FALSE answer must be 'true' or 'false'");
        }
        q.setCorrectAnswerText(a);
    }

    private void applyEnumeration(Question q, List<String> items) {
        List<String> cleaned = QuestionImportService.cleanAnswers(items);
        if (cleaned.size() < 2) throw badRequest("ENUMERATION needs at least 2 items");
        int order = 0;
        for (String item : cleaned) {
            q.addAcceptedAnswer(AcceptedAnswer.builder()
                    .answerText(item).displayOrder(order++).blankIndex(0).build());
        }
    }

    private void applyChoices(Question q, List<CreateQuestionRequest.ChoiceInput> choices, boolean allowMulti) {
        if (choices == null || choices.size() < 2) throw badRequest("Needs at least 2 choices");
        long correctCount = choices.stream().filter(CreateQuestionRequest.ChoiceInput::correct).count();
        if (!allowMulti && correctCount != 1) throw badRequest("MULTIPLE_CHOICE needs exactly 1 correct");
        if (allowMulti && correctCount < 1) throw badRequest("MULTI_SELECT needs at least 1 correct");
        int order = 0;
        for (var c : choices) {
            q.addChoice(QuestionChoice.builder()
                    .choiceText(c.text())
                    .correct(c.correct())
                    .displayOrder(order++)
                    .imageUrl(QuestionImportService.nullIfBlank(c.imageUrl()))
                    .build());
        }
    }

    private void applyMatching(Question q, List<CreateQuestionRequest.PairInput> pairs) {
        if (pairs == null || pairs.size() < 2) throw badRequest("MATCHING needs at least 2 pairs");
        int order = 0;
        for (var p : pairs) {
            q.addMatchPair(MatchPair.builder()
                    .leftText(p.left().trim())
                    .rightText(p.right().trim())
                    .displayOrder(order++)
                    .build());
        }
    }

    private void applyCloze(Question q, List<CreateQuestionRequest.ClozeBlankInput> blanks) {
        int placeholderCount = QuestionImportService.countBlanks(q.getQuestionText());
        if (placeholderCount == 0) {
            throw badRequest("CLOZE text must contain at least one '___' placeholder");
        }
        if (blanks == null || blanks.isEmpty()) {
            throw badRequest("CLOZE needs at least one blank with accepted answers");
        }
        if (blanks.size() != placeholderCount) {
            throw badRequest("CLOZE: " + placeholderCount + " blank(s) in text but " + blanks.size()
                    + " blank answer sets provided");
        }
        for (int i = 0; i < blanks.size(); i++) {
            List<String> accepted = QuestionImportService.cleanAnswers(blanks.get(i).accepted());
            if (accepted.isEmpty()) {
                throw badRequest("CLOZE blank " + (i + 1) + " needs at least one accepted answer");
            }
            int order = 0;
            for (String a : accepted) {
                q.addAcceptedAnswer(AcceptedAnswer.builder()
                        .answerText(a).displayOrder(order++).blankIndex(i).build());
            }
        }
    }

    private void applyOrdering(Question q, List<String> items) {
        List<String> cleaned = QuestionImportService.cleanAnswers(items);
        if (cleaned.size() < 2) throw badRequest("ORDERING needs at least 2 items");
        int order = 0;
        for (String item : cleaned) {
            q.addAcceptedAnswer(AcceptedAnswer.builder()
                    .answerText(item).displayOrder(order++).blankIndex(0).build());
        }
    }

    private QuestionDetailDto toDetail(Question q) {
        List<String> sortedAccepted = q.getAcceptedAnswers().stream()
                .sorted(Comparator.comparingInt(AcceptedAnswer::getDisplayOrder))
                .map(AcceptedAnswer::getAnswerText)
                .toList();

        // Cloze blanks grouped by index
        List<QuestionDetailDto.ClozeBlankDto> clozeBlanks = List.of();
        if (q.getQuestionType() == QuestionType.CLOZE) {
            Map<Integer, List<String>> grouped = new TreeMap<>();
            q.getAcceptedAnswers().stream()
                    .sorted(Comparator.comparingInt(AcceptedAnswer::getDisplayOrder))
                    .forEach(a -> grouped.computeIfAbsent(a.getBlankIndex(), k -> new ArrayList<>())
                            .add(a.getAnswerText()));
            clozeBlanks = grouped.entrySet().stream()
                    .map(e -> new QuestionDetailDto.ClozeBlankDto(e.getKey(), e.getValue()))
                    .toList();
        }

        // Ordering items in correct order
        List<String> orderingItems = (q.getQuestionType() == QuestionType.ORDERING)
                ? sortedAccepted
                : List.of();

        // For CLOZE and ORDERING the acceptedAnswers flat list is misleading in the admin view.
        List<String> flatAccepted = (q.getQuestionType() == QuestionType.CLOZE
                                    || q.getQuestionType() == QuestionType.ORDERING)
                ? List.of()
                : sortedAccepted;

        return new QuestionDetailDto(
                q.getId(),
                q.getCategory().getId(),
                q.getCategory().getName(),
                q.getQuestionType(),
                q.getQuestionText(),
                q.getExplanation(),
                q.getImageUrl(),
                q.getHint(),
                q.getPoints(),
                q.getScoringMode(),
                q.isFavorite(),
                q.getNotes(),
                q.getCorrectAnswerText(),
                flatAccepted,
                clozeBlanks,
                orderingItems,
                q.getChoices().stream()
                        .sorted(Comparator.comparingInt(QuestionChoice::getDisplayOrder))
                        .map(c -> new ChoiceDetailDto(c.getId(), c.getChoiceText(), c.isCorrect(),
                                                      c.getDisplayOrder(), c.getImageUrl()))
                        .toList(),
                q.getMatchPairs().stream()
                        .sorted(Comparator.comparingInt(MatchPair::getDisplayOrder))
                        .map(p -> new MatchPairDetailDto(p.getId(), p.getLeftText(), p.getRightText(),
                                                         p.getDisplayOrder()))
                        .toList(),
                q.getDifficulty(),
                resolveImages(q),
                q.getUpdatedAt()
        );
    }

    /** Return the list of image URLs for a question — prefers question_images, falls back to the legacy imageUrl field. */
    private List<String> resolveImages(com.fiecl.exampractice.domain.Question q) {
        if (q.getImages() != null && !q.getImages().isEmpty()) {
            return q.getImages().stream()
                    .sorted(Comparator.comparingInt(com.fiecl.exampractice.domain.QuestionImage::getDisplayOrder))
                    .map(com.fiecl.exampractice.domain.QuestionImage::getUrl)
                    .toList();
        }
        if (q.getImageUrl() != null && !q.getImageUrl().isBlank()) {
            return List.of(q.getImageUrl());
        }
        return List.of();
    }

    @Transactional(readOnly = true)
    public java.util.List<com.fiecl.exampractice.dto.QuestionAnalyticsDto> getQuestionAnalytics(String username, Long categoryId) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));
        // categoryId == null → ALL (across every category the user owns)
        boolean acrossAll = categoryId == null;
        if (!acrossAll) {
            if (categoryRepository.findByIdAndOwner_Id(categoryId, user.getId()).isEmpty()) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found");
            }
        }
        // Index mistake rows by question id
        java.util.Map<Long, Object[]> byQid = new java.util.HashMap<>();
        java.util.List<Object[]> rows = acrossAll
            ? examAnswerRepository.aggregateAnalyticsForUser(user.getId())
            : examAnswerRepository.aggregateAnalyticsByCategory(user.getId(), categoryId);
        for (Object[] row : rows) {
            byQid.put(((Number) row[0]).longValue(), row);
        }
        // Walk every question owned by the user (or just this category's questions)
        java.util.List<com.fiecl.exampractice.domain.Question> questions = acrossAll
            ? questionRepository.findAllByOwner(user.getId())
            : questionRepository.findByCategoryIdOrderByIdAsc(categoryId);
        java.util.List<com.fiecl.exampractice.dto.QuestionAnalyticsDto> out = new java.util.ArrayList<>();
        for (com.fiecl.exampractice.domain.Question q : questions) {
            Object[] row = byQid.get(q.getId());
            int answered = row == null ? 0 : ((Number) row[1]).intValue();
            int wrong    = row == null ? 0 : ((Number) row[2]).intValue();
            int correct  = row == null ? 0 : ((Number) row[3]).intValue();
            java.time.Instant last = null;
            if (row != null && row[4] != null) {
                if (row[4] instanceof java.sql.Timestamp ts) last = ts.toInstant();
                else if (row[4] instanceof java.time.Instant i) last = i;
            }
            String text = q.getQuestionText();
            // Don't truncate here — frontend handles display; keep full text for reveal/answer
            String correctAnswer = buildCorrectAnswerText(q);
            out.add(new com.fiecl.exampractice.dto.QuestionAnalyticsDto(
                    q.getId(), q.getCategory().getId(), q.getCategory().getName(),
                    text, q.getQuestionType().name(), q.getDifficulty(), q.isFavorite(),
                    answered, correct, wrong, last, correctAnswer));
        }
        return out;
    }

    /** Build a human-readable "correct answer" string for any question type.
     *  Uses the simple fields available on the Question entity (correctAnswerText, choices,
     *  acceptedAnswers, matchPairs). For ORDERING and CLOZE, falls back to the stored
     *  correctAnswerText column which holds the canonical serialized form.
     */
    private String buildCorrectAnswerText(com.fiecl.exampractice.domain.Question q) {
        try {
            var type = q.getQuestionType();
            String stored = q.getCorrectAnswerText();
            switch (type) {
                case MULTIPLE_CHOICE:
                case MULTI_SELECT: {
                    if (q.getChoices() != null && !q.getChoices().isEmpty()) {
                        String joined = q.getChoices().stream().filter(c -> c.isCorrect())
                                .map(c -> c.getChoiceText())
                                .reduce((a, b) -> a + ", " + b).orElse(null);
                        if (joined != null && !joined.isBlank()) return joined;
                    }
                    return stored;
                }
                case MATCHING: {
                    if (q.getMatchPairs() != null && !q.getMatchPairs().isEmpty()) {
                        String joined = q.getMatchPairs().stream()
                                .map(p -> p.getLeftText() + " → " + p.getRightText())
                                .reduce((a, b) -> a + "; " + b).orElse(null);
                        if (joined != null && !joined.isBlank()) return joined;
                    }
                    return stored;
                }
                case IDENTIFICATION:
                case TRUE_FALSE:
                case ENUMERATION: {
                    if (q.getAcceptedAnswers() != null && !q.getAcceptedAnswers().isEmpty()) {
                        String joined = q.getAcceptedAnswers().stream()
                                .map(a -> a.getAnswerText())
                                .reduce((a, b) -> a + ", " + b).orElse(null);
                        if (joined != null && !joined.isBlank()) return joined;
                    }
                    return stored;
                }
                case ORDERING:
                case CLOZE:
                default:
                    // For these, the canonical answer is already serialized in correct_answer_text.
                    return stored;
            }
        } catch (Exception ex) {
            // Best-effort — lazy init may fail; fall back to the stored column if present
            try { return q.getCorrectAnswerText(); } catch (Exception inner) { return null; }
        }
    }

    /**
     * Find questions the user has answered poorly — configurable by:
     *   - scope: "ALL" (every category), "FAVORITED_CATEGORIES" (only fav categories), or a category id
     *   - maxAccuracy: 0.0..1.0 (keep only questions at or below this accuracy)
     *   - minAttempts: only include questions answered at least this many times
     */
    @Transactional(readOnly = true)
    public java.util.List<com.fiecl.exampractice.dto.QuestionAnalyticsDto> getCommonMisses(
            String username, String scope, Long categoryId, double maxAccuracy, int minAttempts) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));

        java.util.List<com.fiecl.exampractice.domain.Question> questions;
        switch (scope == null ? "ALL" : scope.toUpperCase()) {
            case "CATEGORY": {
                if (categoryId == null) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "categoryId required for CATEGORY scope");
                }
                if (categoryRepository.findByIdAndOwner_Id(categoryId, user.getId()).isEmpty()) {
                    throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found");
                }
                questions = questionRepository.findByCategoryIdOrderByIdAsc(categoryId);
                break;
            }
            case "FAVORITED_CATEGORIES": {
                questions = questionRepository.findAllByFavoritedCategoriesOfUser(user.getId());
                break;
            }
            case "ALL":
            default:
                questions = questionRepository.findAllByOwner(user.getId());
                break;
        }

        // Index analytics by question id (cross-category aggregate of the user's answers)
        java.util.Map<Long, Object[]> byQid = new java.util.HashMap<>();
        for (Object[] row : examAnswerRepository.aggregateAnalyticsForUser(user.getId())) {
            byQid.put(((Number) row[0]).longValue(), row);
        }

        java.util.List<com.fiecl.exampractice.dto.QuestionAnalyticsDto> out = new java.util.ArrayList<>();
        for (com.fiecl.exampractice.domain.Question q : questions) {
            Object[] row = byQid.get(q.getId());
            if (row == null) continue;    // never answered → not a "common miss"
            int answered = ((Number) row[1]).intValue();
            int wrong    = ((Number) row[2]).intValue();
            int correct  = ((Number) row[3]).intValue();
            if (answered < minAttempts) continue;
            double acc = answered == 0 ? 0.0 : (double) correct / answered;
            if (acc > maxAccuracy) continue;
            java.time.Instant last = null;
            if (row[4] != null) {
                if (row[4] instanceof java.sql.Timestamp ts) last = ts.toInstant();
                else if (row[4] instanceof java.time.Instant i) last = i;
            }
            String text = q.getQuestionText();
            String correctAnswer = buildCorrectAnswerText(q);
            out.add(new com.fiecl.exampractice.dto.QuestionAnalyticsDto(
                    q.getId(), q.getCategory().getId(), q.getCategory().getName(),
                    text, q.getQuestionType().name(), q.getDifficulty(), q.isFavorite(),
                    answered, correct, wrong, last, correctAnswer));
        }
        // Worst accuracy first, then most-attempted as tie-breaker
        out.sort((a, b) -> {
            int cmp = Double.compare(a.accuracyRate(), b.accuracyRate());
            if (cmp != 0) return cmp;
            return Integer.compare(b.timesAnswered(), a.timesAnswered());
        });
        return out;
    }

    @Transactional(readOnly = true)
    public java.util.List<Long> getMostWrongedInCategory(String username, Long categoryId, int limit) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));
        if (categoryRepository.findByIdAndOwner_Id(categoryId, user.getId()).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found");
        }
        return examAnswerRepository.mostWrongedInCategory(user.getId(), categoryId, Math.max(1, Math.min(200, limit)));
    }

    @Transactional(readOnly = true)
    public java.util.List<Long> getMostWrongedAll(String username, int limit) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));
        return examAnswerRepository.mostWrongedAll(user.getId(), Math.max(1, Math.min(200, limit)));
    }

    public java.util.List<com.fiecl.exampractice.dto.QuestionMistakeStatsDto> getMistakeStats(String username, Long categoryId) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));
        List<Object[]> rows = examAnswerRepository.aggregateStatsByCategory(user.getId(), categoryId);
        List<com.fiecl.exampractice.dto.QuestionMistakeStatsDto> result = new java.util.ArrayList<>();
        for (Object[] row : rows) {
            Long qid = ((Number) row[0]).longValue();
            int total = ((Number) row[1]).intValue();
            int wrong = ((Number) row[2]).intValue();
            int correct = ((Number) row[3]).intValue();
            result.add(new com.fiecl.exampractice.dto.QuestionMistakeStatsDto(qid, total, wrong, correct));
        }
        return result;
    }

    private static ResponseStatusException badRequest(String msg) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, msg);
    }

    private static String normalizeDifficulty(String raw) {
        if (raw == null) return null;
        String t = raw.trim().toUpperCase();
        if (t.isEmpty()) return null;
        if (t.equals("EASY") || t.equals("MEDIUM") || t.equals("HARD")) return t;
        return null;
    }

    /** Replace the question's carousel images from the given list (clears old ones). */
    private void applyImages(com.fiecl.exampractice.domain.Question q, List<String> urls) {
        q.getImages().clear();
        if (urls == null) return;
        int order = 0;
        for (String url : urls) {
            if (url == null || url.isBlank()) continue;
            q.addImage(com.fiecl.exampractice.domain.QuestionImage.builder()
                    .url(url.trim())
                    .displayOrder(order++)
                    .build());
        }
    }
}