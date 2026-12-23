package com.fiecl.exampractice.service;

import com.fiecl.exampractice.domain.DrillScore;
import com.fiecl.exampractice.dto.DrillScoreDto;
import com.fiecl.exampractice.dto.SaveDrillScoreRequest;
import com.fiecl.exampractice.repository.DrillScoreRepository;
import com.fiecl.exampractice.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class DrillScoreService {
    private final DrillScoreRepository drillScoreRepository;
    private final UserRepository userRepository;

    @Transactional
    public DrillScoreDto save(String username, SaveDrillScoreRequest req) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        DrillScore s = DrillScore.builder()
                .user(user)
                .correctCount(req.correctCount())
                .totalAnswered(req.totalAnswered())
                .durationSeconds(req.durationSeconds())
                .build();
        drillScoreRepository.save(s);
        return toDto(s);
    }

    @Transactional(readOnly = true)
    public List<DrillScoreDto> best(String username) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        return drillScoreRepository.bestForUser(user.getId()).stream().limit(5).map(this::toDto).toList();
    }

    private DrillScoreDto toDto(DrillScore s) {
        return new DrillScoreDto(s.getId(), s.getCorrectCount(), s.getTotalAnswered(),
                s.getDurationSeconds(), s.getPlayedAt());
    }
}
