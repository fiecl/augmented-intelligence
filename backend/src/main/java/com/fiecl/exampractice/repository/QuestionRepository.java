package com.fiecl.exampractice.repository;

import com.fiecl.exampractice.domain.Question;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface QuestionRepository extends JpaRepository<Question, Long> {

    List<Question> findByCategoryId(Long categoryId);

    long countByCategoryId(Long categoryId);

    /**
     * Fetch a randomized subset of questions for a category.
     * Postgres-specific RANDOM().
     */
    @Query(value = "SELECT * FROM questions WHERE category_id = :categoryId ORDER BY RANDOM() LIMIT :limit",
            nativeQuery = true)
    List<Question> findRandomByCategory(Long categoryId, int limit);
}
