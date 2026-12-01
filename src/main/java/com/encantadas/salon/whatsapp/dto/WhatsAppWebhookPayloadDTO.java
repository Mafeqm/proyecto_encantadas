package com.encantadas.salon.whatsapp.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

/**
 * Payload entrante tipado del Webhook de WhatsApp Cloud API (Meta).
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record WhatsAppWebhookPayloadDTO(
        String object,
        List<Entry> entry
) {
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Entry(
            String id,
            List<Change> changes
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Change(
            String field,
            Value value
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Value(
            @JsonProperty("messaging_product") String messagingProduct,
            List<IncomingMessage> messages,
            List<MessageStatus> statuses
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record IncomingMessage(
            String from,
            String id,
            String timestamp,
            String type,
            TextContent text,
            ButtonContent button,
            InteractiveContent interactive
    ) {
        /**
         * Extrae de forma uniforme el texto o comando enviado por la clienta,
         * ya sea mensaje de texto plano, botón de plantilla o botón interactivo.
         */
        public String extractCommandText() {
            if (text != null && text.body() != null) {
                return text.body();
            }
            if (interactive != null && interactive.buttonReply() != null) {
                if (interactive.buttonReply().id() != null && !interactive.buttonReply().id().isBlank()) {
                    return interactive.buttonReply().id();
                }
                return interactive.buttonReply().title();
            }
            if (button != null) {
                if (button.payload() != null && !button.payload().isBlank()) {
                    return button.payload();
                }
                return button.text();
            }
            return null;
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record TextContent(String body) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ButtonContent(String payload, String text) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record InteractiveContent(
            String type,
            @JsonProperty("button_reply") ButtonReply buttonReply
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ButtonReply(String id, String title) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record MessageStatus(
            String id,
            String status,
            @JsonProperty("recipient_id") String recipientId
    ) {
    }
}
