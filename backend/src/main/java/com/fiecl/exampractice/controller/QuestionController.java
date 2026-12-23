package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.domain.ScoringMode;
import com.fiecl.exampractice.dto.CreateQuestionRequest;
import com.fiecl.exampractice.dto.QuestionDetailDto;
import com.fiecl.exampractice.dto.UpdateQuestionRequest;
import com.fiecl.exampractice.service.QuestionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/questions")
@RequiredArgsConstructor
public class QuestionController {

    private final QuestionService questionService;

    @GetMapping("/most-wronged")
    public java.util.List<Long> mostWrongedAcrossAll(
            @org.springframework.security.core.annotation.AuthenticationPrincipal String username,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue = "20") int limit) {
        return questionService.getMostWrongedAll(username, limit);
    }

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

    /** Toggle or set the favorite flag on a question. */
    @PatchMapping("/{id}/favorite")
    public QuestionDetailDto setFavorite(@PathVariable Long id,
                                         @RequestBody FavoriteRequest req) {
        return questionService.setFavorite(id, req.favorite());
    }

    /** Delete many questions in one request. Returns the ids that couldn't be removed. */
    @PostMapping("/batch-delete")
    public Map<String, Object> batchDelete(@RequestBody IdsRequest req) {
        List<Long> failed = questionService.bulkDelete(req.ids());
        return Map.of(
                "deleted", req.ids() == null ? 0 : req.ids().size() - failed.size(),
                "failedIds", failed
        );
    }

    /** Set points / scoring mode / favorite on many questions in one request. */
    @PostMapping("/batch-update")
    public Map<String, Object> batchUpdate(@RequestBody BatchUpdateRequest req) {
        int n = questionService.bulkUpdate(req.ids(), req.favorite(), req.points(), req.scoringMode(), req.difficulty(), req.categoryId());
        return Map.of("updated", n);
    }

    public record FavoriteRequest(boolean favorite) {}
    public record IdsRequest(List<Long> ids) {}
    public record BatchUpdateRequest(List<Long> ids,
                                     Boolean favorite,
                                     BigDecimal points,
                                     ScoringMode scoringMode,
                                     String difficulty,
                                     Long categoryId) {}
}
