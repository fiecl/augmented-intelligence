package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.repository.UserRepository;
import com.fiecl.exampractice.service.StreakService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/streak")
@RequiredArgsConstructor
public class StreakController {

    private final StreakService streakService;
    private final UserRepository userRepository;

    @GetMapping
    public StreakService.StreakSummary summary(@AuthenticationPrincipal String username) {
        return streakService.summary(username);
    }

    @GetMapping("/study-time")
    public StreakService.StudyTime studyTime(@AuthenticationPrincipal String username) {
        return streakService.studyTime(username);
    }

    @PostMapping("/study-time")
    public void recordMinutes(@AuthenticationPrincipal String username, @RequestBody MinutesBody body) {
        com.fiecl.exampractice.domain.User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));
        streakService.recordMinutes(user, body.minutes());
    }

    public record MinutesBody(int minutes) {}

    @GetMapping("/heatmap")
    public java.util.List<StreakService.HeatmapCell> heatmap(
            @AuthenticationPrincipal String username,
            @org.springframework.web.bind.annotation.RequestParam(defaultValue = "180") int days) {
        return streakService.heatmap(username, days);
    }
}