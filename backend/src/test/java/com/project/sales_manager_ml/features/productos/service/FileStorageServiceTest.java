package com.project.sales_manager_ml.features.productos.service;

import com.project.sales_manager_ml.shared.exception.BadRequestException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;

class FileStorageServiceTest {

    @TempDir
    Path tempDir;

    @Test
    void guardaYEliminaImagenPngValida() {
        FileStorageService service = new FileStorageService(tempDir.toString());
        byte[] pngBytes = new byte[]{
                (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
                0x00, 0x00, 0x00, 0x0D
        };
        MockMultipartFile file = new MockMultipartFile("file", "camisa.png", "image/png", pngBytes);

        String savedName = service.guardarImagen(file, "Camisa Azul!");

        assertTrue(savedName.startsWith("camisa_azul-"));
        assertTrue(savedName.endsWith(".png"));
        assertTrue(Files.exists(tempDir.resolve(savedName)));

        service.eliminarImagen(savedName);
        assertFalse(Files.exists(tempDir.resolve(savedName)));
    }

    @Test
    void rechazaArchivoConMagicBytesFalsosOMimeInvalido() {
        FileStorageService service = new FileStorageService(tempDir.toString());

        MockMultipartFile textMime = new MockMultipartFile(
                "file", "hack.txt", "text/plain", "hello".getBytes()
        );
        assertThrows(BadRequestException.class, () -> service.guardarImagen(textMime, "camisa"));

        MockMultipartFile fakePng = new MockMultipartFile(
                "file", "fake.png", "image/png", "NOT_A_PNG_FILE".getBytes()
        );
        assertThrows(BadRequestException.class, () -> service.guardarImagen(fakePng, "camisa"));
    }

    @Test
    void bloqueaPathTraversalEnEliminacion() {
        FileStorageService service = new FileStorageService(tempDir.toString());

        assertThrows(BadRequestException.class, () -> service.eliminarImagen("../secreto.png"));
        assertThrows(BadRequestException.class, () -> service.eliminarImagen("sub/archivo.png"));
    }
}
