package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.dto.CategoryDto;
import com.fiecl.exampractice.dto.QuestionDetailDto;
import com.fiecl.exampractice.dto.UpdateCategoryRequest;
import com.fiecl.exampractice.service.CategoryService;
import com.fiecl.exampractice.service.QuestionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/categories")
@RequiredArgsConstructor
public class CategoryController {

    private final CategoryService categoryService;
    private final QuestionService questionService;

    @GetMapping
    public List<CategoryDto> listAll() {
        return categoryService.listAll();
    }

    @GetMapping("/{id}")
    public CategoryDto get(@PathVariable Long id) {
        return categoryService.get(id);
    }

    @GetMapping("/{id}/questions")
    public List<QuestionDetailDto> listQuestions(@PathVariable Long id) {
        return questionService.listByCategory(id);
    }

    @PutMapping("/{id}")
    public CategoryDto update(@PathVariable Long id,
                              @Valid @RequestBody UpdateCategoryRequest req) {
        return categoryService.update(id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        categoryService.delete(id);
    }
}
