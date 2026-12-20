package com.fiecl.exampractice.repository;

import com.fiecl.exampractice.domain.Question;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface QuestionRepository extends JpaRepository<Question, Long> {

    List<Question> findByCategoryId(Long categoryId);
    List<Question> findByCategoryIdOrderByIdAsc(Long categoryId);

    long countByCategoryId(Long categoryId);

    long countByCategoryIdAndFavoriteTrue(Long categoryId);

    long countByFavoriteTrue();

    @Query(value = "SELECT * FROM questions WHERE category_id = :categoryId ORDER BY RANDOM() LIMIT :limit",
            nativeQuery = true)
    List<Question> findRandomByCategory(@Param("categoryId") Long categoryId, @Param("limit") int limit);

    @Query(value = "SELECT * FROM questions WHERE category_id = :categoryId AND favorite = true "
                 + "ORDER BY RANDOM() LIMIT :limit",
            nativeQuery = true)
    List<Question> findRandomFavoriteByCategory(@Param("categoryId") Long categoryId, @Param("limit") int limit);

    @Query(value = "SELECT * FROM questions WHERE favorite = true ORDER BY RANDOM() LIMIT :limit",
            nativeQuery = true)
    List<Question> findRandomFavoriteAcross(@Param("limit") int limit);

    @Query(value = "SELECT * FROM questions ORDER BY RANDOM() LIMIT :limit",
            nativeQuery = true)
    List<Question> findRandomAcross(@Param("limit") int limit);

}
