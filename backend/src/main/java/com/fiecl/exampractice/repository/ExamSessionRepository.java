package com.fiecl.exampractice.repository;

import com.fiecl.exampractice.domain.ExamSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ExamSessionRepository extends JpaRepository<ExamSession, Long> {
    List<ExamSession> findByUserIdOrderByStartedAtDesc(Long userId);

    List<ExamSession> findByUserIdAndModeAndCategoryIdOrderByStartedAtDesc(
            Long userId, com.fiecl.exampractice.domain.ExamMode mode, Long categoryId);
}
