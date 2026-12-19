package com.fiecl.exampractice.repository;

import com.fiecl.exampractice.domain.GeographyScore;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface GeographyScoreRepository extends JpaRepository<GeographyScore, Long> {

    @Query("SELECT s FROM GeographyScore s "
         + "WHERE s.user.id = :userId "
         + "ORDER BY s.playedAt DESC")
    List<GeographyScore> recentForUser(@Param("userId") Long userId);

    @Query("SELECT s FROM GeographyScore s "
         + "WHERE s.user.id = :userId "
         + "  AND s.mode = :mode "
         + "  AND s.region = :region "
         + "ORDER BY (1.0 * s.correctCount / s.totalCount) DESC, s.durationSeconds ASC")
    List<GeographyScore> bestForUserModeRegion(@Param("userId") Long userId,
                                               @Param("mode") String mode,
                                               @Param("region") String region);
}
