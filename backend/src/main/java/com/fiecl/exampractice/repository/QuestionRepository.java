package com.fiecl.exampractice.repository;

import com.fiecl.exampractice.domain.Question;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;

public interface QuestionRepository extends JpaRepository<Question, Long> {

    List<Question> findByCategoryId(Long categoryId);

    long countByCategoryId(Long categoryId);

    long countByCategoryIdAndFavoriteTrue(Long categoryId);

    long countByFavoriteTrue();

    /**
     * Fetch a randomized subset of questions for a category.
     * Postgres-specific RANDOM().
     */
    @Query(value = "SELECT * FROM questions WHERE category_id = :categoryId ORDER BY RANDOM() LIMIT :limit",
            nativeQuery = true)
    List<Question> findRandomByCategory(Long categoryId, int limit);

    /**
     * Favorites-only random draw within one category.
     */
    @Query(value = "SELECT * FROM questions WHERE category_id = :categoryId AND favorite = true "
                 + "ORDER BY RANDOM() LIMIT :limit",
            nativeQuery = true)
    List<Question> findRandomFavoriteByCategory(Long categoryId, int limit);

    /**
     * Favorites-only random draw across every category this user can see.
     */
    @Query(value = "SELECT * FROM questions WHERE favorite = true ORDER BY RANDOM() LIMIT :limit",
            nativeQuery = true)
    List<Question> findRandomFavoriteAcross(int limit);
}
