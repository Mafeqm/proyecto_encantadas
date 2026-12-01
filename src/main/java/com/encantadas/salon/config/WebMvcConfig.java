package com.encantadas.salon.config;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Path;
import java.nio.file.Paths;

/**
 * Expone el directorio local de imágenes (/uploads/servicios/**) como recurso estático público.
 */
@Configuration
@RequiredArgsConstructor
public class WebMvcConfig implements WebMvcConfigurer {

    private final FileUploadProperties uploadProperties;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        Path uploadDir = Paths.get(uploadProperties.getDir()).toAbsolutePath().normalize();
        String locationUri = uploadDir.toUri().toString();
        if (!locationUri.endsWith("/")) {
            locationUri += "/";
        }

        String pattern = uploadProperties.getPublicPath();
        if (!pattern.endsWith("/**")) {
            pattern = pattern.endsWith("/") ? pattern + "**" : pattern + "/**";
        }

        registry.addResourceHandler(pattern)
                .addResourceLocations(locationUri)
                .setCachePeriod(3600);
    }
}
