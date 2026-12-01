package com.encantadas.salon.whatsapp.client;

import com.encantadas.salon.whatsapp.dto.WhatsAppSendResult;

/**
 * Contrato desacoplado para el envío de notificaciones por WhatsApp.
 * Permite intercambiar proveedores (Meta Cloud API, Twilio, Mock/Sandbox) sin afectar la lógica de negocio.
 */
public interface WhatsAppNotificationClient {

    WhatsAppSendResult sendTextMessage(String toPhone, String messageBody);

    WhatsAppSendResult sendInteractiveConfirmation(
            String toPhone,
            String messageBody,
            String confirmButtonId,
            String confirmLabel,
            String cancelButtonId,
            String cancelLabel);
}
