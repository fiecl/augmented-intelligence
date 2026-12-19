package com.fiecl.exampractice.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "geography_scores")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GeographyScore {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    /** NAME_THIS | FIND_THIS */
    @Column(nullable = false, length = 32)
    private String mode;

    /** WORLD | EUROPE | ASIA | AFRICA | AMERICAS | OCEANIA */
    @Column(nullable = false, length = 32)
    private String region;

    /** FLAT | GLOBE */
    @Column(name = "view_mode", nullable = false, length = 16)
    private String viewMode;

    @Column(name = "correct_count", nullable = false)
    private int correctCount;

    @Column(name = "total_count", nullable = false)
    private int totalCount;

    @Column(name = "duration_seconds", nullable = false)
    private int durationSeconds;

    @Column(name = "played_at", nullable = false, updatable = false)
    private Instant playedAt;

    @PrePersist
    void onCreate() {
        if (playedAt == null) playedAt = Instant.now();
    }
}
