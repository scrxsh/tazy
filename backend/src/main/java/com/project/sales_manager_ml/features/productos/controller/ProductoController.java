package com.project.sales_manager_ml.features.productos.controller;

import com.project.sales_manager_ml.features.productos.dto.ProductoRequest;
import com.project.sales_manager_ml.features.productos.dto.ProductoResponse;
import com.project.sales_manager_ml.features.productos.service.ProductoService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/v1/productos")
@RequiredArgsConstructor
public class ProductoController {

    private final ProductoService productoService;

    @GetMapping
    @PreAuthorize("permitAll()")
    public List<ProductoResponse> listar(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String tipo,
            @RequestParam(required = false) Boolean stockBajo,
            @RequestParam(defaultValue = "true") boolean soloActivos) {
        return productoService.listar(q, tipo, stockBajo, soloActivos);
    }

    @GetMapping("/{id}")
    @PreAuthorize("permitAll()")
    public ProductoResponse obtenerPorId(@PathVariable Long id) {
        return productoService.obtenerPorId(id);
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'ALMACEN', 'VENDEDOR')")
    public ResponseEntity<ProductoResponse> crear(
            @Valid @RequestPart("producto") ProductoRequest producto,
            @RequestPart(value = "file", required = false) MultipartFile file) {
        return ResponseEntity.status(HttpStatus.CREATED).body(productoService.crear(producto, file));
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'ALMACEN', 'VENDEDOR')")
    public ResponseEntity<ProductoResponse> crearSinImagen(@Valid @RequestBody ProductoRequest producto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(productoService.crear(producto, null));
    }

    @PutMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'ALMACEN', 'VENDEDOR')")
    public ProductoResponse actualizar(
            @PathVariable Long id,
            @Valid @RequestPart("producto") ProductoRequest producto,
            @RequestPart(value = "file", required = false) MultipartFile file) {
        return productoService.actualizar(id, producto, file);
    }

    @PutMapping(value = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN', 'ALMACEN', 'VENDEDOR')")
    public ProductoResponse actualizarSinImagen(
            @PathVariable Long id,
            @Valid @RequestBody ProductoRequest producto) {
        return productoService.actualizar(id, producto, null);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'ALMACEN', 'VENDEDOR')")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        productoService.eliminar(id);
        return ResponseEntity.noContent().build();
    }
}
