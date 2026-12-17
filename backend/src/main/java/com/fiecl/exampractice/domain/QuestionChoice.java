package com.fiecl.exampractice.domain;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "question_choices")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class QuestionChoice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    private Question question;

    @Column(name = "choice_text", nullable = false, columnDefinition = "text")
    private String choiceText;

    @Column(name = "is_correct", nullable = false)
    private boolean correct;

    @Column(name = "display_order", nullable = false)
    private int displayOrder;

    /** Optional image for this choice (in addition to or instead of choice_text). */
    @Column(name = "image_url", columnDefinition = "text")
    private String imageUrl;
}
