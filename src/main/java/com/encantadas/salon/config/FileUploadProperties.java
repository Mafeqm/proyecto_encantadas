package com.encantadas.salon.config;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Propiedades tipadas para el almacenamiento local de fotografías del portafolio de servicios.
 */
@Getter
@Setter
@Validated
@ConfigurationProperties(prefix = "app.upload")
public class FileUploadProperties {

    @NotBlank
    private String dir = "./uploads/servicios";

    @NotBlank
    private String publicPath = "/uploads/servicios";

    @Min(1024)
    private long maxFileSizeBytes = 5L * 1024L * 1024L; // 5 MB
}
