package com.fiecl.exampractice.service;

import com.fiecl.exampractice.domain.Category;
import com.fiecl.exampractice.domain.Question;
import com.fiecl.exampractice.domain.QuestionChoice;
import com.fiecl.exampractice.domain.QuestionType;
import com.fiecl.exampractice.domain.ScoringMode;
import com.fiecl.exampractice.dto.CsvImportRequest;
import com.fiecl.exampractice.dto.CsvImportResult;
import com.fiecl.exampractice.repository.CategoryRepository;
import com.fiecl.exampractice.repository.QuestionRepository;
import com.fiecl.exampractice.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * Lightweight CSV importer.
 *
 * Expected columns (header row required, case-insensitive):
 *   type, question, correct_answer, choices, explanation, hint,
 *   difficulty, points, scoring_mode, image_url
 *
 * - `type`: MULTIPLE_CHOICE | MULTI_SELECT | TRUE_FALSE | IDENTIFICATION | ENUMERATION
 * - `choices`: pipe-separated. Prefix correct ones with `*` for MC/MS.
 *   e.g.  "Paris|*London|Rome|Madrid"  (* marks the correct answer)
 * - `correct_answer`: for IDENTIFICATION/TRUE_FALSE. For ENUMERATION use pipes.
 * - `difficulty`: EASY | MEDIUM | HARD  (optional)
 * - `points`: decimal (default 1.0)
 * - `scoring_mode`: BINARY | PARTIAL | RIGHT_MINUS_WRONG (default BINARY)
 */
@Service
@RequiredArgsConstructor
public class CsvImportService {

    private final CategoryRepository categoryRepository;
    private final UserRepository userRepository;
    private final QuestionRepository questionRepository;

    @Transactional
    public CsvImportResult importCsv(CsvImportRequest req, String username) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));
        Category category = categoryRepository.findByIdAndOwner_Id(req.categoryId(), user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));

        List<String> errors = new ArrayList<>();
        int created = 0;
        String[] lines = req.csv().split("\r?\n");
        if (lines.length == 0) return new CsvImportResult(0, 0, List.of("CSV is empty"));

        // Header map
        String[] headerCols = parseCsvLine(lines[0]);
        List<String> header = Arrays.stream(headerCols)
                .map(s -> s.trim().toLowerCase())
                .toList();

        int rowsRead = 0;
        for (int i = 1; i < lines.length; i++) {
            String raw = lines[i];
            if (raw == null || raw.isBlank()) continue;
            rowsRead++;
            try {
                String[] cols = parseCsvLine(raw);
                String type = get(header, cols, "type");
                String text = get(header, cols, "question");
                if (type == null || type.isBlank() || text == null || text.isBlank()) {
                    errors.add("Row " + (i + 1) + ": 'type' and 'question' are required");
                    continue;
                }
                QuestionType qt;
                try { qt = QuestionType.valueOf(type.toUpperCase().trim()); }
                catch (IllegalArgumentException e) {
                    errors.add("Row " + (i + 1) + ": unknown type '" + type + "'");
                    continue;
                }

                Question q = Question.builder()
                        .category(category)
                        .questionType(qt)
                        .questionText(text)
                        .explanation(get(header, cols, "explanation"))
                        .hint(get(header, cols, "hint"))
                        .imageUrl(get(header, cols, "image_url"))
                        .difficulty(normaliseDifficulty(get(header, cols, "difficulty")))
                        .points(parsePoints(get(header, cols, "points")))
                        .scoringMode(parseScoringMode(get(header, cols, "scoring_mode")))
                        .build();

                String correct = get(header, cols, "correct_answer");
                String choicesRaw = get(header, cols, "choices");

                switch (qt) {
                    case TRUE_FALSE -> q.setCorrectAnswerText(correct == null ? "" : correct.trim());
                    case IDENTIFICATION -> {
                        q.setCorrectAnswerText(correct == null ? "" : correct.trim());
                        if (correct != null && !correct.isBlank()) {
                            q.getAcceptedAnswers().add(buildAccepted(q, correct.trim(), 0));
                        }
                    }
                    case ENUMERATION -> {
                        if (correct != null) {
                            String[] items = correct.split("\\|");
                            int idx = 0;
                            for (String item : items) {
                                if (!item.isBlank()) {
                                    q.getAcceptedAnswers().add(buildAccepted(q, item.trim(), idx++));
                                }
                            }
                        }
                    }
                    case MULTIPLE_CHOICE, MULTI_SELECT -> {
                        if (choicesRaw == null || choicesRaw.isBlank()) {
                            errors.add("Row " + (i + 1) + ": choices required for " + qt);
                            continue;
                        }
                        String[] parts = choicesRaw.split("\\|");
                        int idx = 0;
                        for (String p : parts) {
                            boolean isCorrect = p.startsWith("*");
                            String label = isCorrect ? p.substring(1).trim() : p.trim();
                            q.getChoices().add(QuestionChoice.builder()
                                    .question(q)
                                    .choiceText(label)
                                    .correct(isCorrect)
                                    .displayOrder(idx++)
                                    .build());
                        }
                    }
                    default -> {
                        errors.add("Row " + (i + 1) + ": type '" + qt + "' not supported via CSV import yet");
                        continue;
                    }
                }

                questionRepository.save(q);
                created++;
            } catch (Exception e) {
                errors.add("Row " + (i + 1) + ": " + e.getMessage());
            }
        }

        return new CsvImportResult(rowsRead, created, errors);
    }

    private static com.fiecl.exampractice.domain.AcceptedAnswer buildAccepted(Question q, String text, int order) {
        return com.fiecl.exampractice.domain.AcceptedAnswer.builder()
                .question(q)
                .answerText(text)
                .displayOrder(order)
                .build();
    }

    private static String normaliseDifficulty(String raw) {
        if (raw == null) return null;
        String t = raw.trim().toUpperCase();
        if (t.isEmpty()) return null;
        if (t.equals("EASY") || t.equals("MEDIUM") || t.equals("HARD")) return t;
        return null;
    }

    private static BigDecimal parsePoints(String raw) {
        if (raw == null || raw.isBlank()) return BigDecimal.ONE;
        try { return new BigDecimal(raw.trim()); } catch (Exception e) { return BigDecimal.ONE; }
    }

    private static ScoringMode parseScoringMode(String raw) {
        if (raw == null || raw.isBlank()) return ScoringMode.BINARY;
        try { return ScoringMode.valueOf(raw.trim().toUpperCase()); } catch (Exception e) { return ScoringMode.BINARY; }
    }

    private static String get(List<String> header, String[] cols, String col) {
        int idx = header.indexOf(col);
        if (idx < 0 || idx >= cols.length) return null;
        return cols[idx];
    }

    /** Minimal RFC-ish CSV splitter — handles quoted fields with embedded commas and "". */
    private static String[] parseCsvLine(String line) {
        List<String> out = new ArrayList<>();
        StringBuilder cur = new StringBuilder();
        boolean inQuotes = false;
        for (int i = 0; i < line.length(); i++) {
            char c = line.charAt(i);
            if (inQuotes) {
                if (c == '"' && i + 1 < line.length() && line.charAt(i + 1) == '"') { cur.append('"'); i++; }
                else if (c == '"') inQuotes = false;
                else cur.append(c);
            } else {
                if (c == ',') { out.add(cur.toString()); cur.setLength(0); }
                else if (c == '"' && cur.length() == 0) inQuotes = true;
                else cur.append(c);
            }
        }
        out.add(cur.toString());
        return out.toArray(new String[0]);
    }
}
