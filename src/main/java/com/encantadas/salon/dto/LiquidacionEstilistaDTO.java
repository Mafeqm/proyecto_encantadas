package com.encantadas.salon.dto;

import lombok.*;
import java.math.BigDecimal;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LiquidacionEstilistaDTO {
    private Long estilistaId;
    private String nombre;
    private String avatarUrl;
    private int cantidadServiciosNormales;
    private int cantidadServiciosPromo;
    private int totalServiciosCompletados;
    private BigDecimal totalFacturado;
    private BigDecimal comisionAPagar;
    private BigDecimal gananciaSalon;
    private List<DetalleCitaFinanzaDTO> detallesCitas;
}
