package com.fiecl.exampractice.service;

import com.fiecl.exampractice.domain.Question;
import com.fiecl.exampractice.domain.QuestionReport;
import com.fiecl.exampractice.domain.User;
import com.fiecl.exampractice.dto.QuestionReportDto;
import com.fiecl.exampractice.dto.SubmitReportRequest;
import com.fiecl.exampractice.repository.QuestionReportRepository;
import com.fiecl.exampractice.repository.QuestionRepository;
import com.fiecl.exampractice.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class QuestionReportService {
    private final QuestionReportRepository reportRepository;
    private final QuestionRepository questionRepository;
    private final UserRepository userRepository;

    @Transactional
    public QuestionReportDto submit(String username, Long questionId, SubmitReportRequest req) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        Question q = questionRepository.findById(questionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Question not found"));
        QuestionReport r = QuestionReport.builder()
                .question(q)
                .user(user)
                .reason(req.reason())
                .details(req.details())
                .build();
        reportRepository.save(r);
        return toDto(r);
    }

    @Transactional(readOnly = true)
    public List<QuestionReportDto> openReports(String username) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));
        return reportRepository.findByResolvedFalseAndOwnerOrderByCreatedAtDesc(user.getId()).stream()
                .map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public Set<Long> unresolvedQuestionIds(Long categoryId) {
        return reportRepository.findUnresolvedQuestionIdsByCategory(categoryId);
    }

    @Transactional
    public void resolve(Long reportId, String username) {
        var user = userRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"));
        QuestionReport r = reportRepository.findById(reportId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        // Ensure the report belongs to a question in one of this user's categories
        var qCat = r.getQuestion() != null ? r.getQuestion().getCategory() : null;
        if (qCat == null || qCat.getOwner() == null || !qCat.getOwner().getId().equals(user.getId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        r.setResolved(true);
        r.setResolvedAt(Instant.now());
    }

    private QuestionReportDto toDto(QuestionReport r) {
        var q = r.getQuestion();
        var c = q.getCategory();
        return new QuestionReportDto(
                r.getId(), q.getId(), q.getQuestionText(),
                c != null ? c.getId() : null,
                c != null ? c.getName() : null,
                r.getReason(), r.getDetails(),
                r.isResolved(), r.getCreatedAt()
        );
    }
}
