package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.dto.*;
import com.fiecl.exampractice.service.AchievementService;
import com.fiecl.exampractice.service.ExtrasV2Service;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import com.fiecl.exampractice.dto.LeechDto;
import com.fiecl.exampractice.dto.HeatmapCellDto;
import com.fiecl.exampractice.dto.TrendSeriesDto;

@RestController
@RequiredArgsConstructor
public class ExtrasV2Controller {
    private final ExtrasV2Service extrasV2Service;
    private final AchievementService achievementService;

    // Search
    @GetMapping("/api/search/questions")
    public List<SearchResultDto> search(@RequestParam String q,
                                        @RequestParam(defaultValue = "25") int limit) {
        return extrasV2Service.search(q, limit);
    }

    // Weekly goal
    @GetMapping("/api/goal/weekly")
    public WeeklyGoalDto weeklyGoal(@AuthenticationPrincipal String username) {
        return extrasV2Service.weeklyGoal(username);
    }

    public record SetWeeklyBody(int goal) {}
    @PutMapping("/api/goal/weekly")
    public WeeklyGoalDto setWeeklyGoal(@AuthenticationPrincipal String username,
                                       @RequestBody SetWeeklyBody body) {
        return extrasV2Service.setWeeklyGoal(username, body.goal());
    }

    // Study plan
    @GetMapping("/api/study-plan/category/{id}")
    public StudyPlanDto studyPlan(@AuthenticationPrincipal String username, @PathVariable Long id) {
        return extrasV2Service.studyPlan(username, id);
    }

    // Mastery
    @GetMapping("/api/mastery")
    public List<CategoryMasteryDto> mastery(@AuthenticationPrincipal String username) {
        return extrasV2Service.mastery(username);
    }

    // Achievements
    @GetMapping("/api/achievements")
    public List<AchievementDto> earned(@AuthenticationPrincipal String username) {
        return achievementService.list(username);
    }

    @GetMapping("/api/achievements/catalog")
    public List<Map<String, Object>> catalog(@AuthenticationPrincipal String username) {
        return achievementService.catalog(username);
    }

    @GetMapping("/api/leeches")
    public List<LeechDto> leeches(@AuthenticationPrincipal String username,
                                  @RequestParam(defaultValue = "20") int limit) {
        return extrasV2Service.leeches(username, Math.max(1, Math.min(100, limit)));
    }

    @GetMapping("/api/activity/heatmap")
    public List<HeatmapCellDto> heatmap(@AuthenticationPrincipal String username,
                                        @RequestParam(defaultValue = "182") int days) {
        return extrasV2Service.heatmap(username, days);
    }

    @GetMapping("/api/trends/accuracy")
    public List<TrendSeriesDto> trends(@AuthenticationPrincipal String username,
                                       @RequestParam(defaultValue = "84") int days) {
        return extrasV2Service.accuracyTrends(username, days);
    }

}