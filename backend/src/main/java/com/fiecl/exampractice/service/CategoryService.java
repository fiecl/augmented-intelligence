package com.fiecl.exampractice.service;

import com.fiecl.exampractice.domain.AcceptedAnswer;
import com.fiecl.exampractice.domain.Category;
import com.fiecl.exampractice.domain.MatchPair;
import com.fiecl.exampractice.domain.Question;
import com.fiecl.exampractice.domain.QuestionChoice;
import com.fiecl.exampractice.domain.QuestionType;
import com.fiecl.exampractice.domain.ScoringMode;
import com.fiecl.exampractice.dto.CategoryDto;
import com.fiecl.exampractice.dto.CreateCategoryRequest;
import com.fiecl.exampractice.dto.QuestionImportDto;
import com.fiecl.exampractice.dto.UpdateCategoryRequest;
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

@Service
@RequiredArgsConstructor
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final QuestionRepository questionRepository;
    private final ExamAnswerRepository examAnswerRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<CategoryDto> listAll() {
        return categoryRepository.findAll().stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public CategoryDto get(Long id) {
        Category c = categoryRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
        return toDto(c);
    }

    @Transactional
    public Category findOrCreateByName(String name) {
        return categoryRepository.findByName(name)
                .orElseGet(() -> categoryRepository.save(
                        Category.builder().name(name).build()
                ));
    }

    @Transactional
    public CategoryDto create(CreateCategoryRequest req) {
        String name = req.name().trim();
        categoryRepository.findByName(name).ifPresent(c -> {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A category named '" + name + "' already exists");
        });
        Category parent = null;
        if (req.parentId() != null) {
            parent = categoryRepository.findById(req.parentId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Parent category not found"));
        }
        Category c = Category.builder()
                .name(name)
                .description(req.description())
                .timeLimitMinutes(req.timeLimitMinutes())
                .favorite(Boolean.TRUE.equals(req.favorite()))
                .srsEnabled(Boolean.TRUE.equals(req.srsEnabled()))
                .perQuestionSeconds(req.perQuestionSeconds())
                .examDate(req.examDate())
                .parent(parent)
                .build();
        categoryRepository.save(c);
        return toDto(c);
    }

    @Transactional
    public CategoryDto update(Long id, UpdateCategoryRequest req) {
        Category c = categoryRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));

        categoryRepository.findByName(req.name().trim())
                .filter(other -> !other.getId().equals(id))
                .ifPresent(other -> {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "Another category already uses the name '" + req.name() + "'");
                });

        c.setName(req.name().trim());
        c.setDescription(req.description());
        c.setTimeLimitMinutes(req.timeLimitMinutes());
        if (req.favorite() != null) c.setFavorite(req.favorite());
        c.setExamDate(req.examDate());
        if (req.srsEnabled() != null) c.setSrsEnabled(req.srsEnabled());
        c.setPerQuestionSeconds(req.perQuestionSeconds());
        // Parent assignment — avoid cycles
        if (req.parentId() != null) {
            if (req.parentId().equals(id)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A category cannot be its own parent");
            }
            Category parent = categoryRepository.findById(req.parentId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Parent category not found"));
            // Walk up — reject if this category appears in parent's ancestry
            Category cursor = parent;
            while (cursor != null) {
                if (cursor.getId().equals(id)) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot create a circular parent relationship");
                }
                cursor = cursor.getParent();
            }
            c.setParent(parent);
        } else {
            c.setParent(null);
        }
        return toDto(c);
    }

    @Transactional(readOnly = true)
    public long countFavoriteQuestions() {
        return questionRepository.countByFavoriteTrue();
    }

    @Transactional(readOnly = true)
    public java.util.List<com.fiecl.exampractice.dto.CategoryMistakeSummaryDto> mistakeSummary(String username) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));
        List<Object[]> rows = examAnswerRepository.aggregateByCategory(user.getId());
        java.util.List<com.fiecl.exampractice.dto.CategoryMistakeSummaryDto> out = new java.util.ArrayList<>();
        for (Object[] row : rows) {
            Long cid = ((Number) row[0]).longValue();
            int total = ((Number) row[1]).intValue();
            int wrong = ((Number) row[2]).intValue();
            out.add(new com.fiecl.exampractice.dto.CategoryMistakeSummaryDto(cid, total, wrong));
        }
        return out;
    }

    /** Duplicate a category: copies every question (and its answers/choices/etc.)
     *  into a new category. The new one is named "<original> (copy)" or
     *  "<original> (copy 2)", "(copy 3)"…  if that's already taken. */
    @Transactional
    public CategoryDto duplicate(Long id) {
        Category src = categoryRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));

        String base = src.getName() + " (copy)";
        String newName = base;
        int n = 2;
        while (categoryRepository.findByName(newName).isPresent()) {
            newName = src.getName() + " (copy " + n++ + ")";
        }

        Category copy = Category.builder()
                .name(newName)
                .description(src.getDescription())
                .timeLimitMinutes(src.getTimeLimitMinutes())
                .favorite(false)
                .build();
        copy = categoryRepository.save(copy);

        for (Question orig : questionRepository.findByCategoryId(id)) {
            Question q = Question.builder()
                    .category(copy)
                    .questionType(orig.getQuestionType())
                    .questionText(orig.getQuestionText())
                    .explanation(orig.getExplanation())
                    .imageUrl(orig.getImageUrl())
                    .hint(orig.getHint())
                    .points(orig.getPoints())
                    .scoringMode(orig.getScoringMode())
                    .favorite(orig.isFavorite())
                    .correctAnswerText(orig.getCorrectAnswerText())
                    .build();
            for (var a : orig.getAcceptedAnswers()) {
                q.addAcceptedAnswer(AcceptedAnswer.builder()
                        .answerText(a.getAnswerText())
                        .displayOrder(a.getDisplayOrder())
                        .blankIndex(a.getBlankIndex())
                        .build());
            }
            for (var c : orig.getChoices()) {
                q.addChoice(QuestionChoice.builder()
                        .choiceText(c.getChoiceText())
                        .correct(c.isCorrect())
                        .displayOrder(c.getDisplayOrder())
                        .imageUrl(c.getImageUrl())
                        .build());
            }
            for (var mp : orig.getMatchPairs()) {
                q.addMatchPair(MatchPair.builder()
                        .leftText(mp.getLeftText())
                        .rightText(mp.getRightText())
                        .displayOrder(mp.getDisplayOrder())
                        .build());
            }
            questionRepository.save(q);
        }

        return toDto(copy);
    }

    @Transactional
    public CategoryDto setFavorite(Long id, boolean favorite) {
        Category c = categoryRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
        c.setFavorite(favorite);
        return toDto(c);
    }

    @Transactional
    public void delete(Long id) {
        if (!categoryRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found");
        }
        try {
            categoryRepository.deleteById(id);
            categoryRepository.flush();
        } catch (DataIntegrityViolationException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cannot delete: questions in this category have answers in past exams. " +
                    "Delete the relevant exam history first.");
        }
    }

    /**
     * Build an import-compatible JSON payload for every question in the given category.
     * The output round-trips through QuestionImportService.importBatch() to recreate the category.
     */
    @Transactional(readOnly = true)
    public QuestionImportDto export(Long id) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));

        List<Question> questions = questionRepository.findByCategoryId(id).stream()
                .sorted(Comparator.comparing(Question::getId))
                .toList();

        List<QuestionImportDto.ImportedQuestion> items = new ArrayList<>(questions.size());
        for (Question q : questions) {
            items.add(toImportedQuestion(q));
        }

        return new QuestionImportDto(
                category.getName(),
                category.getTimeLimitMinutes(),
                items);
    }

    private QuestionImportDto.ImportedQuestion toImportedQuestion(Question q) {
        QuestionType type = q.getQuestionType();

        List<String> answer = null;
        List<String> items = null;
        List<QuestionImportDto.ImportedChoice> choices = null;
        List<QuestionImportDto.ImportedPair> pairs = null;
        List<QuestionImportDto.ImportedClozeBlank> blanks = null;

        switch (type) {
            case IDENTIFICATION -> {
                List<String> accepted = q.getAcceptedAnswers().stream()
                        .sorted(Comparator.comparingInt(AcceptedAnswer::getDisplayOrder))
                        .map(AcceptedAnswer::getAnswerText)
                        .toList();
                if (accepted.isEmpty() && q.getCorrectAnswerText() != null) {
                    answer = List.of(q.getCorrectAnswerText());
                } else {
                    answer = accepted;
                }
            }
            case TRUE_FALSE -> answer = List.of(q.getCorrectAnswerText());
            case ENUMERATION, ORDERING -> items = q.getAcceptedAnswers().stream()
                    .sorted(Comparator.comparingInt(AcceptedAnswer::getDisplayOrder))
                    .map(AcceptedAnswer::getAnswerText)
                    .toList();
            case MULTIPLE_CHOICE, MULTI_SELECT -> choices = q.getChoices().stream()
                    .sorted(Comparator.comparingInt(QuestionChoice::getDisplayOrder))
                    .map(c -> new QuestionImportDto.ImportedChoice(
                            c.getChoiceText(), c.isCorrect(), c.getImageUrl()))
                    .toList();
            case MATCHING -> pairs = q.getMatchPairs().stream()
                    .sorted(Comparator.comparingInt(MatchPair::getDisplayOrder))
                    .map(p -> new QuestionImportDto.ImportedPair(p.getLeftText(), p.getRightText()))
                    .toList();
            case CLOZE -> {
                java.util.TreeMap<Integer, java.util.List<String>> grouped = new java.util.TreeMap<>();
                q.getAcceptedAnswers().stream()
                        .sorted(Comparator.comparingInt(AcceptedAnswer::getDisplayOrder))
                        .forEach(a -> grouped.computeIfAbsent(a.getBlankIndex(),
                                k -> new java.util.ArrayList<>()).add(a.getAnswerText()));
                blanks = grouped.values().stream()
                        .map(QuestionImportDto.ImportedClozeBlank::new)
                        .toList();
            }
        }

        // Only include scoringMode if it differs from the default for this type
        ScoringMode mode = q.getScoringMode();
        ScoringMode defaultMode = switch (type) {
            case ENUMERATION, MATCHING, CLOZE, ORDERING -> ScoringMode.PARTIAL;
            default -> ScoringMode.BINARY;
        };
        ScoringMode emittedMode = (mode == defaultMode) ? null : mode;

        // Emit points only if non-1 (importer treats null as 1)
        BigDecimal points = q.getPoints();
        BigDecimal emittedPoints = (points == null || points.compareTo(BigDecimal.ONE) == 0)
                ? null : points;

        // Emit favorite only when true
        Boolean emittedFav = q.isFavorite() ? Boolean.TRUE : null;

        return new QuestionImportDto.ImportedQuestion(
                type,
                q.getQuestionText(),
                q.getExplanation(),
                q.getImageUrl(),
                q.getHint(),
                emittedPoints,
                emittedMode,
                emittedFav,
                answer,
                items,
                choices,
                pairs,
                blanks
        );
    }

    private CategoryDto toDto(Category c) {
        Integer daysToExam = null;
        if (c.getExamDate() != null) {
            long days = java.time.temporal.ChronoUnit.DAYS.between(
                    java.time.LocalDate.now(), c.getExamDate());
            daysToExam = (int) days;
        }
        return new CategoryDto(
                c.getId(),
                c.getName(),
                c.getDescription(),
                c.getTimeLimitMinutes(),
                c.isFavorite(),
                questionRepository.countByCategoryId(c.getId()),
                questionRepository.countByCategoryIdAndFavoriteTrue(c.getId()),
                c.getExamDate(),
                c.getParent() != null ? c.getParent().getId() : null,
                daysToExam,
                c.isSrsEnabled(),
                c.getPerQuestionSeconds()
        );
    }
}
