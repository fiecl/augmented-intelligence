package com.fiecl.exampractice.dto;

import jakarta.validation.constraints.NotNull;

import java.util.List;

/**
 * Submit the user's answer. Only the field matching the question's type is used.
 *
 *   MULTIPLE_CHOICE : choiceId
 *   IDENTIFICATION  : textAnswer
 *   TRUE_FALSE      : textAnswer ("true" | "false")
 *   ENUMERATION     : textAnswers
 *   MULTI_SELECT    : choiceIds
 *   MATCHING        : matchPairs — list of {leftId, rightId}
 */
public record SubmitAnswerRequest(
        Long sessionId,
        @NotNull Long questionId,
        Long choiceId,
        List<Long> choiceIds,
        String textAnswer,
        List<String> textAnswers,
        List<MatchSubmission> matchPairs
) {
    public record MatchSubmission(Long leftId, Long rightId) {}
}
