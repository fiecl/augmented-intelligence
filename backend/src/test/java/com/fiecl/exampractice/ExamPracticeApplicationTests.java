package com.fiecl.exampractice;

import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

/**
 * Disabled by default — the context load test requires the DB to be up.
 * Re-enable (remove @Disabled) once you've spun up docker-compose and set .env.
 */
@Disabled
@SpringBootTest
class ExamPracticeApplicationTests {

    @Test
    void contextLoads() {
    }
}
