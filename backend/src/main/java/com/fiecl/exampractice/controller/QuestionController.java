package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.dto.CreateQuestionRequest;
import com.fiecl.exampractice.dto.QuestionDetailDto;
import com.fiecl.exampractice.dto.UpdateQuestionRequest;
import com.fiecl.exampractice.service.QuestionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/questions")
@RequiredArgsConstructor
public class QuestionController {

    private final QuestionService questionService;

    @GetMapping("/{id}")
    public QuestionDetailDto get(@PathVariable Long id) {
        return questionService.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public QuestionDetailDto create(@Valid @RequestBody CreateQuestionRequest req) {
        return questionService.create(req);
    }

    @PutMapping("/{id}")
    public QuestionDetailDto update(@PathVariable Long id,
                                    @Valid @RequestBody UpdateQuestionRequest req) {
        return questionService.update(id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        questionService.delete(id);
    }
}
