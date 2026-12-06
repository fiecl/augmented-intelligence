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

/**
 * Admin/management operations on questions: list-by-category, get-one,
 * create single, update, delete.
 */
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
                .build();

        applyAnswerOrChoices(q, req.type(), req.answer(), req.choices());

        return toDetail(questionRepository.save(q));
    }

    @Transactional
    public QuestionDetailDto update(Long id, UpdateQuestionRequest req) {
        Question q = questionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Question not found"));

        q.setQuestionText(req.text());
        q.setExplanation(req.explanation());

        if (q.getQuestionType() == QuestionType.IDENTIFICATION) {
            applyIdentificationAnswer(q, req.answer());
        } else {
            // orphanRemoval=true on the @OneToMany deletes the old choices
            q.getChoices().clear();
            applyMultipleChoice(q, req.choices());
        }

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
                    "Cannot delete: this question has been answered in a past exam. " +
                    "Delete the related exam session(s) first.");
        }
    }

    // ===== helpers =====

    private void applyAnswerOrChoices(Question q, QuestionType type, String answer,
                                      List<CreateQuestionRequest.ChoiceInput> choices) {
        if (type == QuestionType.IDENTIFICATION) {
            applyIdentificationAnswer(q, answer);
        } else {
            applyMultipleChoice(q, choices);
        }
    }

    private void applyIdentificationAnswer(Question q, String answer) {
        if (answer == null || answer.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "IDENTIFICATION questions require a non-blank 'answer'");
        }
        q.setCorrectAnswerText(answer.trim());
    }

    private void applyMultipleChoice(Question q, List<CreateQuestionRequest.ChoiceInput> choices) {
        if (choices == null || choices.size() < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "MULTIPLE_CHOICE questions need at least 2 choices");
        }
        long correctCount = choices.stream().filter(CreateQuestionRequest.ChoiceInput::correct).count();
        if (correctCount != 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "MULTIPLE_CHOICE questions need exactly 1 correct choice");
        }
        q.setCorrectAnswerText(null);
        int order = 0;
        for (var c : choices) {
            q.addChoice(QuestionChoice.builder()
                    .choiceText(c.text())
                    .correct(c.correct())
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
                q.getCorrectAnswerText(),
                q.getChoices().stream()
                        .sorted(Comparator.comparingInt(QuestionChoice::getDisplayOrder))
                        .map(c -> new ChoiceDetailDto(c.getId(), c.getChoiceText(), c.isCorrect(), c.getDisplayOrder()))
                        .toList()
        );
    }
}
