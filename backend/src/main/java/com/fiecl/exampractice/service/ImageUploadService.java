package com.fiecl.exampractice.service;

import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Set;
import java.util.UUID;

/**
 * Simple local-filesystem image upload.
 * Images land under the configured uploads directory and are served via /uploads/**.
 * Returns a relative URL; the frontend prepends nothing — it goes straight into <img src>.
 */
@Service
@Slf4j
public class ImageUploadService {

    @Value("${app.uploads.dir:/app/uploads}")
    private String uploadsDir;

    private static final long MAX_SIZE_BYTES = 8L * 1024 * 1024;   // 8 MB
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg", "image/png", "image/webp", "image/gif", "image/svg+xml"
    );
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            "jpg", "jpeg", "png", "webp", "gif", "svg"
    );

    @PostConstruct
    public void init() {
        try {
            Files.createDirectories(Paths.get(uploadsDir));
            log.info("Uploads directory ready: {}", uploadsDir);
        } catch (IOException e) {
            throw new IllegalStateException("Could not create uploads dir " + uploadsDir, e);
        }
    }

    public String save(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No file");
        }
        if (file.getSize() > MAX_SIZE_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,
                    "Image exceeds 8 MB limit");
        }
        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_CONTENT_TYPES.contains(contentType)) {
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "Only JPEG, PNG, WebP, GIF, or SVG images allowed");
        }

        String ext = extensionOf(file.getOriginalFilename(), contentType);
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "Unexpected file extension: " + ext);
        }

        String filename = UUID.randomUUID().toString().replace("-", "") + "." + ext;
        Path target = Paths.get(uploadsDir, filename);
        try {
            file.transferTo(target.toFile());
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                    "Failed to save image");
        }
        return "/uploads/" + filename;
    }

    private String extensionOf(String filename, String contentType) {
        if (filename != null) {
            int dot = filename.lastIndexOf('.');
            if (dot >= 0 && dot < filename.length() - 1) {
                String ext = filename.substring(dot + 1).toLowerCase();
                // Normalize jpg aliases
                if (ext.equals("jpeg")) return "jpg";
                return ext;
            }
        }
        // Fall back to content-type
        return switch (contentType) {
            case "image/jpeg" -> "jpg";
            case "image/png"  -> "png";
            case "image/webp" -> "webp";
            case "image/gif"  -> "gif";
            case "image/svg+xml" -> "svg";
            default -> "bin";
        };
    }
}
