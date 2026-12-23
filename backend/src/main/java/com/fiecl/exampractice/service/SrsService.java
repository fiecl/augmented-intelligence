package com.fiecl.exampractice.service;

import com.fiecl.exampractice.domain.Question;
import com.fiecl.exampractice.domain.QuestionSrs;
import com.fiecl.exampractice.domain.User;
import com.fiecl.exampractice.repository.QuestionSrsRepository;
import com.fiecl.exampractice.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

/**
 * SM-2 spaced-repetition algorithm.
 *
 * Given an outcome quality 0..5 for each review:
 *   0-2  = failed recall  → reset repetitions, interval back to 1 day
 *   3-5  = successful     → bump repetitions, grow the interval:
 *     rep 1 → 1 day
 *     rep 2 → 6 days
 *     rep ≥ 3 → prev_interval * ease_factor
 *
 *   ease_factor adjusts after every review by:
 *     EF := max(1.3, EF + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
 *
 * We derive a quality from the exam answer:
 *   fully correct → 5
 *   partial       → 3
 *   fully wrong   → 1
 */
@Service
@RequiredArgsConstructor
public class SrsService {

    private final QuestionSrsRepository srsRepository;
    private final UserRepository userRepository;

    private static final BigDecimal MIN_EASE = new BigDecimal("1.30");

    /** Convert an exam-answer outcome into an SM-2 quality rating 0..5. */
    public int qualityFromOutcome(boolean fullyCorrect, boolean anyPointsEarned) {
        if (fullyCorrect) return 5;
        if (anyPointsEarned) return 3;  // partial credit
        return 1;                        // nothing right
    }

    /**
     * Apply an SM-2 review for (user, question) with the given quality (0..5).
     * Creates the SRS row if it doesn't exist, mutates it in place and returns it.
     */
    @Transactional
    public QuestionSrs applyReview(User user, Question question, int qualityRaw) {
        int quality = Math.max(0, Math.min(5, qualityRaw));
        Instant now = Instant.now();
        QuestionSrs s = srsRepository.findByUser_IdAndQuestion_Id(user.getId(), question.getId())
                .orElseGet(() -> QuestionSrs.builder()
                        .user(user)
                        .question(question)
                        .repetitions(0)
                        .intervalDays(1)
                        .easeFactor(new BigDecimal("2.50"))
                        .nextReviewAt(now)
                        .build());

        // Adjust ease factor
        double q = quality;
        BigDecimal ef = s.getEaseFactor();
        double newEf = ef.doubleValue() + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
        BigDecimal efAdjusted = BigDecimal.valueOf(newEf).setScale(2, RoundingMode.HALF_UP);
        if (efAdjusted.compareTo(MIN_EASE) < 0) efAdjusted = MIN_EASE;
        s.setEaseFactor(efAdjusted);

        // Update repetitions + interval
        if (quality < 3) {
            // Lapse — restart the sequence
            s.setRepetitions(0);
            s.setIntervalDays(1);
        } else {
            int reps = s.getRepetitions() + 1;
            int interval;
            if (reps == 1) interval = 1;
            else if (reps == 2) interval = 6;
            else interval = Math.max(1, (int) Math.round(s.getIntervalDays() * efAdjusted.doubleValue()));
            s.setRepetitions(reps);
            s.setIntervalDays(interval);
        }

        s.setLastReviewedAt(now);
        s.setNextReviewAt(now.plus(s.getIntervalDays(), ChronoUnit.DAYS));
        return srsRepository.save(s);
    }

    @Transactional(readOnly = true)
    public List<Long> dueInCategory(String username, Long categoryId) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        return srsRepository.findDueInCategory(user.getId(), categoryId, Instant.now());
    }

    @Transactional(readOnly = true)
    public List<Long> dueForUser(String username) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        return srsRepository.findDueForUser(user.getId(), Instant.now());
    }

    @Transactional(readOnly = true)
    public long countDueInCategory(String username, Long categoryId) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        return srsRepository.countDueInCategory(user.getId(), categoryId, Instant.now());
    }

    @Transactional(readOnly = true)
    public Map<Long, Long> dueCountsByCategory(String username) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        Map<Long, Long> out = new java.util.HashMap<>();
        for (Object[] row : srsRepository.countDueByCategory(user.getId(), Instant.now())) {
            out.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
        }
        return out;
    }
}
