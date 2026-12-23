package com.fiecl.exampractice.dto;
import java.time.Instant;
public record AchievementDto(String code, String title, String description, String icon, Instant earnedAt) {}
