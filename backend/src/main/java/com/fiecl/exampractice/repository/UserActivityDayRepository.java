package com.fiecl.exampractice.repository;

import com.fiecl.exampractice.domain.UserActivityDay;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface UserActivityDayRepository extends JpaRepository<UserActivityDay, UserActivityDay.PK> {

    /**
     * Distinct activity dates for a user, descending (most recent first).
     * Used to compute streaks walking back from today.
     */
    @Query("SELECT d.activityDate FROM UserActivityDay d WHERE d.userId = :userId ORDER BY d.activityDate DESC")
    List<LocalDate> findDatesByUserDesc(@Param("userId") Long userId);
}
