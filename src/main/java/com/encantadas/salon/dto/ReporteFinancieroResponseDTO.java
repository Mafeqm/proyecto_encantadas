package com.encantadas.salon.dto;

import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReporteFinancieroResponseDTO {
    private LocalDate fechaInicio;
    private LocalDate fechaFin;
    private BigDecimal ingresosTotales;
    private BigDecimal comisionesTotalesAPagar;
    private BigDecimal gananciaNetaSalon;
    private int totalCitasCompletadas;
    private int totalCitasCanceladasPorRetraso;
    private List<LiquidacionEstilistaDTO> liquidacionesPorEstilista;
}
