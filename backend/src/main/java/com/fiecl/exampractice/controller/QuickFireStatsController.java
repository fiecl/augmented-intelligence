package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.dto.QuickFireQuestionStatDto;
import com.fiecl.exampractice.dto.QuickFireSessionDto;
import com.fiecl.exampractice.service.QuickFireStatsService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/quickfire")
@RequiredArgsConstructor
public class QuickFireStatsController {
    private final QuickFireStatsService service;

    @GetMapping("/sessions/category/{id}")
    public List<QuickFireSessionDto> sessions(@AuthenticationPrincipal String username,
                                              @PathVariable Long id) {
        return service.sessionsInCategory(username, id);
    }

    @GetMapping("/question-stats/category/{id}")
    public List<QuickFireQuestionStatDto> questionStats(@AuthenticationPrincipal String username,
                                                        @PathVariable Long id) {
        return service.questionStats(username, id);
    }
}
