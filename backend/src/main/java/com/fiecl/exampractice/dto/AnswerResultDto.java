package com.fiecl.exampractice.dto;

import java.math.BigDecimal;
import java.util.List;

public record AnswerResultDto(
        Long questionId,
        boolean correct,
        BigDecimal pointsEarned,
        BigDecimal pointsPossible,
        String correctAnswer,
        String explanation,
        List<Long> correctChoiceIds,
        List<String> expectedItems,
        List<String> correctItems,
        List<String> missedItems,
        List<String> extraItems,
        List<CorrectMatchPair> correctPairs
) {
    public record CorrectMatchPair(String leftText, String rightText) {}
}
