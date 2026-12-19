package com.fiecl.exampractice.service;

import com.fiecl.exampractice.domain.GeographyScore;
import com.fiecl.exampractice.domain.User;
import com.fiecl.exampractice.dto.GeographyScoreDto;
import com.fiecl.exampractice.dto.SaveGeographyScoreRequest;
import com.fiecl.exampractice.repository.GeographyScoreRepository;
import com.fiecl.exampractice.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class GeographyScoreService {
    private final GeographyScoreRepository repo;
    private final UserRepository userRepository;

    @Transactional
    public GeographyScoreDto save(String username, SaveGeographyScoreRequest req) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        GeographyScore s = GeographyScore.builder()
                .user(user)
                .mode(req.mode())
                .region(req.region())
                .viewMode(req.viewMode())
                .correctCount(req.correctCount())
                .totalCount(req.totalCount())
                .durationSeconds(req.durationSeconds())
                .build();
        repo.save(s);
        return toDto(s);
    }

    @Transactional(readOnly = true)
    public List<GeographyScoreDto> recent(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        return repo.recentForUser(user.getId()).stream().limit(25).map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<GeographyScoreDto> best(String username, String mode, String region) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        return repo.bestForUserModeRegion(user.getId(), mode, region).stream().limit(5).map(this::toDto).toList();
    }

    private GeographyScoreDto toDto(GeographyScore s) {
        return new GeographyScoreDto(
                s.getId(), s.getMode(), s.getRegion(), s.getViewMode(),
                s.getCorrectCount(), s.getTotalCount(), s.getDurationSeconds(),
                s.getPlayedAt()
        );
    }
}
