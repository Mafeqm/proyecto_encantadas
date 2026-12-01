package com.encantadas.salon.whatsapp.client;

import com.encantadas.salon.config.WhatsAppProperties;
import com.encantadas.salon.whatsapp.dto.WhatsAppCloudOutboundDTO.ApiResponse;
import com.encantadas.salon.whatsapp.dto.WhatsAppCloudOutboundDTO.InteractiveButtonRequest;
import com.encantadas.salon.whatsapp.dto.WhatsAppCloudOutboundDTO.TextMessageRequest;
import com.encantadas.salon.whatsapp.dto.WhatsAppSendResult;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Implementación de WhatsAppNotificationClient contra WhatsApp Cloud API de Meta
 * usando Spring RestClient con manejo de errores no bloqueante y normalización telefónica E.164.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class WhatsAppCloudApiClient implements WhatsAppNotificationClient {

    private final RestClient whatsAppRestClient;
    private final WhatsAppProperties properties;

    @Override
    public WhatsAppSendResult sendTextMessage(String toPhone, String messageBody) {
        String normalizedPhone = normalizeToE164Digits(toPhone);
        if (normalizedPhone.isBlank()) {
            return WhatsAppSendResult.failed("Número de WhatsApp inválido o vacío.");
        }

        if (!properties.isEnabled()) {
            log.info("[WhatsApp DRY-RUN] Texto a {}: {}", normalizedPhone, messageBody);
            return WhatsAppSendResult.dryRun(normalizedPhone);
        }

        TextMessageRequest payload = TextMessageRequest.of(normalizedPhone, messageBody);
        return executeSend(normalizedPhone, payload);
    }

    @Override
    public WhatsAppSendResult sendInteractiveConfirmation(
            String toPhone,
            String messageBody,
            String confirmButtonId,
            String confirmLabel,
            String cancelButtonId,
            String cancelLabel) {

        String normalizedPhone = normalizeToE164Digits(toPhone);
        if (normalizedPhone.isBlank()) {
            return WhatsAppSendResult.failed("Número de WhatsApp inválido o vacío.");
        }

        if (!properties.isEnabled()) {
            log.info("[WhatsApp DRY-RUN] Interactivo a {} [{} / {}]: {}",
                    normalizedPhone, confirmLabel, cancelLabel, messageBody);
            return WhatsAppSendResult.dryRun(normalizedPhone);
        }

        InteractiveButtonRequest payload = InteractiveButtonRequest.of(
                normalizedPhone,
                messageBody,
                confirmButtonId,
                confirmLabel,
                cancelButtonId,
                cancelLabel
        );
        return executeSend(normalizedPhone, payload);
    }

    private <T> WhatsAppSendResult executeSend(String normalizedPhone, T payload) {
        if (properties.getPhoneNumberId() == null || properties.getPhoneNumberId().isBlank()
                || properties.getAccessToken() == null || properties.getAccessToken().isBlank()) {
            log.warn("WhatsApp habilitado pero faltan phone-number-id o access-token en la configuración.");
            return WhatsAppSendResult.failed("Credenciales de WhatsApp Cloud API incompletas.");
        }

        String uri = "/{version}/{phoneNumberId}/messages";

        try {
            ApiResponse response = whatsAppRestClient.post()
                    .uri(uri, properties.getApiVersion(), properties.getPhoneNumberId())
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("Authorization", "Bearer " + properties.getAccessToken())
                    .body(payload)
                    .retrieve()
                    .body(ApiResponse.class);

            String messageId = response != null ? response.firstMessageId() : null;
            log.info("Mensaje WhatsApp enviado correctamente a {} (messageId={})", normalizedPhone, messageId);
            return WhatsAppSendResult.ok(messageId);
        } catch (RestClientException ex) {
            log.error("Error comunicándose con WhatsApp Cloud API para {}: {}", normalizedPhone, ex.getMessage());
            return WhatsAppSendResult.failed(ex.getMessage());
        }
    }

    /**
     * Convierte un número colombiano (ej. "+57 300 412 8890" o "3004128890")
     * al formato numérico requerido por Meta Cloud API ("573004128890").
     */
    public String normalizeToE164Digits(String rawPhone) {
        if (rawPhone == null) {
            return "";
        }
        String digits = rawPhone.replaceAll("[^0-9]", "");
        if (digits.length() == 10) {
            return properties.getDefaultCountryCode() + digits;
        }
        return digits;
    }
}
