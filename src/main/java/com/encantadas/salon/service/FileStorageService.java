package com.encantadas.salon.service;

import com.encantadas.salon.config.FileUploadProperties;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.*;
import java.util.*;

/**
 * Servicio de almacenamiento local en disco para las fotografías de servicios (1 a 5 por servicio).
 * Valida tipo MIME, tamaño máximo, genera nombres UUID y limpia archivos huérfanos.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class FileStorageService {

    public static final int MIN_FOTOS_POR_SERVICIO = 1;
    public static final int MAX_FOTOS_POR_SERVICIO = 5;

    private static final Map<String, String> MIME_TO_EXTENSION = Map.of(
            "image/jpeg", ".jpg",
            "image/png", ".png",
            "image/webp", ".webp"
    );

    private final FileUploadProperties properties;
    private Path rootLocation;

    @PostConstruct
    public void init() {
        this.rootLocation = Paths.get(properties.getDir()).toAbsolutePath().normalize();
        try {
            Files.createDirectories(this.rootLocation);
            log.info("Directorio de carga de servicios listo en: {}", this.rootLocation);
        } catch (IOException ex) {
            throw new IllegalStateException("No se pudo inicializar el directorio de almacenamiento local.", ex);
        }
    }

    /**
     * Valida la cantidad total de imágenes (1 a 5) y los archivos entrantes antes de guardar en disco.
     */
    public void validarRangoFotos(int cantidadTotal) {
        if (cantidadTotal < MIN_FOTOS_POR_SERVICIO) {
            throw new IllegalArgumentException("Cada servicio debe contar con al menos 1 fotografía.");
        }
        if (cantidadTotal > MAX_FOTOS_POR_SERVICIO) {
            throw new IllegalArgumentException("Un servicio no puede superar el máximo de 5 fotografías.");
        }
    }

    /**
     * Valida y guarda una lista de archivos MultipartFile en el disco local, retornando sus URLs públicas.
     */
    public List<String> storeFiles(List<MultipartFile> files) {
        if (files == null || files.isEmpty()) {
            return List.of();
        }

        List<String> storedUrls = new ArrayList<>();
        try {
            for (MultipartFile file : files) {
                if (file == null || file.isEmpty()) {
                    throw new IllegalArgumentException("No se permiten archivos de imagen vacíos.");
                }
                storedUrls.add(storeSingleFile(file));
            }
            return storedUrls;
        } catch (RuntimeException ex) {
            // Limpieza ante cualquier fallo parcial en el lote
            deleteFiles(storedUrls);
            throw ex;
        }
    }

    private String storeSingleFile(MultipartFile file) {
        String contentType = file.getContentType();
        if (contentType == null || !MIME_TO_EXTENSION.containsKey(contentType.toLowerCase(Locale.ROOT))) {
            throw new IllegalArgumentException(
                    "Formato de imagen no permitido. Solo se aceptan JPEG, PNG o WEBP."
            );
        }

        if (file.getSize() > properties.getMaxFileSizeBytes()) {
            throw new IllegalArgumentException(
                    "La imagen '" + file.getOriginalFilename() + "' supera el tamaño máximo permitido de 5 MB."
            );
        }

        String extension = MIME_TO_EXTENSION.get(contentType.toLowerCase(Locale.ROOT));
        String filename = UUID.randomUUID() + extension;
        Path destination = this.rootLocation.resolve(filename).normalize();

        if (!destination.startsWith(this.rootLocation)) {
            throw new SecurityException("Ruta de destino inválida fuera del directorio de carga.");
        }

        try (InputStream inputStream = file.getInputStream()) {
            Files.copy(inputStream, destination, StandardCopyOption.REPLACE_EXISTING);
            String basePath = properties.getPublicPath();
            if (!basePath.startsWith("/")) {
                basePath = "/" + basePath;
            }
            if (basePath.endsWith("/")) {
                basePath = basePath.substring(0, basePath.length() - 1);
            }
            return basePath + "/" + filename;
        } catch (IOException ex) {
            throw new IllegalStateException("Error guardando el archivo '" + file.getOriginalFilename() + "'.", ex);
        }
    }

    /**
     * Elimina del disco local los archivos cuyas URLs corresponden al almacenamiento local del servidor.
     */
    public void deleteFiles(Collection<String> urls) {
        if (urls == null || urls.isEmpty()) {
            return;
        }
        for (String url : urls) {
            deleteSingleFileByUrl(url);
        }
    }

    private void deleteSingleFileByUrl(String url) {
        if (url == null || url.isBlank()) {
            return;
        }

        String publicPath = properties.getPublicPath();
        int idx = url.indexOf(publicPath);
        if (idx < 0) {
            // URL externa (no pertenece al disco local)
            return;
        }

        String filename = url.substring(idx + publicPath.length());
        if (filename.startsWith("/")) {
            filename = filename.substring(1);
        }
        if (filename.isBlank() || filename.contains("/") || filename.contains("\\")) {
            return;
        }

        Path target = this.rootLocation.resolve(filename).normalize();
        if (!target.startsWith(this.rootLocation)) {
            return;
        }

        try {
            if (Files.deleteIfExists(target)) {
                log.info("Archivo huérfano eliminado del disco: {}", target.getFileName());
            }
        } catch (IOException ex) {
            log.warn("No se pudo eliminar el archivo {}: {}", target.getFileName(), ex.getMessage());
        }
    }
}
