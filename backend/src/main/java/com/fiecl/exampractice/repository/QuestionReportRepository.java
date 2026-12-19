package com.fiecl.exampractice.repository;

import com.fiecl.exampractice.domain.QuestionReport;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Set;

public interface QuestionReportRepository extends JpaRepository<QuestionReport, Long> {
    List<QuestionReport> findByResolvedFalseOrderByCreatedAtDesc();

    @Query("SELECT r.question.id FROM QuestionReport r "
         + "WHERE r.resolved = false AND r.question.category.id = :categoryId")
    Set<Long> findUnresolvedQuestionIdsByCategory(@Param("categoryId") Long categoryId);
}
