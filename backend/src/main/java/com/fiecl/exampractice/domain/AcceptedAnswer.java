package com.fiecl.exampractice.domain;

import jakarta.persistence.*;
import lombok.*;

/**
 * One acceptable spelling/phrasing for an IDENTIFICATION question's answer.
 * A question can have many: e.g., "RDS", "Amazon RDS", "Relational Database Service".
 * Comparisons use AnswerNormalizer so case/whitespace/punctuation differences don't matter.
 */
@Entity
@Table(name = "question_accepted_answers")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AcceptedAnswer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    private Question question;

    @Column(name = "answer_text", nullable = false, columnDefinition = "text")
    private String answerText;

    /**
     * Used for ENUMERATION to keep the stored order stable for display.
     * For IDENTIFICATION it has no semantic meaning (order doesn't matter there).
     */
    @Column(name = "display_order", nullable = false)
    private int displayOrder;
}
