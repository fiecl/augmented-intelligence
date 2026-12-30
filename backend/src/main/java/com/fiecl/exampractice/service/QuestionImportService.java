package com.fiecl.exampractice.service;

import com.fiecl.exampractice.domain.*;
import com.fiecl.exampractice.dto.QuestionImportDto;
import com.fiecl.exampractice.repository.QuestionRepository;
import com.fiecl.exampractice.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;

@Service
@RequiredArgsConstructor
public class QuestionImportService {

    private final CategoryService categoryService;
    private final UserRepository userRepository;
    private final QuestionRepository questionRepository;

    @Transactional
    public int importBatch(QuestionImportDto dto, String username) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.UNAUTHORIZED, "Unknown user"));
        Category category = categoryService.findOrCreateByName(dto.category().trim(), user);

        if (dto.timeLimitMinutes() != null && dto.timeLimitMinutes() > 0) {
            category.setTimeLimitMinutes(dto.timeLimitMinutes());
        }

        List<Question> toSave = dto.questions().stream()
                .map(q -> buildQuestion(q, category))
                .toList();

        questionRepository.saveAll(toSave);
        return toSave.size();
    }

    private Question buildQuestion(QuestionImportDto.ImportedQuestion dto, Category category) {
        Question q = Question.builder()
                .category(category)
                .questionType(dto.type())
                .questionText(dto.text())
                .explanation(dto.explanation())
                .imageUrl(nullIfBlank(dto.imageUrl()))
                .hint(nullIfBlank(dto.hint()))
                .points(resolvePoints(dto.points()))
                .scoringMode(resolveScoringMode(dto.scoringMode(), dto.type()))
                .favorite(Boolean.TRUE.equals(dto.favorite()))
                .build();

        switch (dto.type()) {
            case IDENTIFICATION -> applyIdentification(q, dto.answer());
            case MULTIPLE_CHOICE -> applyMultipleChoice(q, dto.choices(), false);
            case TRUE_FALSE -> applyTrueFalse(q, dto.answer());
            case ENUMERATION -> applyEnumeration(q, dto.items());
            case MULTI_SELECT -> applyMultipleChoice(q, dto.choices(), true);
            case MATCHING -> applyMatching(q, dto.pairs());
            case CLOZE -> applyCloze(q, dto.blanks());
            case ORDERING -> applyOrdering(q, dto.items());
        }
        return q;
    }

    static BigDecimal resolvePoints(BigDecimal provided) {
        if (provided == null || provided.signum() <= 0) return BigDecimal.ONE;
        return provided;
    }

    static ScoringMode resolveScoringMode(ScoringMode provided, QuestionType type) {
        if (provided != null) return provided;
        return switch (type) {
            case ENUMERATION, MATCHING, CLOZE, ORDERING -> ScoringMode.PARTIAL;
            default -> ScoringMode.BINARY;
        };
    }

    private void applyIdentification(Question q, List<String> answer) {
        List<String> cleaned = cleanAnswers(answer);
        if (cleaned.isEmpty()) {
            throw badRequest("IDENTIFICATION question missing 'answer': " + q.getQuestionText());
        }
        q.setCorrectAnswerText(cleaned.get(0));
        int order = 0;
        for (String a : cleaned) {
            q.addAcceptedAnswer(AcceptedAnswer.builder()
                    .answerText(a).displayOrder(order++).blankIndex(0).build());
        }
    }

    private void applyTrueFalse(Question q, List<String> answer) {
        List<String> cleaned = cleanAnswers(answer);
        if (cleaned.isEmpty()) throw badRequest("TRUE_FALSE missing 'answer'");
        String a = cleaned.get(0).toLowerCase();
        if (!a.equals("true") && !a.equals("false")) {
            throw badRequest("TRUE_FALSE 'answer' must be 'true' or 'false'");
        }
        q.setCorrectAnswerText(a);
    }

    private void applyEnumeration(Question q, List<String> items) {
        List<String> cleaned = cleanAnswers(items);
        if (cleaned.size() < 2) throw badRequest("ENUMERATION needs at least 2 items");
        int order = 0;
        for (String item : cleaned) {
            q.addAcceptedAnswer(AcceptedAnswer.builder()
                    .answerText(item).displayOrder(order++).blankIndex(0).build());
        }
    }

    private void applyMultipleChoice(Question q,
                                     List<QuestionImportDto.ImportedChoice> choices,
                                     boolean allowMulti) {
        if (choices == null || choices.size() < 2) throw badRequest("Needs at least 2 choices");
        long correctCount = choices.stream().filter(QuestionImportDto.ImportedChoice::correct).count();
        if (!allowMulti && correctCount != 1) {
            throw badRequest("MULTIPLE_CHOICE needs exactly 1 correct choice");
        }
        if (allowMulti && correctCount < 1) {
            throw badRequest("MULTI_SELECT needs at least 1 correct choice");
        }
        int order = 0;
        for (var c : choices) {
            q.addChoice(QuestionChoice.builder()
                    .choiceText(c.text())
                    .correct(c.correct())
                    .displayOrder(order++)
                    .imageUrl(nullIfBlank(c.imageUrl()))
                    .build());
        }
    }

    private void applyMatching(Question q, List<QuestionImportDto.ImportedPair> pairs) {
        if (pairs == null || pairs.size() < 2) throw badRequest("MATCHING needs at least 2 pairs");
        int order = 0;
        for (var p : pairs) {
            q.addMatchPair(MatchPair.builder()
                    .leftText(p.left().trim())
                    .rightText(p.right().trim())
                    .displayOrder(order++)
                    .build());
        }
    }

    private void applyCloze(Question q, List<QuestionImportDto.ImportedClozeBlank> blanks) {
        int placeholderCount = countBlanks(q.getQuestionText());
        if (placeholderCount == 0) {
            throw badRequest("CLOZE question text must contain at least one '___' (triple underscore) blank");
        }
        if (blanks == null || blanks.isEmpty()) {
            throw badRequest("CLOZE question missing 'blanks' array");
        }
        if (blanks.size() != placeholderCount) {
            throw badRequest("CLOZE: " + placeholderCount + " blank(s) in text but " + blanks.size()
                    + " blank answer sets provided");
        }
        for (int i = 0; i < blanks.size(); i++) {
            List<String> accepted = cleanAnswers(blanks.get(i).accepted());
            if (accepted.isEmpty()) {
                throw badRequest("CLOZE blank " + (i + 1) + " needs at least one accepted answer");
            }
            int order = 0;
            for (String a : accepted) {
                q.addAcceptedAnswer(AcceptedAnswer.builder()
                        .answerText(a)
                        .displayOrder(order++)
                        .blankIndex(i)
                        .build());
            }
        }
    }

    private void applyOrdering(Question q, List<String> items) {
        List<String> cleaned = cleanAnswers(items);
        if (cleaned.size() < 2) throw badRequest("ORDERING needs at least 2 items");
        int order = 0;
        for (String item : cleaned) {
            q.addAcceptedAnswer(AcceptedAnswer.builder()
                    .answerText(item).displayOrder(order++).blankIndex(0).build());
        }
    }

    /** Count occurrences of the "___" (3+ underscore) placeholder in the text. */
    static int countBlanks(String text) {
        if (text == null) return 0;
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("_{3,}").matcher(text);
        int n = 0;
        while (m.find()) n++;
        return n;
    }

    static List<String> cleanAnswers(List<String> raw) {
        if (raw == null) return List.of();
        return raw.stream()
                .filter(s -> s != null && !s.isBlank())
                .map(String::trim)
                .toList();
    }

    static String nullIfBlank(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }

    private static ResponseStatusException badRequest(String msg) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, msg);
    }
}
