package com.fiecl.exampractice.service;

import com.fiecl.exampractice.repository.ExamAnswerRepository;
import com.fiecl.exampractice.repository.UserRepository;
import com.fiecl.exampractice.repository.QuestionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;

/**
 * Picks a diverse daily playlist for the user, mixing:
 *   - 3 longest-not-seen questions
 *   - 3 lowest-accuracy questions
 *   - 2 never-answered questions  
 *   - 2 recently-created questions
 * Dedupe + cap to `limit` total.
 */
@Service
@RequiredArgsConstructor
public class DailyReviewService {
    private final UserRepository userRepository;
    private final ExamAnswerRepository examAnswerRepository;
    private final QuestionRepository questionRepository;

    @Transactional(readOnly = true)
    public List<Long> pickDaily(String username, int limit) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        LinkedHashSet<Long> picks = new LinkedHashSet<>();
        for (Long id : examAnswerRepository.longestNotSeen(user.getId(), 5)) picks.add(id);
        for (Long id : examAnswerRepository.lowestAccuracy(user.getId(), 5)) picks.add(id);
        for (Long id : questionRepository.neverAnsweredByUser(user.getId(), 4)) picks.add(id);
        for (Long id : questionRepository.recentlyCreated(4)) picks.add(id);
        return picks.stream().limit(Math.max(1, Math.min(50, limit))).toList();
    }
}
