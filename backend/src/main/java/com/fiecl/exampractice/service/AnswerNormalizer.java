package com.fiecl.exampractice.service;

import java.text.Normalizer;
import java.util.regex.Pattern;

/**
 * Normalizes identification answers before comparison.
 *
 * Applied:
 *  - lowercase
 *  - Unicode diacritic stripping ("brasília" -> "brasilia")
 *  - punctuation stripped (keeps alphanumerics, hyphens, and spaces)
 *  - internal whitespace collapsed to single space, leading/trailing trimmed
 *
 * Does NOT:
 *  - do synonym matching
 *  - do stemming / plural matching ("cat" vs "cats")
 *  - strip hyphens (so "docker-compose" stays distinct from "docker compose")
 */
public final class AnswerNormalizer {

    private static final Pattern DIACRITICS = Pattern.compile("\\p{M}");
    private static final Pattern PUNCTUATION = Pattern.compile("[^\\p{L}\\p{N}\\s-]");
    private static final Pattern WHITESPACE = Pattern.compile("\\s+");

    private AnswerNormalizer() {}

    public static String normalize(String s) {
        if (s == null) return "";
        String r = s.toLowerCase();
        r = Normalizer.normalize(r, Normalizer.Form.NFD);
        r = DIACRITICS.matcher(r).replaceAll("");
        r = PUNCTUATION.matcher(r).replaceAll("");
        r = WHITESPACE.matcher(r).replaceAll(" ").trim();
        return r;
    }
}
