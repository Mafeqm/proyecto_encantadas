package com.encantadas.salon.model.enums;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

public enum CategoriaServicio {
    UNAS("Uñas"),
    CEJAS_Y_ROSTRO("Cejas y Rostro"),
    PESTANAS("Pestañas");

    private final String descripcion;

    CategoriaServicio(String descripcion) {
        this.descripcion = descripcion;
    }

    @JsonValue
    public String getDescripcion() {
        return descripcion;
    }

    @JsonCreator
    public static CategoriaServicio fromValue(String value) {
        if (value == null) {
            return null;
        }
        for (CategoriaServicio categoria : values()) {
            if (categoria.descripcion.equalsIgnoreCase(value) || categoria.name().equalsIgnoreCase(value)) {
                return categoria;
            }
        }
        throw new IllegalArgumentException("Categoría de servicio inválida: " + value);
    }
}
