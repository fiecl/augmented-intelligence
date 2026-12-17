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
        List<CorrectMatchPair> correctPairs,
        /** CLOZE: one entry per blank with the user's answer, whether it was right, and accepted spellings. */
        List<ClozeBlankResult> clozeBlanks,
        /** ORDERING: the items in their correct order (so the UI can show the right sequence after). */
        List<String> correctOrdering
) {
    public record CorrectMatchPair(String leftText, String rightText) {}
    public record ClozeBlankResult(int blankIndex, String userAnswer, boolean correct,
                                   List<String> accepted) {}
}
