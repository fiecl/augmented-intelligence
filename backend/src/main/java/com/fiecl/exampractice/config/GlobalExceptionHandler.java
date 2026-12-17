package com.fiecl.exampractice.config;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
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
