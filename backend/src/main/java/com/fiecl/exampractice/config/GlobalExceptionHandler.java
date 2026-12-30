package com.fiecl.exampractice.config;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

/**
 * Translates persistence & status exceptions into clean JSON bodies with a
 * stable {"message": "..."} shape so the frontend can show something useful.
 *
 * Importantly, this makes sure that FK/unique-constraint failures surface as
 * 409 Conflict with a readable message (not an opaque 500), so the auth
 * interceptor doesn't misinterpret them.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    /**
     * @Valid failures (missing fields, @NotBlank, @NotNull, @Min, etc).
     * Returns 400 with a human-readable message naming the first problem.
     */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        String message = ex.getBindingResult().getFieldErrors().stream()
                .findFirst()
                .map(fe -> {
                    String field = fe.getField();
                    String defaultMessage = fe.getDefaultMessage();
                    // Friendly rewrites for common missing-field errors
                    if ("category".equals(field) && (defaultMessage == null || defaultMessage.contains("blank") || defaultMessage.contains("empty"))) {
                        return "Missing 'category' field: every JSON import needs a non-empty category name at the top level, e.g. { \"category\": \"Biology\", \"questions\": [ ... ] }";
                    }
                    if ("questions".equals(field)) {
                        return "Missing 'questions' field: the JSON must have a 'questions' array with at least one question.";
                    }
                    return field + ": " + (defaultMessage != null ? defaultMessage : "invalid value");
                })
                .orElse("Validation failed");
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of("message", message));
    }

    /**
     * Malformed JSON body — Jackson can't parse it (missing braces, wrong types on fields like
     * questions: \"not-an-array\", etc.).
     */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> handleUnreadable(HttpMessageNotReadableException ex) {
        String message = "Could not read the JSON — it looks malformed. Check for mismatched braces, trailing commas, or wrong field types.";
        Throwable cause = ex.getMostSpecificCause();
        if (cause != null && cause.getMessage() != null) {
            String raw = cause.getMessage();
            // Trim noisy Jackson paths and keep it short
            int atPos = raw.indexOf(" at [");
            if (atPos > 0) raw = raw.substring(0, atPos);
            if (raw.length() > 200) raw = raw.substring(0, 200) + "…";
            message = "Could not read the JSON: " + raw;
        }
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of("message", message));
    }

    /**
     * Catch-all for anything else — stops raw stack traces from reaching the client
     * and (critically) keeps a NullPointerException from being surfaced as something
     * that looks like an auth failure.
     */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleOther(Exception ex) {
        String message = ex.getMessage() != null ? ex.getMessage() : "Something went wrong.";
        if (message.length() > 300) message = message.substring(0, 300) + "…";
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("message", message));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, Object>> handleDataIntegrity(DataIntegrityViolationException ex) {
        String message = extractRootMessage(ex);
        // Common FK-restrict pattern: "violates foreign key constraint" — rewrite to something human.
        if (message != null && message.toLowerCase().contains("foreign key")) {
            message = "Can't delete this: it's referenced by past exam history. "
                    + "Delete the relevant exam sessions first.";
        }
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("message", message != null ? message : "Data conflict"));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> handleResponseStatus(ResponseStatusException ex) {
        return ResponseEntity.status(ex.getStatusCode())
                .body(Map.of("message", ex.getReason() != null ? ex.getReason() : ex.getMessage()));
    }

    private static String extractRootMessage(Throwable t) {
        Throwable cur = t;
        while (cur.getCause() != null && cur.getCause() != cur) {
            cur = cur.getCause();
        }
        return cur.getMessage();
    }
}
