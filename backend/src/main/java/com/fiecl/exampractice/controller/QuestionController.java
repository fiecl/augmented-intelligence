package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.domain.ScoringMode;
import com.fiecl.exampractice.dto.CreateQuestionRequest;
import com.fiecl.exampractice.dto.QuestionDetailDto;
import com.fiecl.exampractice.dto.UpdateQuestionRequest;
import com.fiecl.exampractice.service.QuestionService;
import com.fiecl.exampractice.repository.UserRepository;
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
    private final UserRepository userRepository;

    @GetMapping("/most-wronged")
    public java.util.List<Long> mostWrongedAcrossAll(
            @org.springframework.security.core.annotation.AuthenticationPrincipal String username,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue = "20") int limit) {
        return questionService.getMostWrongedAll(username, limit);
    }

    @GetMapping("/{id}")
    public QuestionDetailDto get(@PathVariable Long id,
                                    @org.springframework.security.core.annotation.AuthenticationPrincipal String username) {
        return questionService.get(id, username);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public QuestionDetailDto create(@Valid @RequestBody CreateQuestionRequest req,
                                   @org.springframework.security.core.annotation.AuthenticationPrincipal String username) {
        return questionService.create(req, username);
    }

    @PutMapping("/{id}")
    public QuestionDetailDto update(@PathVariable Long id,
                                    @Valid @RequestBody UpdateQuestionRequest req,
                                    @org.springframework.security.core.annotation.AuthenticationPrincipal String username) {
        return questionService.update(id, req, username);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id,
                       @org.springframework.security.core.annotation.AuthenticationPrincipal String username) {
        questionService.delete(id, username);
    }

    /** Toggle or set the favorite flag on a question. */
    @PatchMapping("/{id}/favorite")
    public QuestionDetailDto setFavorite(@PathVariable Long id,
                                         @RequestBody FavoriteRequest req,
                                         @org.springframework.security.core.annotation.AuthenticationPrincipal String username) {
        return questionService.setFavorite(id, req.favorite(), username);
    }

    /** Delete many questions in one request. Returns the ids that couldn't be removed. */
    @PostMapping("/batch-delete")
    public Map<String, Object> batchDelete(@RequestBody IdsRequest req,
                                           @org.springframework.security.core.annotation.AuthenticationPrincipal String username) {
        List<Long> failed = questionService.bulkDelete(req.ids(), username);
        return Map.of(
                "deleted", req.ids() == null ? 0 : req.ids().size() - failed.size(),
                "failedIds", failed
        );
    }

    /** Set points / scoring mode / favorite on many questions in one request. */
    @PostMapping("/batch-update")
    public Map<String, Object> batchUpdate(@RequestBody BatchUpdateRequest req,
                                           @org.springframework.security.core.annotation.AuthenticationPrincipal String username) {
        var user = userRepository.findByUsername(username).orElse(null);
        Long userId = user != null ? user.getId() : null;
        int n = questionService.bulkUpdate(req.ids(), req.favorite(), req.points(), req.scoringMode(), req.difficulty(), req.categoryId(), userId);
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

    /**
     * All favorited questions of a given type owned by the signed-in user,
     * across every category. Returns a flat list.
     * Query param version — avoids any conflict with `/{id}`.
     */
    @org.springframework.web.bind.annotation.GetMapping("/favorites")
    public java.util.List<com.fiecl.exampractice.dto.QuestionDetailDto> favoritesByType(
            @org.springframework.web.bind.annotation.RequestParam(name = "type", required = false) String type,
            @org.springframework.security.core.annotation.AuthenticationPrincipal String username) {
        return questionService.listFavoriteByType(type, username);
    }


    /** Q-stats analytics across EVERY category the user owns. */
    @org.springframework.web.bind.annotation.GetMapping("/analytics/all")
    public java.util.List<com.fiecl.exampractice.dto.QuestionAnalyticsDto> analyticsAll(
            @org.springframework.security.core.annotation.AuthenticationPrincipal String username) {
        return questionService.getQuestionAnalytics(username, null);
    }


    /**
     * Find questions the user frequently gets wrong, configurable by scope + thresholds.
     * scope: ALL | FAVORITED_CATEGORIES | CATEGORY (with categoryId)
     */
    @org.springframework.web.bind.annotation.GetMapping("/common-misses")
    public java.util.List<com.fiecl.exampractice.dto.QuestionAnalyticsDto> commonMisses(
            @org.springframework.web.bind.annotation.RequestParam(defaultValue = "ALL") String scope,
            @org.springframework.web.bind.annotation.RequestParam(required = false) Long categoryId,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue = "0.6") double maxAccuracy,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue = "2") int minAttempts,
            @org.springframework.security.core.annotation.AuthenticationPrincipal String username) {
        return questionService.getCommonMisses(username, scope, categoryId, maxAccuracy, minAttempts);
    }


    /** Fetch a specific set of questions by ID (user-scoped). Returns in id-order matching the request. */
    @org.springframework.web.bind.annotation.GetMapping("/by-ids")
    public java.util.List<com.fiecl.exampractice.dto.QuestionDetailDto> listByIds(
            @org.springframework.web.bind.annotation.RequestParam("ids") String ids,
            @org.springframework.security.core.annotation.AuthenticationPrincipal String username) {
        var list = java.util.Arrays.stream(ids.split(","))
            .map(String::trim).filter(s -> !s.isBlank())
            .map(Long::parseLong).toList();
        return questionService.listByIds(list, username);
    }

}
