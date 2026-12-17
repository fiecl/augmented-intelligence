package com.fiecl.exampractice.service;

import com.fiecl.exampractice.domain.*;
import com.fiecl.exampractice.dto.*;
import com.fiecl.exampractice.repository.CategoryRepository;
import com.fiecl.exampractice.repository.QuestionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class QuestionService {

    private final QuestionRepository questionRepository;
    private final CategoryRepository categoryRepository;

    @Transactional(readOnly = true)
    public List<QuestionDetailDto> listByCategory(Long categoryId) {
        if (!categoryRepository.existsById(categoryId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found");
        }
        return questionRepository.findByCategoryId(categoryId).stream()
                .map(this::toDetail)
                .toList();
    }

    @Transactional(readOnly = true)
    public QuestionDetailDto get(Long id) {
        Question q = questionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Question not found"));
        return toDetail(q);
    }

    @Transactional
    public QuestionDetailDto create(CreateQuestionRequest req) {
        Category category = categoryRepository.findById(req.categoryId())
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
                .build();

        applyByType(q, req.type(), req.answer(), req.items(), req.choices(), req.pairs());

        return toDetail(questionRepository.save(q));
    }

    @Transactional
    public QuestionDetailDto update(Long id, UpdateQuestionRequest req) {
        Question q = questionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Question not found"));

        q.setQuestionText(req.text());
        q.setExplanation(req.explanation());
        q.setImageUrl(QuestionImportService.nullIfBlank(req.imageUrl()));
        q.setHint(QuestionImportService.nullIfBlank(req.hint()));
        q.setPoints(QuestionImportService.resolvePoints(req.points()));
        q.setScoringMode(QuestionImportService.resolveScoringMode(req.scoringMode(), q.getQuestionType()));

        q.getAcceptedAnswers().clear();
        q.getChoices().clear();
        q.getMatchPairs().clear();
        q.setCorrectAnswerText(null);

        applyByType(q, q.getQuestionType(), req.answer(), req.items(), req.choices(), req.pairs());

        return toDetail(q);
    }

    @Transactional
    public void delete(Long id) {
        if (!questionRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Question not found");
        }
        try {
            questionRepository.deleteById(id);
            questionRepository.flush();
        } catch (DataIntegrityViolationException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cannot delete: this question has been answered in a past exam.");
        }
    }

    private void applyByType(Question q, QuestionType type,
                             List<String> answer,
                             List<String> items,
                             List<CreateQuestionRequest.ChoiceInput> choices,
                             List<CreateQuestionRequest.PairInput> pairs) {
        switch (type) {
            case IDENTIFICATION -> applyIdentification(q, answer);
            case MULTIPLE_CHOICE -> applyChoices(q, choices, false);
            case TRUE_FALSE -> applyTrueFalse(q, answer);
            case ENUMERATION -> applyEnumeration(q, items);
            case MULTI_SELECT -> applyChoices(q, choices, true);
            case MATCHING -> applyMatching(q, pairs);
        }
    }

    private void applyIdentification(Question q, List<String> answers) {
        List<String> cleaned = QuestionImportService.cleanAnswers(answers);
        if (cleaned.isEmpty()) throw badRequest("IDENTIFICATION requires at least one answer");
        q.setCorrectAnswerText(cleaned.get(0));
        int order = 0;
        for (String a : cleaned) {
            q.addAcceptedAnswer(AcceptedAnswer.builder().answerText(a).displayOrder(order++).build());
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
            q.addAcceptedAnswer(AcceptedAnswer.builder().answerText(item).displayOrder(order++).build());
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

    private QuestionDetailDto toDetail(Question q) {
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
                q.getCorrectAnswerText(),
                q.getAcceptedAnswers().stream()
                        .sorted(Comparator.comparingInt(AcceptedAnswer::getDisplayOrder))
                        .map(AcceptedAnswer::getAnswerText)
                        .toList(),
                q.getChoices().stream()
                        .sorted(Comparator.comparingInt(QuestionChoice::getDisplayOrder))
                        .map(c -> new ChoiceDetailDto(c.getId(), c.getChoiceText(), c.isCorrect(),
                                                      c.getDisplayOrder(), c.getImageUrl()))
                        .toList(),
                q.getMatchPairs().stream()
                        .sorted(Comparator.comparingInt(MatchPair::getDisplayOrder))
                        .map(p -> new MatchPairDetailDto(p.getId(), p.getLeftText(), p.getRightText(),
                                                         p.getDisplayOrder()))
                        .toList()
        );
    }

    private static ResponseStatusException badRequest(String msg) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, msg);
    }
}
