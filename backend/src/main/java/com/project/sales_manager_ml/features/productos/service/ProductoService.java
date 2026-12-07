package com.project.sales_manager_ml.features.productos.service;

import com.project.sales_manager_ml.features.productos.dto.ProductoRequest;
import com.project.sales_manager_ml.features.productos.dto.ProductoResponse;
import com.project.sales_manager_ml.features.productos.model.ProductoEntity;
import com.project.sales_manager_ml.features.productos.repository.ProductoRepository;
import com.project.sales_manager_ml.features.proveedores.model.ProveedorEntity;
import com.project.sales_manager_ml.features.proveedores.repository.ProveedorRepository;
import com.project.sales_manager_ml.shared.exception.BusinessConflictException;
import com.project.sales_manager_ml.shared.exception.ResourceNotFoundException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.UUID;

@Service
@Transactional(readOnly = true)
public class ProductoService {

    private final ProductoRepository productoRepository;
    private final ProveedorRepository proveedorRepository;
    private final FileStorageService fileStorageService;
    private final String publicBaseUrl;

    public ProductoService(
            ProductoRepository productoRepository,
            ProveedorRepository proveedorRepository,
            FileStorageService fileStorageService,
            @Value("${app.storage.public-base-url:http://localhost:8080}") String publicBaseUrl) {
        this.productoRepository = productoRepository;
        this.proveedorRepository = proveedorRepository;
        this.fileStorageService = fileStorageService;
        this.publicBaseUrl = publicBaseUrl.endsWith("/")
                ? publicBaseUrl.substring(0, publicBaseUrl.length() - 1)
                : publicBaseUrl;
    }

    public List<ProductoResponse> listar(String q, String tipo, Boolean stockBajo, boolean soloActivos) {
        String cleanQ = (q != null && !q.isBlank()) ? q.trim() : null;
        String cleanTipo = (tipo != null && !tipo.isBlank()) ? tipo.trim() : null;
        boolean filterStockBajo = Boolean.TRUE.equals(stockBajo);

        return productoRepository.searchWithFilters(cleanQ, cleanTipo, filterStockBajo, soloActivos)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public ProductoResponse obtenerPorId(Long id) {
        ProductoEntity producto = productoRepository.findByIdWithProveedor(id)
                .orElseThrow(() -> new ResourceNotFoundException("Producto no encontrado con ID: " + id));
        return toResponse(producto);
    }

    @Transactional
    public ProductoResponse crear(ProductoRequest request, MultipartFile file) {
        String sku = resolveSku(request.sku());
        if (productoRepository.existsBySkuIgnoreCase(sku)) {
            throw new BusinessConflictException("Ya existe un producto con el SKU: " + sku);
        }

        ProveedorEntity proveedor = resolveProveedor(request.idProveedor());
        String filename = (file != null && !file.isEmpty())
                ? fileStorageService.guardarImagen(file, request.nombre())
                : "";

        try {
            ProductoEntity entity = ProductoEntity.builder()
                    .sku(sku)
                    .imgPrenda(filename)
                    .nombre(request.nombre().trim())
                    .color(request.color().trim())
                    .descripcion(request.descripcion() != null ? request.descripcion().trim() : null)
                    .precio(request.precio())
                    .pIva(request.pIva())
                    .stock(request.stock())
                    .stockMinimo(request.stockMinimo() != null ? request.stockMinimo() : 5)
                    .tipo(request.tipo().trim())
                    .talla(request.talla().trim().toUpperCase())
                    .activo(true)
                    .proveedor(proveedor)
                    .build();

            return toResponse(productoRepository.save(entity));
        } catch (RuntimeException ex) {
            if (!filename.isBlank()) {
                fileStorageService.eliminarImagen(filename);
            }
            throw ex;
        }
    }

    @Transactional
    public ProductoResponse actualizar(Long id, ProductoRequest request, MultipartFile file) {
        ProductoEntity producto = productoRepository.findByIdWithProveedor(id)
                .orElseThrow(() -> new ResourceNotFoundException("Producto no encontrado con ID: " + id));

        String sku = (request.sku() != null && !request.sku().isBlank())
                ? request.sku().trim().toUpperCase()
                : producto.getSku();
        if (productoRepository.existsBySkuIgnoreCaseAndIdNot(sku, id)) {
            throw new BusinessConflictException("Otro producto ya utiliza el SKU: " + sku);
        }

        ProveedorEntity proveedor = resolveProveedor(request.idProveedor());
        String previousImage = producto.getImgPrenda();
        String newImage = null;

        if (file != null && !file.isEmpty()) {
            newImage = fileStorageService.guardarImagen(file, request.nombre());
            producto.setImgPrenda(newImage);
        }

        try {
            producto.setSku(sku);
            producto.setNombre(request.nombre().trim());
            producto.setColor(request.color().trim());
            producto.setDescripcion(request.descripcion() != null ? request.descripcion().trim() : null);
            producto.setPrecio(request.precio());
            producto.setPIva(request.pIva());
            producto.setStock(request.stock());
            if (request.stockMinimo() != null) {
                producto.setStockMinimo(request.stockMinimo());
            }
            producto.setTipo(request.tipo().trim());
            producto.setTalla(request.talla().trim().toUpperCase());
            producto.setProveedor(proveedor);

            ProductoResponse saved = toResponse(productoRepository.save(producto));
            if (newImage != null && previousImage != null && !previousImage.equals(newImage)) {
                fileStorageService.eliminarImagen(previousImage);
            }
            return saved;
        } catch (RuntimeException ex) {
            if (newImage != null) {
                fileStorageService.eliminarImagen(newImage);
            }
            throw ex;
        }
    }

    @Transactional
    public void eliminar(Long id) {
        ProductoEntity producto = productoRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Producto no encontrado con ID: " + id));
        producto.setActivo(false);
        productoRepository.save(producto);
    }

    public ProductoResponse toResponse(ProductoEntity p) {
        String imgUrl = (p.getImgPrenda() != null && !p.getImgPrenda().isBlank())
                ? publicBaseUrl + "/uploads/images/" + p.getImgPrenda()
                : null;
        Long idProveedor = p.getProveedor() != null ? p.getProveedor().getId() : null;
        String nombreProveedor = p.getProveedor() != null ? p.getProveedor().getNombreEmpresa() : null;
        boolean stockBajo = p.getStock() != null && p.getStockMinimo() != null && p.getStock() <= p.getStockMinimo();

        return new ProductoResponse(
                p.getId(),
                p.getSku(),
                p.getNombre(),
                p.getColor(),
                p.getDescripcion(),
                p.getPrecio(),
                p.getPIva(),
                p.getPrecioFinal(),
                p.getStock(),
                p.getStockMinimo(),
                stockBajo,
                p.getTipo(),
                p.getTalla(),
                p.getImgPrenda(),
                imgUrl,
                idProveedor,
                nombreProveedor,
                p.isActivo(),
                p.getCreatedAt()
        );
    }

    private ProveedorEntity resolveProveedor(Long idProveedor) {
        if (idProveedor == null) {
            return null;
        }
        return proveedorRepository.findById(idProveedor)
                .orElseThrow(() -> new ResourceNotFoundException("Proveedor no encontrado con ID: " + idProveedor));
    }

    private static String resolveSku(String rawSku) {
        if (rawSku != null && !rawSku.isBlank()) {
            return rawSku.trim().toUpperCase();
        }
        return "TAZ-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    }
}
