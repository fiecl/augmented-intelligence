package com.fiecl.exampractice.repository;

import com.fiecl.exampractice.domain.QuestionSrs;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface QuestionSrsRepository extends JpaRepository<QuestionSrs, Long> {

    Optional<QuestionSrs> findByUser_IdAndQuestion_Id(Long userId, Long questionId);

    /** Due question IDs for a user within a single category, sorted by most overdue first. */
    @Query("SELECT s.question.id FROM QuestionSrs s "
         + "WHERE s.user.id = :userId "
         + "  AND s.question.category.id = :categoryId "
         + "  AND s.nextReviewAt <= :now "
         + "ORDER BY s.nextReviewAt ASC")
    List<Long> findDueInCategory(@Param("userId") Long userId,
                                 @Param("categoryId") Long categoryId,
                                 @Param("now") Instant now);

    /** Due question IDs for the user across ALL categories that have srs_enabled = true. */
    @Query("SELECT s.question.id FROM QuestionSrs s "
         + "WHERE s.user.id = :userId "
         + "  AND s.question.category.srsEnabled = true "
         + "  AND s.nextReviewAt <= :now "
         + "ORDER BY s.nextReviewAt ASC")
    List<Long> findDueForUser(@Param("userId") Long userId,
                               @Param("now") Instant now);

    /** How many due in a category right now. */
    @Query("SELECT COUNT(s) FROM QuestionSrs s "
         + "WHERE s.user.id = :userId "
         + "  AND s.question.category.id = :categoryId "
         + "  AND s.nextReviewAt <= :now")
    long countDueInCategory(@Param("userId") Long userId,
                            @Param("categoryId") Long categoryId,
                            @Param("now") Instant now);

    /** Category-by-category due counts for a user. Returns (categoryId, count). */
    @Query("SELECT s.question.category.id, COUNT(s) FROM QuestionSrs s "
         + "WHERE s.user.id = :userId "
         + "  AND s.question.category.srsEnabled = true "
         + "  AND s.nextReviewAt <= :now "
         + "GROUP BY s.question.category.id")
    List<Object[]> countDueByCategory(@Param("userId") Long userId,
                                      @Param("now") Instant now);
}
