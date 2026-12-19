package com.fiecl.exampractice.service;

import com.fiecl.exampractice.domain.User;
import com.fiecl.exampractice.domain.UserActivityDay;
import com.fiecl.exampractice.repository.UserActivityDayRepository;
import com.fiecl.exampractice.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

/**
 * Tracks when users studied (any exam, any mode) and computes their
 * current + best streaks.
 */
@Service
@RequiredArgsConstructor
public class StreakService {

    private final UserActivityDayRepository activityRepo;
    private final UserRepository userRepository;

    /** Add N minutes to today's study bucket for the given user. Upserts. */
    @Transactional
    public void recordMinutes(User user, int minutes) {
        if (minutes <= 0) return;
        LocalDate today = LocalDate.now();
        UserActivityDay.PK pk = new UserActivityDay.PK(user.getId(), today);
        UserActivityDay day = activityRepo.findById(pk).orElseGet(() -> UserActivityDay.builder()
                .userId(user.getId()).activityDate(today).minutesStudied(0).build());
        day.setMinutesStudied(day.getMinutesStudied() + minutes);
        activityRepo.save(day);
    }

    public record StudyTime(int today, int thisWeek, int allTime) {}

    @Transactional(readOnly = true)
    public StudyTime studyTime(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));
        List<UserActivityDay> all = activityRepo.findAll().stream()
                .filter(d -> d.getUserId().equals(user.getId()))
                .toList();
        LocalDate today = LocalDate.now();
        LocalDate weekStart = today.minusDays(6);
        int sumToday = 0, sumWeek = 0, sumAll = 0;
        for (UserActivityDay d : all) {
            sumAll += d.getMinutesStudied();
            if (!d.getActivityDate().isBefore(weekStart)) sumWeek += d.getMinutesStudied();
            if (d.getActivityDate().equals(today)) sumToday += d.getMinutesStudied();
        }
        return new StudyTime(sumToday, sumWeek, sumAll);
    }

    /** Record today as an activity day for the given user. Idempotent for a given day. */
    @Transactional
    public void recordActivity(User user) {
        LocalDate today = LocalDate.now();
        UserActivityDay.PK pk = new UserActivityDay.PK(user.getId(), today);
        if (activityRepo.existsById(pk)) return;
        activityRepo.save(UserActivityDay.builder()
                .userId(user.getId())
                .activityDate(today)
                .build());
    }

    public record StreakSummary(
            int currentStreak,
            int longestStreak,
            int totalDays,
            boolean studiedToday
    ) {}

    @Transactional(readOnly = true)
    public StreakSummary summary(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));

        List<LocalDate> datesDesc = activityRepo.findDatesByUserDesc(user.getId());
        if (datesDesc.isEmpty()) return new StreakSummary(0, 0, 0, false);

        LocalDate today = LocalDate.now();
        LocalDate yesterday = today.minusDays(1);

        // Current streak: walk back from today (or yesterday if today empty) while contiguous
        int current = 0;
        LocalDate expect = datesDesc.get(0).equals(today) ? today : yesterday;
        for (LocalDate d : datesDesc) {
            if (d.equals(expect)) {
                current++;
                expect = expect.minusDays(1);
            } else if (d.isAfter(expect)) {
                // Future dates shouldn't exist but just skip
                continue;
            } else {
                // Gap — streak broken
                break;
            }
        }
        // Edge case: if the most recent activity was BEFORE yesterday, streak is 0
        if (!datesDesc.get(0).equals(today) && !datesDesc.get(0).equals(yesterday)) {
            current = 0;
        }

        // Longest streak: iterate ascending, count maximal contiguous runs
        Set<LocalDate> set = new TreeSet<>(datesDesc);
        int longest = 0;
        int run = 0;
        LocalDate prev = null;
        for (LocalDate d : set) {
            if (prev == null || d.equals(prev.plusDays(1))) {
                run++;
            } else {
                run = 1;
            }
            if (run > longest) longest = run;
            prev = d;
        }

        boolean studiedToday = datesDesc.get(0).equals(today);
        return new StreakSummary(current, longest, set.size(), studiedToday);
    }

    public java.util.List<HeatmapCell> heatmap(String username, int days) {
        var user = userRepository.findByUsername(username)
                .orElseThrow();
        java.time.LocalDate since = java.time.LocalDate.now().minusDays(days);
        var rows = activityRepo.findForHeatmap(user.getId(), since);
        java.util.List<HeatmapCell> out = new java.util.ArrayList<>(rows.size());
        for (var r : rows) out.add(new HeatmapCell(r.getActivityDate(), r.getMinutesStudied()));
        return out;
    }

    public record HeatmapCell(java.time.LocalDate date, int minutes) {}
}