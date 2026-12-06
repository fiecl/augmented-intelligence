package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.dto.AuthResponse;
import com.fiecl.exampractice.dto.LoginRequest;
import com.fiecl.exampractice.dto.RegisterRequest;
import com.fiecl.exampractice.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register")
    public AuthResponse register(@Valid @RequestBody RegisterRequest request) {
        return authService.register(request);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }
}
