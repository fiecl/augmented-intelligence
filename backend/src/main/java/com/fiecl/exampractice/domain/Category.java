package com.fiecl.exampractice.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "categories")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Category {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(columnDefinition = "text")
    private String description;

    /** Optional time limit for an actual exam, in minutes. Null = no timer. */
    @Column(name = "time_limit_minutes")
    private Integer timeLimitMinutes;

    /** Optional target exam date for countdown. */
    @Column(name = "exam_date")
    private LocalDate examDate;

    /** Parent category for sub-category hierarchy. Null = root category. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    private Category parent;

    /** Pins this category to the top of the Categories page. */
    @Column(nullable = false)
    @Builder.Default
    private boolean favorite = false;

    /** Optional per-question countdown in seconds; null disables it. */
    @Column(name = "per_question_seconds")
    private Integer perQuestionSeconds;

    /** Opt-in: when true, answering questions here updates spaced-repetition schedule. */
    @Column(name = "srs_enabled", nullable = false)
    @Builder.Default
    private boolean srsEnabled = false;

    /** The user who owns this category. Categories are per-user since V22. */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User owner;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
    }
}
