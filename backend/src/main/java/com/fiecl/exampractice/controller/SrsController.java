package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.service.SrsService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/srs")
@RequiredArgsConstructor
public class SrsController {

    private final SrsService srsService;

    /** Due question IDs for the user in a single category. */
    @GetMapping("/due/category/{id}")
    public List<Long> dueInCategory(@AuthenticationPrincipal String username,
                                    @PathVariable Long id) {
        return srsService.dueInCategory(username, id);
    }

    /** Due question IDs for the user across ALL SRS-enabled categories. */
    @GetMapping("/due/all")
    public List<Long> dueAll(@AuthenticationPrincipal String username) {
        return srsService.dueForUser(username);
    }

    /** Count of due questions per category — keyed by categoryId. */
    @GetMapping("/due-counts")
    public Map<Long, Long> dueCountsByCategory(@AuthenticationPrincipal String username) {
        return srsService.dueCountsByCategory(username);
    }
}
