package com.fiecl.exampractice.service;

import com.fiecl.exampractice.domain.ExamMode;
import com.fiecl.exampractice.dto.QuickFireQuestionStatDto;
import com.fiecl.exampractice.dto.QuickFireSessionDto;
import com.fiecl.exampractice.repository.ExamAnswerRepository;
import com.fiecl.exampractice.repository.ExamSessionRepository;
import com.fiecl.exampractice.repository.QuestionRepository;
import com.fiecl.exampractice.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@Service
@RequiredArgsConstructor
public class QuickFireStatsService {
    private final UserRepository userRepository;
    private final ExamSessionRepository sessionRepository;
    private final ExamAnswerRepository examAnswerRepository;
    private final QuestionRepository questionRepository;

    @Transactional(readOnly = true)
    public List<QuickFireSessionDto> sessionsInCategory(String username, Long categoryId) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        return sessionRepository
                .findByUserIdAndModeAndCategoryIdOrderByStartedAtDesc(user.getId(), ExamMode.QUICKFIRE, categoryId)
                .stream().limit(25)
                .map(s -> {
                    int total = s.getTotalQuestions();
                    int correct = s.getCorrectCount();
                    double acc = total == 0 ? 0 : (double) correct / total;
                    return new QuickFireSessionDto(
                            s.getId(), s.getStartedAt(), s.getCompletedAt(),
                            total, correct, acc);
                })
                .toList();
    }

    @Transactional(readOnly = true)
    public List<QuickFireQuestionStatDto> questionStats(String username, Long categoryId) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        List<Object[]> rows = examAnswerRepository.statsByModeAndCategory(
                user.getId(), "QUICKFIRE", categoryId);
        Map<Long, int[]> byQ = new HashMap<>();
        for (Object[] r : rows) {
            long qid = ((Number) r[0]).longValue();
            int total = ((Number) r[1]).intValue();
            int wrong = ((Number) r[2]).intValue();
            byQ.put(qid, new int[]{total, wrong});
        }
        List<QuickFireQuestionStatDto> out = new ArrayList<>();
        for (var q : questionRepository.findByCategoryIdOrderByIdAsc(categoryId)) {
            if (!q.getQuestionType().name().equals("IDENTIFICATION")) continue;
            int[] stats = byQ.getOrDefault(q.getId(), new int[]{0, 0});
            double rate = stats[0] == 0 ? 0.0 : (double) stats[1] / stats[0];
            out.add(new QuickFireQuestionStatDto(
                    q.getId(), q.getQuestionText(), q.getCorrectAnswerText(),
                    stats[0], stats[1], rate));
        }
        // Sort: never-attempted last; among attempted, highest wrong-rate first
        out.sort((a, b) -> {
            if (a.totalAttempts() == 0 && b.totalAttempts() != 0) return 1;
            if (b.totalAttempts() == 0 && a.totalAttempts() != 0) return -1;
            return Double.compare(b.wrongRate(), a.wrongRate());
        });
        return out;
    }
}
