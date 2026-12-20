package com.fiecl.exampractice.controller;

import com.fiecl.exampractice.service.ImageUploadService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/uploads")
@RequiredArgsConstructor
public class ImageUploadController {

    private final ImageUploadService uploadService;

    @PostMapping("/image")
    public UploadResponse uploadImage(@RequestParam("file") MultipartFile file) {
        String url = uploadService.save(file);
        return new UploadResponse(url);
    }

    public record UploadResponse(String url) {}
}
