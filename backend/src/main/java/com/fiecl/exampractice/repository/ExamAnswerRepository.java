package com.fiecl.exampractice.repository;

import com.fiecl.exampractice.domain.ExamAnswer;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ExamAnswerRepository extends JpaRepository<ExamAnswer, Long> {
}
