package com.fiecl.exampractice.domain;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity
@Table(name = "drill_scores")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class DrillScore {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "correct_count", nullable = false)
    private int correctCount;

    @Column(name = "total_answered", nullable = false)
    private int totalAnswered;

    @Column(name = "duration_seconds", nullable = false)
    private int durationSeconds;

    @Column(name = "played_at", nullable = false, updatable = false)
    private Instant playedAt;

    @PrePersist
    void onCreate() { if (playedAt == null) playedAt = Instant.now(); }
}
