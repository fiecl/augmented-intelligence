package com.fiecl.exampractice.repository;

import com.fiecl.exampractice.domain.Category;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CategoryRepository extends JpaRepository<Category, Long> {
    // Per-user scoped finders (V22)
    List<Category> findByOwner_IdOrderByFavoriteDescNameAsc(Long userId);
    List<Category> findByOwner_IdAndParentIsNull(Long userId);
    List<Category> findByOwner_IdAndParentId(Long userId, Long parentId);
    Optional<Category> findByOwner_IdAndNameIgnoreCase(Long userId, String name);
    Optional<Category> findByIdAndOwner_Id(Long id, Long userId);
    long countByOwner_Id(Long userId);

    // Legacy, kept for now — try not to call these in new code.
    List<Category> findByParentIsNull();
    List<Category> findByParentId(Long parentId);
    Optional<Category> findByName(String name);
}
