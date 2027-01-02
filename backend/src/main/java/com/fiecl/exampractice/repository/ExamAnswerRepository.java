package com.fiecl.exampractice.repository;

import com.fiecl.exampractice.domain.ExamAnswer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ExamAnswerRepository extends JpaRepository<ExamAnswer, Long> {

    /**
     * Per-question aggregate stats across all of a user's sessions in a category.
     * Returns [question_id, total_answered, total_wrong, total_fully_correct].
     * "Wrong" here means points_earned < points_possible (full and partial misses).
     */
    @Query(value = "SELECT ea.question_id, "
                 + "       COUNT(*) AS total_answered, "
                 + "       SUM(CASE WHEN ea.points_earned < ea.points_possible THEN 1 ELSE 0 END) AS total_wrong, "
                 + "       SUM(CASE WHEN ea.is_correct THEN 1 ELSE 0 END) AS total_correct "
                 + "FROM exam_answers ea "
                 + "JOIN exam_sessions es ON es.id = ea.session_id "
                 + "JOIN questions q ON q.id = ea.question_id "
                 + "WHERE es.user_id = :userId AND q.category_id = :categoryId "
                 + "GROUP BY ea.question_id",
            nativeQuery = true)
    List<Object[]> aggregateStatsByCategory(@Param("userId") Long userId,
                                            @Param("categoryId") Long categoryId);

    /**
     * Account-wide per-category aggregate: [category_id, total_answered, total_wrong].
     * "Wrong" matches the same rule — points earned < possible (full and partial misses).
     */
    @Query(value = "SELECT q.category_id, "
                 + "       COUNT(*) AS total_answered, "
                 + "       SUM(CASE WHEN ea.points_earned < ea.points_possible THEN 1 ELSE 0 END) AS total_wrong "
                 + "FROM exam_answers ea "
                 + "JOIN exam_sessions es ON es.id = ea.session_id "
                 + "JOIN questions q ON q.id = ea.question_id "
                 + "WHERE es.user_id = :userId "
                 + "GROUP BY q.category_id",
            nativeQuery = true)
    List<Object[]> aggregateByCategory(@Param("userId") Long userId);

    /** Top wrong-rate questions in a single category (min 1 attempt). */
    @Query(value = "SELECT ea.question_id "
                 + "FROM exam_answers ea "
                 + "JOIN exam_sessions es ON es.id = ea.session_id "
                 + "JOIN questions q ON q.id = ea.question_id "
                 + "WHERE es.user_id = :userId AND q.category_id = :categoryId "
                 + "GROUP BY ea.question_id "
                 + "HAVING COUNT(*) >= 1 "
                 + "ORDER BY (SUM(CASE WHEN ea.points_earned < ea.points_possible THEN 1.0 ELSE 0.0 END) / COUNT(*)) DESC, "
                 + "         COUNT(*) DESC "
                 + "LIMIT :limit",
            nativeQuery = true)
    List<Long> mostWrongedInCategory(@Param("userId") Long userId,
                                      @Param("categoryId") Long categoryId,
                                      @Param("limit") int limit);

    /** Top wrong-rate questions across every category for the user (min 1 attempt). */
    @Query(value = "SELECT ea.question_id "
                 + "FROM exam_answers ea "
                 + "JOIN exam_sessions es ON es.id = ea.session_id "
                 + "WHERE es.user_id = :userId "
                 + "GROUP BY ea.question_id "
                 + "HAVING COUNT(*) >= 1 "
                 + "ORDER BY (SUM(CASE WHEN ea.points_earned < ea.points_possible THEN 1.0 ELSE 0.0 END) / COUNT(*)) DESC, "
                 + "         COUNT(*) DESC "
                 + "LIMIT :limit",
            nativeQuery = true)
    List<Long> mostWrongedAll(@Param("userId") Long userId,
                               @Param("limit") int limit);

    @Query("SELECT COUNT(ea) FROM ExamAnswer ea WHERE ea.session.user.id = :userId AND ea.answeredAt >= :since")
    long countForUserSince(@Param("userId") Long userId, @Param("since") java.time.Instant since);

    @Query("SELECT COUNT(ea) FROM ExamAnswer ea WHERE ea.session.user.id = :userId AND ea.correct = true")
    long countTotalCorrectByUser(@Param("userId") Long userId);

    @Query("SELECT COUNT(ea) FROM ExamAnswer ea WHERE ea.session.user.id = :userId AND ea.correct = true AND ea.question.difficulty = 'HARD'")
    long countHardCorrectByUser(@Param("userId") Long userId);

    @Query("SELECT COUNT(DISTINCT ea.question.category.id) FROM ExamAnswer ea WHERE ea.session.user.id = :userId")
    long countDistinctCategoriesByUser(@Param("userId") Long userId);

    @Query(value = "SELECT q.category_id, c.name, " +
                   "       COUNT(*) AS total, " +
                   "       SUM(CASE WHEN ea.is_correct THEN 1 ELSE 0 END) AS correct " +
                   "FROM exam_answers ea JOIN exam_sessions es ON es.id = ea.session_id " +
                   "JOIN questions q ON q.id = ea.question_id JOIN categories c ON c.id = q.category_id " +
                   "WHERE es.user_id = :userId AND ea.answered_at >= :since " +
                   "GROUP BY q.category_id, c.name",
           nativeQuery = true)
    List<Object[]> masteryByCategory(@Param("userId") Long userId,
                                      @Param("since") java.time.Instant since);

    @Query(value = "SELECT ea.question_id, COUNT(*) AS total, " +
                   "       SUM(CASE WHEN ea.points_earned < ea.points_possible THEN 1 ELSE 0 END) AS wrong " +
                   "FROM exam_answers ea JOIN exam_sessions es ON es.id = ea.session_id " +
                   "JOIN questions q ON q.id = ea.question_id " +
                   "WHERE es.user_id = :userId AND es.mode = :mode AND q.category_id = :categoryId " +
                   "GROUP BY ea.question_id",
           nativeQuery = true)
    List<Object[]> statsByModeAndCategory(@Param("userId") Long userId,
                                          @Param("mode") String mode,
                                          @Param("categoryId") Long categoryId);

    @Query(value = "SELECT ea.question_id FROM exam_answers ea JOIN exam_sessions es ON es.id = ea.session_id " +
                   "WHERE es.user_id = :userId GROUP BY ea.question_id ORDER BY MAX(ea.answered_at) ASC LIMIT :limit",
           nativeQuery = true)
    List<Long> longestNotSeen(@Param("userId") Long userId, @Param("limit") int limit);

    @Query(value = "SELECT ea.question_id FROM exam_answers ea JOIN exam_sessions es ON es.id = ea.session_id " +
                   "WHERE es.user_id = :userId GROUP BY ea.question_id HAVING COUNT(*) >= 2 " +
                   "ORDER BY (SUM(CASE WHEN ea.is_correct THEN 1.0 ELSE 0.0 END) / COUNT(*)) ASC LIMIT :limit",
           nativeQuery = true)
    List<Long> lowestAccuracy(@Param("userId") Long userId, @Param("limit") int limit);

    /**
     * Richer per-question analytics: [question_id, total_answered, total_wrong,
     * total_fully_correct, max(answered_at) as last_answered_at] for a user+category.
     */
    @Query(value = "SELECT ea.question_id, "
                 + "       COUNT(*) AS total_answered, "
                 + "       SUM(CASE WHEN ea.points_earned < ea.points_possible THEN 1 ELSE 0 END) AS total_wrong, "
                 + "       SUM(CASE WHEN ea.is_correct THEN 1 ELSE 0 END) AS total_correct, "
                 + "       MAX(ea.answered_at) AS last_answered_at "
                 + "FROM exam_answers ea "
                 + "JOIN exam_sessions es ON es.id = ea.session_id "
                 + "JOIN questions q ON q.id = ea.question_id "
                 + "JOIN categories c ON c.id = q.category_id "
                 + "WHERE es.user_id = :userId AND c.user_id = :userId "
                 + "GROUP BY ea.question_id",
            nativeQuery = true)
    java.util.List<Object[]> aggregateAnalyticsForUser(@org.springframework.data.repository.query.Param("userId") Long userId);

    @Query(value = "SELECT ea.question_id, "
                 + "       COUNT(*) AS total_answered, "
                 + "       SUM(CASE WHEN ea.points_earned < ea.points_possible THEN 1 ELSE 0 END) AS total_wrong, "
                 + "       SUM(CASE WHEN ea.is_correct THEN 1 ELSE 0 END) AS total_correct, "
                 + "       MAX(ea.answered_at) AS last_answered_at "
                 + "FROM exam_answers ea "
                 + "JOIN exam_sessions es ON es.id = ea.session_id "
                 + "JOIN questions q ON q.id = ea.question_id "
                 + "WHERE es.user_id = :userId AND q.category_id = :categoryId "
                 + "GROUP BY ea.question_id",
            nativeQuery = true)
    List<Object[]> aggregateAnalyticsByCategory(@Param("userId") Long userId,
                                                @Param("categoryId") Long categoryId);

    @Query(value = "SELECT ea.question_id, COUNT(*) AS total, " +
            "       SUM(CASE WHEN ea.is_correct THEN 1 ELSE 0 END) AS correct " +
            "FROM exam_answers ea JOIN exam_sessions es ON es.id = ea.session_id " +
            "WHERE es.user_id = :userId " +
            "GROUP BY ea.question_id " +
            "HAVING COUNT(*) >= :minAttempts " +
            "   AND (CAST(SUM(CASE WHEN ea.is_correct THEN 1 ELSE 0 END) AS DECIMAL) / COUNT(*)) < :accuracyThreshold " +
            "ORDER BY (CAST(SUM(CASE WHEN ea.is_correct THEN 1 ELSE 0 END) AS DECIMAL) / COUNT(*)) ASC",
            nativeQuery = true)
    List<Object[]> leechCandidates(@Param("userId") Long userId,
                                   @Param("minAttempts") int minAttempts,
                                   @Param("accuracyThreshold") double accuracyThreshold);

    @Query(value = "SELECT ea.is_correct FROM exam_answers ea " +
            "JOIN exam_sessions es ON es.id = ea.session_id " +
            "WHERE es.user_id = :userId AND ea.question_id = :questionId " +
            "ORDER BY ea.answered_at DESC LIMIT :limit",
            nativeQuery = true)
    List<Boolean> recentAnswersForQuestion(@Param("userId") Long userId,
                                           @Param("questionId") Long questionId,
                                           @Param("limit") int limit);

    @Query(value = "SELECT TO_CHAR(DATE_TRUNC('day', ea.answered_at), 'YYYY-MM-DD') AS d, " +
            "       COUNT(*) AS c " +
            "FROM exam_answers ea JOIN exam_sessions es ON es.id = ea.session_id " +
            "WHERE es.user_id = :userId " +
            "  AND ea.answered_at >= NOW() - make_interval(days => :days) " +
            "GROUP BY DATE_TRUNC('day', ea.answered_at) " +
            "ORDER BY DATE_TRUNC('day', ea.answered_at) ASC",
            nativeQuery = true)
    List<Object[]> heatmap(@Param("userId") Long userId, @Param("days") int days);

    @Query(value = "SELECT q.category_id, c.name, " +
            "       TO_CHAR(DATE_TRUNC('week', ea.answered_at), 'YYYY-MM-DD') AS week_start, " +
            "       COUNT(*) AS total, " +
            "       SUM(CASE WHEN ea.is_correct THEN 1 ELSE 0 END) AS correct " +
            "FROM exam_answers ea " +
            "JOIN exam_sessions es ON es.id = ea.session_id " +
            "JOIN questions q ON q.id = ea.question_id " +
            "JOIN categories c ON c.id = q.category_id " +
            "WHERE es.user_id = :userId " +
            "  AND ea.answered_at >= NOW() - make_interval(days => :days) " +
            "GROUP BY q.category_id, c.name, DATE_TRUNC('week', ea.answered_at) " +
            "ORDER BY q.category_id, DATE_TRUNC('week', ea.answered_at)",
            nativeQuery = true)
    List<Object[]> accuracyTrendByCategory(@Param("userId") Long userId, @Param("days") int days);

}