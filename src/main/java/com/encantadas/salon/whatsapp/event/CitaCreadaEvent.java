package com.encantadas.salon.whatsapp.event;

/**
 * Evento de dominio publicado tras confirmar en PostgreSQL la creación de una cita,
 * para disparar la notificación inmediata por WhatsApp fuera de la transacción principal.
 */
public record CitaCreadaEvent(Long idCita) {
}
