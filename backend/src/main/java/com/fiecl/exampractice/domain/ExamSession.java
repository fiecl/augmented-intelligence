package com.fiecl.exampractice.domain;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "exam_sessions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExamSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ExamMode mode;

    @Column(name = "started_at", nullable = false)
    private Instant startedAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    /** When this session's timer runs out. Null = no timer. */
    @Column(name = "expires_at")
    private Instant expiresAt;

    /** True iff the session was completed because the timer expired. */
    @Column(name = "time_expired", nullable = false)
    @Builder.Default
    private boolean timeExpired = false;

    @Column(name = "total_questions", nullable = false)
    private int totalQuestions;

    /** Questions where the user earned any credit (points_earned > 0). */
    @Column(name = "correct_count", nullable = false)
    private int correctCount;

    @Column(name = "points_earned", nullable = false, precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal pointsEarned = BigDecimal.ZERO;

    @Column(name = "points_possible", nullable = false, precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal pointsPossible = BigDecimal.ZERO;

    @OneToMany(mappedBy = "session", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    private List<ExamAnswer> answers = new ArrayList<>();

    @PrePersist
    void onCreate() {
        if (startedAt == null) startedAt = Instant.now();
    }

    public void addAnswer(ExamAnswer answer) {
        answers.add(answer);
        answer.setSession(this);
    }
}
