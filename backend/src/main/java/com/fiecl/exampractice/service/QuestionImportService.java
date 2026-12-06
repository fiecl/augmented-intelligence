package com.fiecl.exampractice.service;

import com.fiecl.exampractice.domain.Category;
import com.fiecl.exampractice.domain.Question;
import com.fiecl.exampractice.domain.QuestionChoice;
import com.fiecl.exampractice.domain.QuestionType;
import com.fiecl.exampractice.dto.QuestionImportDto;
import com.fiecl.exampractice.repository.QuestionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

/**
 * Validates and persists a batch of questions uploaded as JSON.
 * Repeated uploads append, they don't replace.
 */
@Service
@RequiredArgsConstructor
public class QuestionImportService {

    private final CategoryService categoryService;
    private final QuestionRepository questionRepository;

    @Transactional
    public int importBatch(QuestionImportDto dto) {
        Category category = categoryService.findOrCreateByName(dto.category().trim());

        List<Question> toSave = dto.questions().stream()
                .map(q -> buildQuestion(q, category))
                .toList();

        questionRepository.saveAll(toSave);
        return toSave.size();
    }

    private Question buildQuestion(QuestionImportDto.ImportedQuestion dto, Category category) {
        Question q = Question.builder()
                .category(category)
                .questionType(dto.type())
                .questionText(dto.text())
                .explanation(dto.explanation())
                .build();

        if (dto.type() == QuestionType.IDENTIFICATION) {
            if (dto.answer() == null || dto.answer().isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "IDENTIFICATION question missing 'answer': " + dto.text());
            }
            q.setCorrectAnswerText(dto.answer().trim());
        } else if (dto.type() == QuestionType.MULTIPLE_CHOICE) {
            if (dto.choices() == null || dto.choices().size() < 2) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "MULTIPLE_CHOICE question needs at least 2 choices: " + dto.text());
            }
            long correctCount = dto.choices().stream().filter(QuestionImportDto.ImportedChoice::correct).count();
            if (correctCount != 1) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "MULTIPLE_CHOICE question needs exactly 1 correct choice: " + dto.text());
            }
            int order = 0;
            for (var c : dto.choices()) {
                q.addChoice(QuestionChoice.builder()
                        .choiceText(c.text())
                        .correct(c.correct())
                        .displayOrder(order++)
                        .build());
            }
        }
        return q;
    }
}
