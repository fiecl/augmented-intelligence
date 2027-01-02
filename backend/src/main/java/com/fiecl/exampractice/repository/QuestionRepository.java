package com.fiecl.exampractice.repository;

import com.fiecl.exampractice.domain.Question;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface QuestionRepository extends JpaRepository<Question, Long> {

    List<Question> findByCategoryId(Long categoryId);
    List<Question> findByCategoryIdOrderByIdAsc(Long categoryId);

    /** All questions across every category owned by the user (for ALL-scope analytics). */
    @org.springframework.data.jpa.repository.Query(
        "SELECT q FROM Question q " +
        "WHERE q.category.owner.id = :userId " +
        "ORDER BY q.category.id, q.id")
    java.util.List<Question> findAllByOwner(@org.springframework.data.repository.query.Param("userId") Long userId);

    /** All questions across the user's FAVORITED categories (category.favorite = true). */
    @org.springframework.data.jpa.repository.Query(
        "SELECT q FROM Question q " +
        "WHERE q.category.owner.id = :userId " +
        "  AND q.category.favorite = true " +
        "ORDER BY q.category.id, q.id")
    java.util.List<Question> findAllByFavoritedCategoriesOfUser(@org.springframework.data.repository.query.Param("userId") Long userId);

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

    @Query(value = "SELECT q.* FROM questions q " +
                   "JOIN categories c ON c.id = q.category_id " +
                   "WHERE q.favorite = TRUE AND c.user_id = :userId " +
                   "ORDER BY RANDOM() LIMIT :limit",
            nativeQuery = true)
    List<Question> findRandomFavoriteAcrossForUser(@Param("userId") Long userId, @Param("limit") int limit);

    @Query(value = "SELECT * FROM questions ORDER BY RANDOM() LIMIT :limit",
            nativeQuery = true)
    List<Question> findRandomAcross(@Param("limit") int limit);

    @Query(value = "SELECT q.* FROM questions q " +
                   "JOIN categories c ON c.id = q.category_id " +
                   "WHERE c.user_id = :userId " +
                   "ORDER BY RANDOM() LIMIT :limit",
            nativeQuery = true)
    List<Question> findRandomAcrossForUser(@Param("userId") Long userId, @Param("limit") int limit);


    @org.springframework.data.jpa.repository.Query(value =
        "SELECT q.difficulty AS d, CASE WHEN q.image_url IS NOT NULL OR EXISTS (SELECT 1 FROM question_images qi WHERE qi.question_id = q.id) THEN 1 ELSE 0 END AS has_img, COUNT(*) AS n " +
        "FROM questions q GROUP BY q.difficulty, has_img",
        nativeQuery = true)
    List<Object[]> healthBreakdown();

    /** Owner-scoped: only the user's own questions. */
    @org.springframework.data.jpa.repository.Query(value =
        "SELECT q.difficulty AS d, CASE WHEN q.image_url IS NOT NULL OR EXISTS (SELECT 1 FROM question_images qi WHERE qi.question_id = q.id) THEN 1 ELSE 0 END AS has_img, COUNT(*) AS n " +
        "FROM questions q JOIN categories c ON c.id = q.category_id " +
        "WHERE c.user_id = :userId " +
        "GROUP BY q.difficulty, has_img",
        nativeQuery = true)
    List<Object[]> healthBreakdownForUser(@Param("userId") Long userId);

    @org.springframework.data.jpa.repository.Query(value =
        "SELECT c.id, c.name, COUNT(q.id) AS n " +
        "FROM categories c LEFT JOIN questions q ON q.category_id = c.id " +
        "GROUP BY c.id, c.name " +
        "HAVING SUM(CASE WHEN q.difficulty = 'HARD' THEN 1 ELSE 0 END) = 0 AND COUNT(q.id) > 0 " +
        "ORDER BY n DESC",
        nativeQuery = true)
    List<Object[]> categoriesWithoutHard();

    /** Owner-scoped: only the user's own categories. */
    @org.springframework.data.jpa.repository.Query(value =
        "SELECT c.id, c.name, COUNT(q.id) AS n " +
        "FROM categories c LEFT JOIN questions q ON q.category_id = c.id " +
        "WHERE c.user_id = :userId " +
        "GROUP BY c.id, c.name " +
        "HAVING SUM(CASE WHEN q.difficulty = 'HARD' THEN 1 ELSE 0 END) = 0 AND COUNT(q.id) > 0 " +
        "ORDER BY n DESC",
        nativeQuery = true)
    List<Object[]> categoriesWithoutHardForUser(@Param("userId") Long userId);

    @org.springframework.data.jpa.repository.Query(value =
        "SELECT c.id, c.name FROM categories c LEFT JOIN questions q ON q.category_id = c.id " +
        "GROUP BY c.id, c.name HAVING COUNT(q.id) = 0",
        nativeQuery = true)
    List<Object[]> emptyCategories();

    /** Owner-scoped: only the user's own categories. */
    @org.springframework.data.jpa.repository.Query(value =
        "SELECT c.id, c.name FROM categories c LEFT JOIN questions q ON q.category_id = c.id " +
        "WHERE c.user_id = :userId " +
        "GROUP BY c.id, c.name HAVING COUNT(q.id) = 0",
        nativeQuery = true)
    List<Object[]> emptyCategoriesForUser(@Param("userId") Long userId);

    @org.springframework.data.jpa.repository.Query(value =
        "SELECT COUNT(*) FROM questions q WHERE NOT EXISTS (" +
        "  SELECT 1 FROM exam_answers ea JOIN exam_sessions es ON es.id = ea.session_id " +
        "  WHERE ea.question_id = q.id AND es.user_id = :userId)",
        nativeQuery = true)
    long countNeverAnsweredByUser(@org.springframework.data.repository.query.Param("userId") Long userId);


    @org.springframework.data.jpa.repository.Query(value =
        "SELECT q.id FROM questions q WHERE NOT EXISTS (" +
        "  SELECT 1 FROM exam_answers ea JOIN exam_sessions es ON es.id = ea.session_id " +
        "  WHERE ea.question_id = q.id AND es.user_id = :userId) ORDER BY RANDOM() LIMIT :limit",
        nativeQuery = true)
    List<Long> neverAnsweredByUser(@org.springframework.data.repository.query.Param("userId") Long userId,
                                   @org.springframework.data.repository.query.Param("limit") int limit);

    @org.springframework.data.jpa.repository.Query(value =
        "SELECT id FROM questions ORDER BY created_at DESC LIMIT :limit",
        nativeQuery = true)
    List<Long> recentlyCreated(@org.springframework.data.repository.query.Param("limit") int limit);


    @org.springframework.data.jpa.repository.Query(value =
        "SELECT q.id, q.category_id, c.name, q.question_text, q.correct_answer_text, " +
        "       (q.image_url IS NOT NULL AND LENGTH(q.image_url) > 0) AS has_image, " +
        "       q.question_type, q.difficulty, q.favorite " +
        "FROM questions q JOIN categories c ON c.id = q.category_id " +
        "WHERE LOWER(q.question_text) LIKE LOWER(CONCAT('%', :q, '%')) " +
        "   OR LOWER(q.correct_answer_text) LIKE LOWER(CONCAT('%', :q, '%')) " +
        "ORDER BY q.updated_at DESC LIMIT :limit",
        nativeQuery = true)
    java.util.List<Object[]> searchByText(@org.springframework.data.repository.query.Param("q") String query,
                                          @org.springframework.data.repository.query.Param("limit") int limit);


    @org.springframework.data.jpa.repository.Query(value =
        "SELECT COUNT(*) FROM questions q WHERE q.category_id = :categoryId AND NOT EXISTS (" +
        "  SELECT 1 FROM exam_answers ea JOIN exam_sessions es ON es.id = ea.session_id " +
        "  WHERE ea.question_id = q.id AND es.user_id = :userId)",
        nativeQuery = true)
    long countNeverAnsweredInCategory(@org.springframework.data.repository.query.Param("userId") Long userId,
                                      @org.springframework.data.repository.query.Param("categoryId") Long categoryId);


    @Query(value = "SELECT * FROM questions WHERE category_id IN (:ids) ORDER BY RANDOM() LIMIT :limit",
            nativeQuery = true)
    List<com.fiecl.exampractice.domain.Question> findRandomAcrossCategories(
            @Param("ids") java.util.List<Long> ids, @Param("limit") int limit);


    @org.springframework.data.jpa.repository.Query(value =
        "SELECT COUNT(*) FROM questions q JOIN categories c ON c.id = q.category_id " +
        "WHERE q.favorite = TRUE AND c.user_id = :userId",
        nativeQuery = true)
    long countFavoriteByOwner(@org.springframework.data.repository.query.Param("userId") Long userId);

    /** All favorited questions (any type) owned by the user. */
    @org.springframework.data.jpa.repository.Query(
        "SELECT q FROM Question q " +
        "WHERE q.favorite = TRUE " +
        "  AND q.category.owner.id = :userId " +
        "ORDER BY q.id")
    java.util.List<com.fiecl.exampractice.domain.Question> findAllFavoritesByOwner(
        @org.springframework.data.repository.query.Param("userId") Long userId);

        /** All favorited questions of a given type owned by the user (via category ownership).
     *  Uses JPQL so Hibernate maps directly to the Question entity (and its enum conversions). */
    @org.springframework.data.jpa.repository.Query(
        "SELECT q FROM Question q " +
        "WHERE q.favorite = TRUE " +
        "  AND q.questionType = :type " +
        "  AND q.category.owner.id = :userId " +
        "ORDER BY q.id")
    java.util.List<com.fiecl.exampractice.domain.Question> findFavoriteByTypeAndOwner(
        @org.springframework.data.repository.query.Param("userId") Long userId,
        @org.springframework.data.repository.query.Param("type") com.fiecl.exampractice.domain.QuestionType type);

}