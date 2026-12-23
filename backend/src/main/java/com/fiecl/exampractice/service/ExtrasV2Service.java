package com.fiecl.exampractice.service;

import com.fiecl.exampractice.domain.Category;
import com.fiecl.exampractice.domain.User;
import com.fiecl.exampractice.dto.*;
import com.fiecl.exampractice.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import com.fiecl.exampractice.dto.LeechDto;
import com.fiecl.exampractice.dto.HeatmapCellDto;
import com.fiecl.exampractice.dto.TrendPointDto;
import com.fiecl.exampractice.dto.TrendSeriesDto;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ExtrasV2Service {
    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;
    private final QuestionRepository questionRepository;
    private final ExamAnswerRepository examAnswerRepository;

    @Transactional(readOnly = true)
    public List<SearchResultDto> search(String query, int limit) {
        if (query == null || query.trim().length() < 2) return List.of();
        List<Object[]> rows = questionRepository.searchByText(query.trim(), Math.min(100, Math.max(1, limit)));
        List<SearchResultDto> out = new ArrayList<>();
        for (Object[] r : rows) {
            out.add(new SearchResultDto(
                    ((Number) r[0]).longValue(),
                    r[1] == null ? null : ((Number) r[1]).longValue(),
                    (String) r[2],       // categoryName
                    (String) r[3],       // questionText
                    (String) r[4],       // correctAnswerText
                    r[5] != null && ((Boolean) r[5]),   // hasImage
                    (String) r[6],       // type
                    (String) r[7],       // difficulty
                    r[8] != null && ((Boolean) r[8])    // favorite
            ));
        }
        return out;
    }

    @Transactional(readOnly = true)
    public WeeklyGoalDto weeklyGoal(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        Instant start = LocalDate.now(ZoneOffset.UTC).minusDays(7).atStartOfDay().toInstant(ZoneOffset.UTC);
        long answered = examAnswerRepository.countForUserSince(user.getId(), start);
        int goal = user.getWeeklyGoal();
        double pct = goal == 0 ? 1.0 : Math.min(1.0, (double) answered / goal);
        return new WeeklyGoalDto(goal, answered, pct);
    }

    @Transactional
    public WeeklyGoalDto setWeeklyGoal(String username, int goal) {
        if (goal < 1 || goal > 2000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Weekly goal must be 1-2000");
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        user.setWeeklyGoal(goal);
        return weeklyGoal(username);
    }

    @Transactional(readOnly = true)
    public StudyPlanDto studyPlan(String username, Long categoryId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        Category c = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
        long total = questionRepository.countByCategoryId(categoryId);
        Integer daysToExam = null;
        if (c.getExamDate() != null) {
            long days = ChronoUnit.DAYS.between(LocalDate.now(), c.getExamDate());
            daysToExam = (int) days;
        }
        long neverAnswered = questionRepository.countNeverAnsweredInCategory(user.getId(), categoryId);
        int perDay;
        String rec;
        if (daysToExam == null) {
            perDay = (int) Math.max(5, Math.min(50, total / 30));
            rec = "No exam date set. Aim for " + perDay + " questions/day to steadily cover the category in ~30 days.";
        } else if (daysToExam <= 0) {
            perDay = 0;
            rec = "Exam date has passed. Update the exam date in Manage to get a plan.";
        } else {
            perDay = (int) Math.max(1, Math.ceil((double) neverAnswered / daysToExam));
            long reviewPerDay = Math.max(5, (long) Math.ceil((double) total * 0.05));
            rec = "Cover the " + neverAnswered + " untouched questions by doing ≈" + perDay
                + " fresh + " + reviewPerDay + " review questions/day for the next " + daysToExam + " days.";
        }
        return new StudyPlanDto(categoryId, c.getName(), daysToExam, total, neverAnswered, perDay, rec);
    }

    @Transactional(readOnly = true)
    public List<CategoryMasteryDto> mastery(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        Instant since = Instant.now().minus(90, ChronoUnit.DAYS);
        List<Object[]> rows = examAnswerRepository.masteryByCategory(user.getId(), since);
        List<CategoryMasteryDto> out = new ArrayList<>();
        for (Object[] r : rows) {
            long cid = ((Number) r[0]).longValue();
            String name = (String) r[1];
            long total = ((Number) r[2]).longValue();
            long correct = ((Number) r[3]).longValue();
            double acc = total == 0 ? 0 : (double) correct / total;
            String level;
            if (total < 10) level = "NEW";
            else if (acc >= 0.95 && total >= 30) level = "MASTERED";
            else if (acc >= 0.80) level = "PROFICIENT";
            else if (acc >= 0.60) level = "LEARNING";
            else level = "STRUGGLING";
            out.add(new CategoryMasteryDto(cid, name, total, correct, acc, level));
        }
        return out;
    }


    @Transactional(readOnly = true, noRollbackFor = Exception.class)
    public List<LeechDto> leeches(String username, int limit) {
        if (username == null) return List.of();
        User user = userRepository.findByUsername(username).orElse(null);
        if (user == null) return List.of();
        List<Object[]> rows;
        try {
            rows = examAnswerRepository.leechCandidates(user.getId(), 3, 0.40);
        } catch (Exception ex) {
            // Log and return empty rather than 500ing: leech review is a nice-to-have
            System.err.println("[ExtrasV2Service.leeches] query failed: " + ex.getMessage());
            return List.of();
        }
        List<LeechDto> out = new ArrayList<>();
        for (Object[] r : rows) {
            Long qid = ((Number) r[0]).longValue();
            int total = ((Number) r[1]).intValue();
            int correct = ((Number) r[2]).intValue();
            int wrong = total - correct;
            double accuracy = total > 0 ? (double) correct / total : 0.0;

            List<Boolean> recent = examAnswerRepository.recentAnswersForQuestion(user.getId(), qid, 10);
            int consecutiveWrong = 0;
            for (Boolean b : recent) {
                if (b == null || b) break;
                consecutiveWrong++;
            }

            final int t = total; final int w = wrong; final double a = accuracy; final int cw = consecutiveWrong;
            questionRepository.findById(qid).ifPresent(q -> out.add(new LeechDto(
                    qid,
                    q.getCategory() != null ? q.getCategory().getId() : null,
                    q.getCategory() != null ? q.getCategory().getName() : null,
                    q.getQuestionText(),
                    q.getQuestionType() != null ? q.getQuestionType().name() : null,
                    q.getDifficulty(),
                    t, w, a, cw
            )));
            if (out.size() >= limit) break;
        }
        return out;
    }

    @Transactional(readOnly = true, noRollbackFor = Exception.class)
    public List<HeatmapCellDto> heatmap(String username, int days) {
        if (username == null) return List.of();
        User user = userRepository.findByUsername(username).orElse(null);
        if (user == null) return List.of();
        int capped = Math.max(7, Math.min(400, days));
        List<Object[]> rows;
        try {
            rows = examAnswerRepository.heatmap(user.getId(), capped);
        } catch (Exception ex) {
            System.err.println("[ExtrasV2Service.heatmap] query failed: " + ex.getMessage());
            rows = List.of();
        }
        Map<String, Long> byDate = new LinkedHashMap<>();
        for (Object[] r : rows) byDate.put((String) r[0], ((Number) r[1]).longValue());

        List<HeatmapCellDto> out = new ArrayList<>(capped);
        LocalDate end = LocalDate.now();
        LocalDate start = end.minusDays(capped - 1);
        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            String key = d.toString();
            out.add(new HeatmapCellDto(key, byDate.getOrDefault(key, 0L)));
        }
        return out;
    }

    @Transactional(readOnly = true, noRollbackFor = Exception.class)
    public List<TrendSeriesDto> accuracyTrends(String username, int days) {
        if (username == null) return List.of();
        User user = userRepository.findByUsername(username).orElse(null);
        if (user == null) return List.of();
        int capped = Math.max(14, Math.min(365, days));
        List<Object[]> rows;
        try {
            rows = examAnswerRepository.accuracyTrendByCategory(user.getId(), capped);
        } catch (Exception ex) {
            System.err.println("[ExtrasV2Service.accuracyTrends] query failed: " + ex.getMessage());
            return List.of();
        }
        Map<Long, TrendSeriesDto> seriesByCat = new LinkedHashMap<>();
        for (Object[] r : rows) {
            Long catId = ((Number) r[0]).longValue();
            String catName = (String) r[1];
            String weekStart = (String) r[2];
            long total = ((Number) r[3]).longValue();
            long correct = ((Number) r[4]).longValue();
            double acc = total > 0 ? (double) correct / total : 0.0;

            TrendSeriesDto existing = seriesByCat.get(catId);
            if (existing == null) {
                List<TrendPointDto> pts = new ArrayList<>();
                pts.add(new TrendPointDto(weekStart, total, correct, acc));
                seriesByCat.put(catId, new TrendSeriesDto(catId, catName, pts));
            } else {
                existing.points().add(new TrendPointDto(weekStart, total, correct, acc));
            }
        }
        return new ArrayList<>(seriesByCat.values());
    }

}