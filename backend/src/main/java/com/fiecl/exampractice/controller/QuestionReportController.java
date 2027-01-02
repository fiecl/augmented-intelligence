package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.dto.QuestionReportDto;
import com.fiecl.exampractice.dto.SubmitReportRequest;
import com.fiecl.exampractice.service.QuestionReportService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/reports")
@RequiredArgsConstructor
public class QuestionReportController {
    private final QuestionReportService service;

    @PostMapping("/questions/{questionId}")
    public ResponseEntity<QuestionReportDto> submit(
            @AuthenticationPrincipal String username,
            @PathVariable Long questionId,
            @Valid @RequestBody SubmitReportRequest req) {
        return ResponseEntity.ok(service.submit(username, questionId, req));
    }

    @GetMapping("/open")
    public List<QuestionReportDto> listOpen(@org.springframework.security.core.annotation.AuthenticationPrincipal String username) {
        return service.openReports(username);
    }

    @GetMapping("/category/{categoryId}/question-ids")
    public Set<Long> unresolvedIdsByCategory(@PathVariable Long categoryId) {
        return service.unresolvedQuestionIds(categoryId);
    }

    @PostMapping("/{reportId}/resolve")
    public ResponseEntity<Void> resolve(@PathVariable Long reportId,
                                        @org.springframework.security.core.annotation.AuthenticationPrincipal String username) {
        service.resolve(reportId, username);
        return ResponseEntity.noContent().build();
    }
}
