-- =============================================================================
-- MIGRACIÓN INCREMENTAL: GALERÍA DE IMÁGENES POR SERVICIO (1 A 5 FOTOS)
-- =============================================================================
CREATE TABLE IF NOT EXISTS servicio_imagenes (
    id_servicio BIGINT NOT NULL,
    orden INT NOT NULL,
    imagen_url VARCHAR(500) NOT NULL,
    PRIMARY KEY (id_servicio, orden),
    CONSTRAINT fk_servicio_imagenes_servicio FOREIGN KEY (id_servicio)
        REFERENCES servicios (id_servicio) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_servicio_imagenes_servicio
    ON servicio_imagenes (id_servicio, orden);
