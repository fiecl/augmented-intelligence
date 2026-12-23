package com.fiecl.exampractice.service;

import com.fiecl.exampractice.domain.User;
import com.fiecl.exampractice.dto.DailyGoalDto;
import com.fiecl.exampractice.repository.ExamAnswerRepository;
import com.fiecl.exampractice.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.*;

@Service
@RequiredArgsConstructor
public class DailyGoalService {
    private final UserRepository userRepository;
    private final ExamAnswerRepository examAnswerRepository;

    @Transactional(readOnly = true)
    public DailyGoalDto summary(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        // Start of today in UTC — simple and consistent
        Instant startOfDay = LocalDate.now(ZoneOffset.UTC).atStartOfDay().toInstant(ZoneOffset.UTC);
        long answered = examAnswerRepository.countForUserSince(user.getId(), startOfDay);
        int goal = user.getDailyGoal();
        double pct = goal == 0 ? 1.0 : Math.min(1.0, (double) answered / goal);
        return new DailyGoalDto(goal, answered, pct);
    }

    @Transactional
    public void setGoal(String username, int newGoal) {
        if (newGoal < 1 || newGoal > 500)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Daily goal must be between 1 and 500");
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        user.setDailyGoal(newGoal);
    }
}
