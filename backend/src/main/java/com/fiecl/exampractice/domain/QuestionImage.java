package com.fiecl.exampractice.domain;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "question_images")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class QuestionImage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    private Question question;

    @Column(nullable = false, columnDefinition = "text")
    private String url;

    @Column(name = "display_order", nullable = false)
    private int displayOrder;

    @Column(columnDefinition = "text")
    private String caption;
}
