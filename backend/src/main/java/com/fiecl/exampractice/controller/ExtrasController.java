package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.dto.*;
import com.fiecl.exampractice.service.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class ExtrasController {

    private final DailyGoalService dailyGoalService;
    private final BankHealthService bankHealthService;
    private final DailyReviewService dailyReviewService;
    private final DrillScoreService drillScoreService;

    // === Feature 2: Daily goal ===
    @GetMapping("/api/goal/today")
    public DailyGoalDto todayGoal(@AuthenticationPrincipal String username) {
        return dailyGoalService.summary(username);
    }

    public record SetGoalBody(int goal) {}

    @PutMapping("/api/goal")
    public DailyGoalDto setGoal(@AuthenticationPrincipal String username,
                                @RequestBody SetGoalBody body) {
        dailyGoalService.setGoal(username, body.goal());
        return dailyGoalService.summary(username);
    }

    // === Feature 5: Bank health ===
    @GetMapping("/api/bank-health")
    public BankHealthDto bankHealth(@AuthenticationPrincipal String username) {
        return bankHealthService.build(username);
    }

    // === Feature 6: Daily review pick ===
    @GetMapping("/api/daily-pick")
    public List<Long> dailyPick(@AuthenticationPrincipal String username,
                                @RequestParam(defaultValue = "10") int limit) {
        return dailyReviewService.pickDaily(username, limit);
    }

    // === Feature 3: Timed drill score save/load ===
    @PostMapping("/api/drill/scores")
    public DrillScoreDto saveDrill(@AuthenticationPrincipal String username,
                                   @Valid @RequestBody SaveDrillScoreRequest req) {
        return drillScoreService.save(username, req);
    }

    @GetMapping("/api/drill/scores/best")
    public List<DrillScoreDto> bestDrill(@AuthenticationPrincipal String username) {
        return drillScoreService.best(username);
    }
}
