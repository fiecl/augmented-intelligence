package com.fiecl.exampractice.domain;

import jakarta.persistence.*;
import lombok.*;

import java.io.Serializable;
import java.time.LocalDate;
import java.util.Objects;

@Entity
@Table(name = "user_activity_days")
@IdClass(UserActivityDay.PK.class)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserActivityDay {

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Id
    @Column(name = "activity_date")
    private LocalDate activityDate;

    @Column(name = "minutes_studied", nullable = false)
    @Builder.Default
    private int minutesStudied = 0;

    @EqualsAndHashCode
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PK implements Serializable {
        private Long userId;
        private LocalDate activityDate;
    }
}
