package com.encantadas.salon.dto;

import com.encantadas.salon.model.enums.CategoriaServicio;
import com.encantadas.salon.model.enums.TipoAplicacion;
import jakarta.validation.constraints.*;
import lombok.*;

import java.math.BigDecimal;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ServicioRequestDTO {

    @NotNull(message = "La categoría del servicio es obligatoria")
    private CategoriaServicio categoria;

    @NotBlank(message = "El nombre del servicio es obligatorio")
    @Size(max = 120, message = "El nombre del servicio no puede superar 120 caracteres")
    private String nombreServicio;

    @NotNull(message = "El tipo de aplicación es obligatorio")
    private TipoAplicacion tipoAplicacion;

    @NotNull(message = "El precio es obligatorio")
    @PositiveOrZero(message = "El precio debe ser mayor o igual a cero")
    private BigDecimal precio;

    @NotNull(message = "La duración en minutos es obligatoria")
    @Positive(message = "La duración debe ser mayor a cero")
    private Integer duracionMinutos;

    /**
     * Lista ordenada opcional de URLs existentes que se conservan al editar.
     */
    private List<String> imagenesExistentes;

    /**
     * Lista ordenada opcional que combina URLs existentes y marcadores "NEW:{indice}"
     * para respetar el orden elegido (incluyendo qué foto queda en posición 0 como principal).
     */
    private List<String> imagenesOrden;
}
