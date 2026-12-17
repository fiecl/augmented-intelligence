package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.dto.AnswerResultDto;
import com.fiecl.exampractice.dto.ExamSessionDto;
import com.fiecl.exampractice.dto.StartExamRequest;
import com.fiecl.exampractice.dto.SubmitAnswerRequest;
import com.fiecl.exampractice.service.ExamService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/exams")
@RequiredArgsConstructor
public class ExamController {

    private final ExamService examService;

    @PostMapping("/start")
    public ExamSessionDto start(@AuthenticationPrincipal String username,
                                @Valid @RequestBody StartExamRequest req) {
        return examService.startExam(username, req);
    }

    @PostMapping("/answer")
    public AnswerResultDto answer(@AuthenticationPrincipal String username,
                                  @Valid @RequestBody SubmitAnswerRequest req) {
        return examService.submitAnswer(username, req);
    }

    @PostMapping("/{sessionId}/complete")
    public ExamSessionDto complete(@AuthenticationPrincipal String username,
                                   @PathVariable Long sessionId) {
        return examService.completeSession(username, sessionId);
    }

    @GetMapping("/history")
    public List<ExamSessionDto> history(@AuthenticationPrincipal String username) {
        return examService.listHistory(username);
    }

    @GetMapping("/stats")
    public com.fiecl.exampractice.dto.StatsDto stats(@AuthenticationPrincipal String username) {
        return examService.getStats(username);
    }

    @GetMapping("/sessions/{sessionId}")
    public com.fiecl.exampractice.dto.SessionDetailDto sessionDetail(@AuthenticationPrincipal String username,
                                                                     @PathVariable Long sessionId) {
        return examService.getSessionDetail(username, sessionId);
    }

    @DeleteMapping("/{sessionId}")
    @org.springframework.web.bind.annotation.ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
    public void deleteSession(@AuthenticationPrincipal String username,
                              @PathVariable Long sessionId) {
        examService.deleteSession(username, sessionId);
    }
}
