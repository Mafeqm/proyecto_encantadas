package com.encantadas.salon.dto;

import com.encantadas.salon.model.enums.CategoriaServicio;
import com.encantadas.salon.model.enums.TipoAplicacion;
import lombok.*;

import java.math.BigDecimal;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ServicioResponseDTO {
    private Long id;
    private CategoriaServicio categoria;
    private String nombreServicio;
    private TipoAplicacion tipoAplicacion;
    private BigDecimal precio;
    private Integer duracionMinutos;
    private Boolean activo;
    private List<String> imagenesUrls;
    private String imagenPrincipalUrl;
}
