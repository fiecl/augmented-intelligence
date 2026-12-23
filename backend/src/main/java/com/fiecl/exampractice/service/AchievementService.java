package com.fiecl.exampractice.service;

import com.fiecl.exampractice.domain.*;
import com.fiecl.exampractice.dto.AchievementDto;
import com.fiecl.exampractice.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * Lightweight badge system. Each badge has a code, title, description, and icon.
 * Evaluation is best-effort — called opportunistically after major events.
 */
@Service
@RequiredArgsConstructor
public class AchievementService {

    private final AchievementRepository achievementRepository;
    private final ExamAnswerRepository examAnswerRepository;
    private final ExamSessionRepository sessionRepository;
    private final UserRepository userRepository;

    /** Catalog of all known badges. Code → (title, description, icon). */
    private static final Map<String, String[]> CATALOG = Map.ofEntries(
            Map.entry("FIRST_ANSWER",       new String[]{"🎯 First answer",         "Answered your very first question.",                "🎯"}),
            Map.entry("CENTURION",          new String[]{"💯 Centurion",             "100 total correct answers.",                         "💯"}),
            Map.entry("MILLENARY",          new String[]{"🏅 Millenary",             "1000 total correct answers.",                        "🏅"}),
            Map.entry("STREAK_7",           new String[]{"🔥 Week streak",           "Studied 7 days in a row.",                           "🔥"}),
            Map.entry("STREAK_30",          new String[]{"🌟 Month streak",          "Studied 30 days in a row.",                          "🌟"}),
            Map.entry("PERFECT_SESSION",    new String[]{"⭐ Perfect round",         "100% on a session with ≥5 questions.",              "⭐"}),
            Map.entry("HARD_SLAYER",        new String[]{"🗡 Hard slayer",           "50 HARD-difficulty answers correct.",               "🗡"}),
            Map.entry("EXPLORER",           new String[]{"🗺 Explorer",             "Practiced in 10+ categories.",                       "🗺"}),
            Map.entry("QUICKFIRE_CHAMP",    new String[]{"⚡ QuickFire champ",       "100% on a QuickFire round.",                         "⚡"}),
            Map.entry("DRILL_30",           new String[]{"⚡ Drill master",          "30+ correct in a 60-second drill.",                 "⚡"}),
            Map.entry("NIGHT_OWL",          new String[]{"🦉 Night owl",             "Studied past midnight.",                             "🦉"}),
            Map.entry("EARLY_BIRD",         new String[]{"🐦 Early bird",            "Studied before 6 AM.",                               "🐦"})
    );

    @Transactional(readOnly = true)
    public List<AchievementDto> list(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        return achievementRepository.findByUser_IdOrderByEarnedAtDesc(user.getId()).stream()
                .map(this::toDto).toList();
    }

    /** Catalog including what the user has + hasn't yet earned. */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> catalog(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        Set<String> owned = new HashSet<>();
        Map<String, Instant> earnedAtMap = new HashMap<>();
        for (Achievement a : achievementRepository.findByUser_IdOrderByEarnedAtDesc(user.getId())) {
            owned.add(a.getCode());
            earnedAtMap.put(a.getCode(), a.getEarnedAt());
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map.Entry<String, String[]> e : CATALOG.entrySet()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("code", e.getKey());
            m.put("title", e.getValue()[0]);
            m.put("description", e.getValue()[1]);
            m.put("icon", e.getValue()[2]);
            m.put("earned", owned.contains(e.getKey()));
            m.put("earnedAt", earnedAtMap.get(e.getKey()));
            out.add(m);
        }
        return out;
    }

    /** Idempotent award — returns the new badge if it wasn't already earned. */
    @Transactional
    public Optional<AchievementDto> award(User user, String code) {
        if (!CATALOG.containsKey(code)) return Optional.empty();
        if (achievementRepository.existsByUser_IdAndCode(user.getId(), code)) return Optional.empty();
        Achievement a = Achievement.builder().user(user).code(code).build();
        achievementRepository.save(a);
        return Optional.of(toDto(a));
    }

    /** Evaluate after an answer — opportunistic checks. Returns newly-earned badge codes. */
    @Transactional
    public List<String> checkAfterAnswer(User user) {
        List<String> newlyEarned = new ArrayList<>();
        long totalCorrect = examAnswerRepository.countTotalCorrectByUser(user.getId());
        if (totalCorrect >= 1)    award(user, "FIRST_ANSWER").ifPresent(d -> newlyEarned.add(d.code()));
        if (totalCorrect >= 100)  award(user, "CENTURION").ifPresent(d -> newlyEarned.add(d.code()));
        if (totalCorrect >= 1000) award(user, "MILLENARY").ifPresent(d -> newlyEarned.add(d.code()));

        long hardCorrect = examAnswerRepository.countHardCorrectByUser(user.getId());
        if (hardCorrect >= 50) award(user, "HARD_SLAYER").ifPresent(d -> newlyEarned.add(d.code()));

        long categoriesPracticed = examAnswerRepository.countDistinctCategoriesByUser(user.getId());
        if (categoriesPracticed >= 10) award(user, "EXPLORER").ifPresent(d -> newlyEarned.add(d.code()));

        // Time-of-day based
        int h = java.time.LocalDateTime.now().getHour();
        if (h >= 0 && h < 5)  award(user, "NIGHT_OWL").ifPresent(d -> newlyEarned.add(d.code()));
        if (h >= 4 && h < 6)  award(user, "EARLY_BIRD").ifPresent(d -> newlyEarned.add(d.code()));

        return newlyEarned;
    }

    /** Evaluate after a session completes. */
    @Transactional
    public List<String> checkAfterSession(User user, ExamSession session) {
        List<String> out = new ArrayList<>();
        int total = session.getTotalQuestions();
        int correct = session.getCorrectCount();
        if (total >= 5 && total == correct) {
            award(user, "PERFECT_SESSION").ifPresent(d -> out.add(d.code()));
        }
        if (session.getMode() == ExamMode.QUICKFIRE && total >= 5 && total == correct) {
            award(user, "QUICKFIRE_CHAMP").ifPresent(d -> out.add(d.code()));
        }
        return out;
    }

    private AchievementDto toDto(Achievement a) {
        String[] meta = CATALOG.getOrDefault(a.getCode(), new String[]{a.getCode(), "", "🏆"});
        return new AchievementDto(a.getCode(), meta[0], meta[1], meta[2], a.getEarnedAt());
    }
}
