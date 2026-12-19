package com.fiecl.exampractice.repository;

import com.fiecl.exampractice.domain.Category;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CategoryRepository extends JpaRepository<Category, Long> {
    List<Category> findByParentIsNull();
    List<Category> findByParentId(Long parentId);

    Optional<Category> findByName(String name);
}
