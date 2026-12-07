package com.project.sales_manager_ml.features.productos.service;

import com.project.sales_manager_ml.shared.exception.BadRequestException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Service
public class FileStorageService {

    private static final long MAX_FILE_SIZE_BYTES = 5L * 1024L * 1024L;
    private static final Map<String, String> ALLOWED_MIME_TO_EXT = Map.of(
            "image/png", ".png",
            "image/jpeg", ".jpg",
            "image/webp", ".webp"
    );

    private final Path rootPath;

    public FileStorageService(@Value("${app.storage.upload-dir:uploads/images}") String uploadDir) {
        this.rootPath = Paths.get(uploadDir).toAbsolutePath().normalize();
    }

    public String guardarImagen(MultipartFile file, String nombreBase) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("El archivo de imagen es obligatorio y no puede estar vacío");
        }
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new BadRequestException("La imagen supera el límite máximo permitido de 5 MB");
        }

        String contentType = file.getContentType();
        if (contentType == null || !ALLOWED_MIME_TO_EXT.containsKey(contentType.toLowerCase())) {
            throw new BadRequestException("Formato de imagen no permitido. Usa PNG, JPEG o WebP");
        }

        final byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new BadRequestException("No se pudo leer el contenido de la imagen");
        }

        String detectedExt = detectExtensionByMagicBytes(bytes);
        if (detectedExt == null) {
            throw new BadRequestException("El archivo no corresponde a una imagen PNG, JPEG o WebP válida");
        }

        String slug = sanitizeSlug(nombreBase);
        String uniqueSuffix = UUID.randomUUID().toString().substring(0, 8);
        String filename = slug + "-" + uniqueSuffix + detectedExt;

        Path target = rootPath.resolve(filename).normalize();
        if (!target.startsWith(rootPath)) {
            throw new BadRequestException("Ruta de almacenamiento inválida");
        }

        try {
            Files.createDirectories(rootPath);
            Files.write(target, bytes);
            return filename;
        } catch (IOException ex) {
            throw new IllegalStateException("No se pudo guardar la imagen en disco", ex);
        }
    }

    public void eliminarImagen(String filename) {
        if (filename == null || filename.isBlank()) {
            return;
        }
        if (filename.contains("/") || filename.contains("\\") || filename.contains("..")) {
            throw new BadRequestException("Nombre de archivo inválido");
        }
        Path target = rootPath.resolve(filename).normalize();
        if (!target.startsWith(rootPath) || !target.getParent().equals(rootPath)) {
            throw new BadRequestException("Ruta de archivo fuera del directorio permitido");
        }
        try {
            Files.deleteIfExists(target);
        } catch (IOException ex) {
            log.warn("No se pudo eliminar el archivo de imagen {}", filename, ex);
        }
    }

    private static String sanitizeSlug(String raw) {
        if (raw == null || raw.isBlank()) {
            return "producto";
        }
        String clean = raw.trim()
                .toLowerCase()
                .replace(" ", "_")
                .replaceAll("[^a-z0-9_\\-]", "");
        return clean.isBlank() ? "producto" : clean.substring(0, Math.min(clean.length(), 40));
    }

    private static String detectExtensionByMagicBytes(byte[] bytes) {
        if (bytes.length >= 8
                && (bytes[0] & 0xFF) == 0x89
                && bytes[1] == 0x50
                && bytes[2] == 0x4E
                && bytes[3] == 0x47
                && bytes[4] == 0x0D
                && bytes[5] == 0x0A
                && bytes[6] == 0x1A
                && bytes[7] == 0x0A) {
            return ".png";
        }
        if (bytes.length >= 3
                && (bytes[0] & 0xFF) == 0xFF
                && (bytes[1] & 0xFF) == 0xD8
                && (bytes[2] & 0xFF) == 0xFF) {
            return ".jpg";
        }
        if (bytes.length >= 12) {
            String riff = new String(bytes, 0, 4, StandardCharsets.US_ASCII);
            String webp = new String(bytes, 8, 4, StandardCharsets.US_ASCII);
            if ("RIFF".equals(riff) && "WEBP".equals(webp)) {
                return ".webp";
            }
        }
        return null;
    }
}
