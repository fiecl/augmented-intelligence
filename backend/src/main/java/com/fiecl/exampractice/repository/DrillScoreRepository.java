package com.fiecl.exampractice.repository;

import com.fiecl.exampractice.domain.DrillScore;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface DrillScoreRepository extends JpaRepository<DrillScore, Long> {
    @Query("SELECT d FROM DrillScore d WHERE d.user.id = :userId ORDER BY d.correctCount DESC, d.playedAt DESC")
    List<DrillScore> bestForUser(@Param("userId") Long userId);
}
