package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.dto.GeographyScoreDto;
import com.fiecl.exampractice.dto.SaveGeographyScoreRequest;
import com.fiecl.exampractice.service.GeographyScoreService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/geography")
@RequiredArgsConstructor
public class GeographyScoreController {
    private final GeographyScoreService service;

    @PostMapping("/scores")
    public ResponseEntity<GeographyScoreDto> save(
            @AuthenticationPrincipal String username,
            @Valid @RequestBody SaveGeographyScoreRequest req) {
        return ResponseEntity.ok(service.save(username, req));
    }

    @GetMapping("/scores/recent")
    public List<GeographyScoreDto> recent(@AuthenticationPrincipal String username) {
        return service.recent(username);
    }

    @GetMapping("/scores/best")
    public List<GeographyScoreDto> best(
            @AuthenticationPrincipal String username,
            @RequestParam String mode,
            @RequestParam String region) {
        return service.best(username, mode, region);
    }
}
