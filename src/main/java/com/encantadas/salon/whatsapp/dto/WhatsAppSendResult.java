package com.encantadas.salon.whatsapp.dto;

/**
 * Resultado tipado de un intento de envío hacia la pasarela de WhatsApp.
 */
public record WhatsAppSendResult(
        boolean success,
        String externalMessageId,
        String errorDetail
) {
    public static WhatsAppSendResult ok(String messageId) {
        return new WhatsAppSendResult(true, messageId, null);
    }

    public static WhatsAppSendResult dryRun(String phone) {
        return new WhatsAppSendResult(true, "dry-run-" + phone, null);
    }

    public static WhatsAppSendResult failed(String detail) {
        return new WhatsAppSendResult(false, null, detail);
    }
}
