package com.encantadas.salon.controller;

import com.encantadas.salon.dto.ServicioRequestDTO;
import com.encantadas.salon.dto.ServicioResponseDTO;
import com.encantadas.salon.service.ServicioService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/**
 * Controlador REST para el catálogo y portafolio fotográfico de servicios de Encantadas.
 */
@RestController
@RequestMapping("/api/servicios")
@RequiredArgsConstructor
public class ServicioController {

    private final ServicioService servicioService;

    /**
     * GET /api/servicios (Público): Lista servicios activos con su galería ordenada de URLs.
     */
    @GetMapping
    public ResponseEntity<List<ServicioResponseDTO>> listarServicios() {
        return ResponseEntity.ok(servicioService.listarServiciosActivos());
    }

    /**
     * GET /api/servicios/{id} (Público): Obtiene el detalle y galería de un servicio.
     */
    @GetMapping("/{id}")
    public ResponseEntity<ServicioResponseDTO> obtenerServicio(@PathVariable Long id) {
        return ResponseEntity.ok(servicioService.obtenerPorId(id));
    }

    /**
     * POST /api/servicios (ADMIN): Crea un servicio con 1 a 5 fotografías (multipart/form-data).
     */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ServicioResponseDTO> crearServicio(
            @RequestPart("servicio") @Valid ServicioRequestDTO requestDTO,
            @RequestPart(value = "files", required = false) List<MultipartFile> files) {

        ServicioResponseDTO creado = servicioService.crearServicio(requestDTO, files);
        return ResponseEntity.status(HttpStatus.CREATED).body(creado);
    }

    /**
     * PUT /api/servicios/{id} (ADMIN): Actualiza datos y galería (1 a 5 fotos),
     * reordenando/conservando URLs existentes y limpiando archivos huérfanos.
     */
    @PutMapping(value = "/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ServicioResponseDTO> actualizarServicio(
            @PathVariable Long id,
            @RequestPart("servicio") @Valid ServicioRequestDTO requestDTO,
            @RequestPart(value = "files", required = false) List<MultipartFile> files) {

        ServicioResponseDTO actualizado = servicioService.actualizarServicio(id, requestDTO, files);
        return ResponseEntity.ok(actualizado);
    }

    /**
     * DELETE /api/servicios/{id} (ADMIN): Elimina el servicio y sus archivos locales asociados.
     */
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> eliminarServicio(@PathVariable Long id) {
        servicioService.eliminarServicio(id);
        return ResponseEntity.noContent().build();
    }
}
