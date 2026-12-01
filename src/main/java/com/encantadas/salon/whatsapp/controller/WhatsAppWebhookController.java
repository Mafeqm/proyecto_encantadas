package com.encantadas.salon.whatsapp.controller;

import com.encantadas.salon.config.WhatsAppProperties;
import com.encantadas.salon.whatsapp.dto.WhatsAppWebhookPayloadDTO;
import com.encantadas.salon.whatsapp.service.WhatsAppNotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Controlador público para la integración bidireccional con WhatsApp Cloud API (Meta).
 * - GET: Verificación inicial del Webhook en Meta Developer Portal.
 * - POST: Recepción de mensajes entrantes y confirmaciones/cancelaciones de clientas.
 */
@Slf4j
@RestController
@RequestMapping("/api/webhooks/whatsapp")
@RequiredArgsConstructor
public class WhatsAppWebhookController {

    private final WhatsAppProperties properties;
    private final WhatsAppNotificationService notificationService;

    /**
     * Endpoint de verificación requerido por Meta:
     * GET /api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...
     */
    @GetMapping(produces = MediaType.TEXT_PLAIN_VALUE)
    public ResponseEntity<String> verifyWebhook(
            @RequestParam(name = "hub.mode", required = false) String mode,
            @RequestParam(name = "hub.verify_token", required = false) String verifyToken,
            @RequestParam(name = "hub.challenge", required = false) String challenge) {

        String expectedToken = properties.getWebhookVerifyToken();

        if ("subscribe".equals(mode)
                && verifyToken != null
                && !expectedToken.isBlank()
                && expectedToken.equals(verifyToken)) {
            log.info("Webhook de WhatsApp verificado exitosamente por Meta.");
            return ResponseEntity.ok(challenge != null ? challenge : "");
        }

        log.warn("Intento fallido de verificación del Webhook de WhatsApp (mode={}).", mode);
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Verification token inválido");
    }

    /**
     * Endpoint receptor de eventos y mensajes entrantes de WhatsApp Cloud API.
     * Siempre retorna 200 OK si el payload fue recibido para evitar reintentos infinitos de Meta.
     */
    @PostMapping
    public ResponseEntity<Void> receiveWebhookEvent(@RequestBody WhatsAppWebhookPayloadDTO payload) {
        try {
            notificationService.procesarMensajeEntrante(payload);
        } catch (Exception ex) {
            log.error("Error procesando evento entrante de Webhook WhatsApp: {}", ex.getMessage(), ex);
        }
        return ResponseEntity.ok().build();
    }
}
