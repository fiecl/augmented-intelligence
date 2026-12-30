package com.fiecl.exampractice.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fiecl.exampractice.dto.QuestionImportDto;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Imports a ZIP bundle: { questions.json, images/* }.
 *
 * The bundle format:
 *   bundle.zip
 *     ├── questions.json          same schema as /api/import/questions
 *     └── images/
 *         ├── diagram.png         referenced in JSON as "images/diagram.png"
 *         ├── xray.jpg
 *         └── ...
 *
 * Any imageUrl / images[] / choices[].imageUrl entry that matches a packaged file
 * is rewritten to the saved "/uploads/<uuid>.<ext>" path before the import runs.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class QuestionBundleImportService {

    private final QuestionImportService importService;
    private final ObjectMapper objectMapper;

    @Value("${app.uploads.dir:/app/uploads}")
    private String uploadsDir;

    // Safety limits
    private static final long MAX_TOTAL_EXTRACTED = 100L * 1024 * 1024;  // 100 MB total payload
    private static final long MAX_PER_FILE_BYTES  = 8L * 1024 * 1024;    // 8 MB per image (matches ImageUploadService)
    private static final int  MAX_ENTRIES         = 300;
    private static final long MAX_JSON_BYTES      = 4L * 1024 * 1024;    // 4 MB JSON cap

    private static final Set<String> ALLOWED_IMAGE_EXTS = Set.of(
            "jpg", "jpeg", "png", "webp", "gif", "svg"
    );

    public record BundleImportResult(int imported, String category,
                                     int imagesExtracted,
                                     List<String> warnings) {}

    public BundleImportResult importBundle(MultipartFile zipFile, String username) {
        if (zipFile == null || zipFile.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No ZIP file");
        }
        List<String> warnings = new ArrayList<>();

        // --- Phase 1: Read ZIP into memory (bounded) ---
        byte[] jsonBytes = null;
        // Map: original path inside zip (e.g. "images/diagram.png") -> saved "/uploads/<uuid>.ext"
        Map<String, String> imagePathMap = new HashMap<>();
        long totalExtracted = 0L;
        int entryCount = 0;

        try (InputStream in = zipFile.getInputStream();
             ZipInputStream zis = new ZipInputStream(in)) {

            Files.createDirectories(Paths.get(uploadsDir));
            ZipEntry entry;

            while ((entry = zis.getNextEntry()) != null) {
                if (++entryCount > MAX_ENTRIES) {
                    throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,
                            "Bundle has too many files (max " + MAX_ENTRIES + ")");
                }
                String name = entry.getName();

                // Path-traversal / absolute-path guard
                if (name.contains("..") || name.startsWith("/") || name.contains("\\")) {
                    warnings.add("Skipped unsafe path: " + name);
                    zis.closeEntry();
                    continue;
                }
                if (entry.isDirectory()) { zis.closeEntry(); continue; }

                // Skip macOS metadata noise
                if (name.startsWith("__MACOSX/") || name.endsWith(".DS_Store")) {
                    zis.closeEntry(); continue;
                }

                // Normalize: strip any leading "./"
                String normalized = name.startsWith("./") ? name.substring(2) : name;

                if (normalized.equalsIgnoreCase("questions.json")) {
                    jsonBytes = readEntryBounded(zis, MAX_JSON_BYTES, "questions.json");
                    totalExtracted += jsonBytes.length;

                } else if (isUnderImagesDir(normalized)) {
                    String ext = extOf(normalized);
                    if (!ALLOWED_IMAGE_EXTS.contains(ext)) {
                        warnings.add("Skipped non-image file in images/: " + normalized);
                        zis.closeEntry();
                        continue;
                    }

                    byte[] imgBytes = readEntryBounded(zis, MAX_PER_FILE_BYTES, normalized);
                    totalExtracted += imgBytes.length;
                    if (totalExtracted > MAX_TOTAL_EXTRACTED) {
                        throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,
                                "Bundle exceeds 100 MB extracted limit");
                    }

                    // Write to uploads/ with a UUID name
                    String filename = UUID.randomUUID().toString().replace("-", "") + "." + ext;
                    Path target = Paths.get(uploadsDir, filename);
                    Files.write(target, imgBytes);

                    String servedPath = "/uploads/" + filename;
                    // Index by both forms so the JSON can reference either "images/x.png" or "x.png" directly
                    imagePathMap.put(normalized, servedPath);
                    imagePathMap.put(Paths.get(normalized).getFileName().toString(), servedPath);

                } else {
                    warnings.add("Ignored unexpected entry: " + normalized);
                }

                zis.closeEntry();
            }
        } catch (ResponseStatusException e) {
            throw e;
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Could not read ZIP: " + e.getMessage());
        }

        if (jsonBytes == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Bundle is missing questions.json at the top level");
        }

        // --- Phase 2: Parse JSON, rewrite image paths ---
        JsonNode root;
        try {
            root = objectMapper.readTree(jsonBytes);
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "questions.json is not valid JSON: " + e.getMessage());
        }

        List<String> rewriteWarnings = new ArrayList<>();
        rewriteImagePaths(root, imagePathMap, rewriteWarnings);
        warnings.addAll(rewriteWarnings);

        // --- Phase 3: Hand off to the existing import service ---
        QuestionImportDto dto;
        try {
            dto = objectMapper.treeToValue(root, QuestionImportDto.class);
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "JSON didn't match the expected schema: " + e.getMessage());
        }

        int imported = importService.importBatch(dto, username);
        return new BundleImportResult(imported, dto.category(), imagePathMap.size() / 2, warnings);
    }

    // =====================================================================
    // Helpers
    // =====================================================================

    private boolean isUnderImagesDir(String path) {
        return path.startsWith("images/") || path.equals("images");
    }

    private String extOf(String filename) {
        int dot = filename.lastIndexOf('.');
        if (dot < 0 || dot >= filename.length() - 1) return "";
        String e = filename.substring(dot + 1).toLowerCase();
        return e.equals("jpeg") ? "jpg" : e;
    }

    /** Reads an entry's bytes while enforcing a per-file cap. */
    private byte[] readEntryBounded(ZipInputStream zis, long maxBytes, String entryName) throws IOException {
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        byte[] chunk = new byte[16 * 1024];
        long total = 0L;
        int n;
        while ((n = zis.read(chunk)) > 0) {
            total += n;
            if (total > maxBytes) {
                throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,
                        "Entry " + entryName + " exceeds its size limit (" + maxBytes + " bytes)");
            }
            buf.write(chunk, 0, n);
        }
        return buf.toByteArray();
    }

    /**
     * Walks the parsed JSON tree and swaps any imageUrl / images[] entry that matches
     * a packaged image path. Collects warnings for unresolved references.
     */
    private void rewriteImagePaths(JsonNode root, Map<String, String> imagePathMap, List<String> warnings) {
        if (root == null || !root.isObject()) return;
        JsonNode questions = root.get("questions");
        if (questions == null || !questions.isArray()) return;

        for (JsonNode q : questions) {
            if (!q.isObject()) continue;
            ObjectNode qObj = (ObjectNode) q;

            // Single imageUrl
            rewriteOneField(qObj, "imageUrl", imagePathMap, warnings);

            // images[] array
            JsonNode imagesNode = qObj.get("images");
            if (imagesNode != null && imagesNode.isArray()) {
                ArrayNode arr = (ArrayNode) imagesNode;
                for (int i = 0; i < arr.size(); i++) {
                    String val = arr.get(i).asText(null);
                    if (val != null) {
                        String mapped = resolve(val, imagePathMap, warnings);
                        if (mapped != null) arr.set(i, arr.textNode(mapped));
                    }
                }
            }

            // choices[].imageUrl
            JsonNode choices = qObj.get("choices");
            if (choices != null && choices.isArray()) {
                for (JsonNode c : choices) {
                    if (c.isObject()) rewriteOneField((ObjectNode) c, "imageUrl", imagePathMap, warnings);
                }
            }
        }
    }

    private void rewriteOneField(ObjectNode obj, String field, Map<String, String> map, List<String> warnings) {
        JsonNode v = obj.get(field);
        if (v == null || !v.isTextual()) return;
        String mapped = resolve(v.asText(), map, warnings);
        if (mapped != null) obj.put(field, mapped);
    }

    /** If the value points to a file inside the bundle, return its saved /uploads path. Otherwise return the value unchanged (or null to skip). */
    private String resolve(String value, Map<String, String> map, List<String> warnings) {
        if (value == null || value.isBlank()) return null;
        // Already an external URL or /uploads path — leave as-is
        if (value.startsWith("/uploads/") || value.startsWith("http://") || value.startsWith("https://")) {
            return null;
        }
        String normalized = value.startsWith("./") ? value.substring(2) : value;
        String mapped = map.get(normalized);
        if (mapped == null) {
            // Try basename
            String basename = Paths.get(normalized).getFileName().toString();
            mapped = map.get(basename);
        }
        if (mapped == null) {
            warnings.add("Image reference not found in bundle: " + value);
            return null;
        }
        return mapped;
    }
}
