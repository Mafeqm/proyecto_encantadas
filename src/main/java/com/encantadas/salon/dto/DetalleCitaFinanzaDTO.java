package com.encantadas.salon.dto;

import lombok.*;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DetalleCitaFinanzaDTO {
    private Long citaId;
    private OffsetDateTime fechaHoraInicio;
    private String nombreClienta;
    private String nombreServicio;
    private BigDecimal valorFinal;
    private boolean enPromocion;
    private Integer porcentajeComision; // 45 o 50
    private BigDecimal comisionEstilista;
    private BigDecimal gananciaSalon;
}
