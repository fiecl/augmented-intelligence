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
                 + "WHERE es.user_id = :userId AND q.category_id = :categoryId "
                 + "GROUP BY ea.question_id",
            nativeQuery = true)
    List<Object[]> aggregateAnalyticsByCategory(@Param("userId") Long userId,
                                                @Param("categoryId") Long categoryId);
}
