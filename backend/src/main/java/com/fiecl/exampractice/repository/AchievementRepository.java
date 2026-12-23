package com.fiecl.exampractice.repository;
import com.fiecl.exampractice.domain.Achievement;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface AchievementRepository extends JpaRepository<Achievement, Long> {
    List<Achievement> findByUser_IdOrderByEarnedAtDesc(Long userId);
    Optional<Achievement> findByUser_IdAndCode(Long userId, String code);
    boolean existsByUser_IdAndCode(Long userId, String code);
}
