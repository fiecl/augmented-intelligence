package com.fiecl.exampractice.service;

import com.fiecl.exampractice.dto.BankHealthDto;
import com.fiecl.exampractice.repository.CategoryRepository;
import com.fiecl.exampractice.repository.QuestionRepository;
import com.fiecl.exampractice.repository.UserRepository;
import com.fiecl.exampractice.repository.ExamAnswerRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

@Service
@RequiredArgsConstructor
public class BankHealthService {
    private final CategoryRepository categoryRepository;
    private final QuestionRepository questionRepository;
    private final UserRepository userRepository;
    private final ExamAnswerRepository examAnswerRepository;

    @Transactional(readOnly = true)
    public BankHealthDto build(String username) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        List<Object[]> breakdown = questionRepository.healthBreakdownForUser(user.getId());
        long total = 0, withImg = 0, easy = 0, medium = 0, hard = 0, unset = 0;
        for (Object[] row : breakdown) {
            String diff = (String) row[0];
            boolean hasImg = ((Number) row[1]).intValue() == 1;
            long cnt = ((Number) row[2]).longValue();
            total += cnt;
            if (hasImg) withImg += cnt;
            if ("EASY".equals(diff)) easy += cnt;
            else if ("MEDIUM".equals(diff)) medium += cnt;
            else if ("HARD".equals(diff)) hard += cnt;
            else unset += cnt;
        }
        long neverAnswered = questionRepository.countNeverAnsweredByUser(user.getId());
        List<Object[]> noHard = questionRepository.categoriesWithoutHardForUser(user.getId());
        List<Object[]> empty = questionRepository.emptyCategoriesForUser(user.getId());
        var totalCategories = categoryRepository.countByOwner_Id(user.getId());
        return new BankHealthDto(
                totalCategories,
                total,
                neverAnswered,
                withImg,
                total - withImg,
                easy, medium, hard, unset,
                noHard.stream().map(r -> new BankHealthDto.CategoryGapDto(
                        ((Number) r[0]).longValue(), (String) r[1], ((Number) r[2]).longValue())).toList(),
                empty.stream().map(r -> new BankHealthDto.CategoryGapDto(
                        ((Number) r[0]).longValue(), (String) r[1], 0L)).toList()
        );
    }
}
