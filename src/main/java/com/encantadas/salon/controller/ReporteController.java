package com.encantadas.salon.controller;

import com.encantadas.salon.dto.ReporteFinancieroResponseDTO;
import com.encantadas.salon.service.ReporteService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/reportes")
@RequiredArgsConstructor
public class ReporteController {

    private final ReporteService reporteService;

    /**
     * GET /api/reportes/finanzas?fechaInicio=YYYY-MM-DD&fechaFin=YYYY-MM-DD&estilistaId=(opcional)
     * Protegido estrictamente para el rol ADMIN.
     */
    @GetMapping("/finanzas")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ReporteFinancieroResponseDTO> obtenerReporteFinanzas(
            @RequestParam("fechaInicio") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fechaInicio,
            @RequestParam("fechaFin") @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fechaFin,
            @RequestParam(value = "estilistaId", required = false) Long estilistaId) {

        ReporteFinancieroResponseDTO reporte = reporteService.obtenerReporteFinanciero(
                fechaInicio, fechaFin, estilistaId
        );
        return ResponseEntity.ok(reporte);
    }
}
