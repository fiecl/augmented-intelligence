package com.fiecl.exampractice.domain;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "questions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Question {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    private Category category;

    @Enumerated(EnumType.STRING)
    @Column(name = "question_type", nullable = false, length = 30)
    private QuestionType questionType;

    @Column(name = "question_text", nullable = false, columnDefinition = "text")
    private String questionText;

    @Column(columnDefinition = "text")
    private String explanation;

    @Column(name = "correct_answer_text", columnDefinition = "text")
    private String correctAnswerText;

    @Column(name = "image_url", columnDefinition = "text")
    private String imageUrl;

    @Column(columnDefinition = "text")
    private String hint;

    /** Max points earnable for this question. Default 1.0. */
    @Column(nullable = false, precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal points = BigDecimal.ONE;

    /** Difficulty label: EASY, MEDIUM, HARD, or null (unset). */
    @Column(length = 16)
    private String difficulty;

    /** How partial credit is awarded. */
    @Enumerated(EnumType.STRING)
    @Column(name = "scoring_mode", nullable = false, length = 30)
    @Builder.Default
    private ScoringMode scoringMode = ScoringMode.BINARY;

    /** User-flagged "review this later" marker. */
    @Column(nullable = false)
    @Builder.Default
    private boolean favorite = false;

    /** Personal notes from the question's author/owner. NOT shown to exam-takers. */
    @Column(columnDefinition = "text")
    private String notes;

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    private List<QuestionChoice> choices = new ArrayList<>();

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    private List<AcceptedAnswer> acceptedAnswers = new ArrayList<>();

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    private List<MatchPair> matchPairs = new ArrayList<>();

    /** Carousel images — if non-empty, use these instead of the single imageUrl field. */
    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @Builder.Default
    @OrderBy("displayOrder ASC")
    private List<QuestionImage> images = new ArrayList<>();

    public void addImage(QuestionImage img) {
        img.setQuestion(this);
        images.add(img);
    }

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = Instant.now();
        if (updatedAt == null) updatedAt = createdAt;
    }

    public void addChoice(QuestionChoice choice) {
        choices.add(choice);
        choice.setQuestion(this);
    }

    public void addAcceptedAnswer(AcceptedAnswer a) {
        acceptedAnswers.add(a);
        a.setQuestion(this);
    }

    public void addMatchPair(MatchPair p) {
        matchPairs.add(p);
        p.setQuestion(this);
    }
}
