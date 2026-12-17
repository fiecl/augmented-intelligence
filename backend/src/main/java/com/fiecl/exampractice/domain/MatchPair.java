package com.fiecl.exampractice.domain;

import jakarta.persistence.*;
import lombok.*;

/**
 * One correct left<->right pair for a MATCHING question.
 * During an exam the left and right texts are extracted and shuffled independently;
 * both carry this row's id so the grader can tell what user paired with what.
 */
@Entity
@Table(name = "question_match_pairs")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MatchPair {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    private Question question;

    @Column(name = "left_text", nullable = false, columnDefinition = "text")
    private String leftText;

    @Column(name = "right_text", nullable = false, columnDefinition = "text")
    private String rightText;

    @Column(name = "display_order", nullable = false)
    private int displayOrder;
}
