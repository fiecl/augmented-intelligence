package com.fiecl.exampractice.dto;

import java.util.List;

public record TrendSeriesDto(Long categoryId, String categoryName, List<TrendPointDto> points) {}
