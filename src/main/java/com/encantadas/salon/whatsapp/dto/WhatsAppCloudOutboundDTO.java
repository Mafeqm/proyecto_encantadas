package com.encantadas.salon.whatsapp.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

/**
 * DTOs salientes estrictamente tipados para WhatsApp Cloud API (Meta Graph API).
 */
public final class WhatsAppCloudOutboundDTO {

    private WhatsAppCloudOutboundDTO() {
    }

    public record TextMessageRequest(
            @JsonProperty("messaging_product") String messagingProduct,
            @JsonProperty("recipient_type") String recipientType,
            String to,
            String type,
            TextBody text
    ) {
        public static TextMessageRequest of(String toPhone, String body) {
            return new TextMessageRequest(
                    "whatsapp",
                    "individual",
                    toPhone,
                    "text",
                    new TextBody(false, body)
            );
        }
    }

    public record TextBody(
            @JsonProperty("preview_url") boolean previewUrl,
            String body
    ) {
    }

    public record InteractiveButtonRequest(
            @JsonProperty("messaging_product") String messagingProduct,
            @JsonProperty("recipient_type") String recipientType,
            String to,
            String type,
            InteractivePayload interactive
    ) {
        public static InteractiveButtonRequest of(
                String toPhone,
                String bodyText,
                String confirmId,
                String confirmTitle,
                String cancelId,
                String cancelTitle) {
            List<ActionButton> buttons = List.of(
                    new ActionButton("reply", new ReplyButton(confirmId, confirmTitle)),
                    new ActionButton("reply", new ReplyButton(cancelId, cancelTitle))
            );
            return new InteractiveButtonRequest(
                    "whatsapp",
                    "individual",
                    toPhone,
                    "interactive",
                    new InteractivePayload(
                            "button",
                            new InteractiveBody(bodyText),
                            new InteractiveFooter("Salón Encantadas • Responde o usa los botones"),
                            new InteractiveAction(buttons)
                    )
            );
        }
    }

    public record InteractivePayload(
            String type,
            InteractiveBody body,
            InteractiveFooter footer,
            InteractiveAction action
    ) {
    }

    public record InteractiveBody(String text) {
    }

    public record InteractiveFooter(String text) {
    }

    public record InteractiveAction(List<ActionButton> buttons) {
    }

    public record ActionButton(String type, ReplyButton reply) {
    }

    public record ReplyButton(String id, String title) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record ApiResponse(
            @JsonProperty("messaging_product") String messagingProduct,
            List<MessageMeta> messages
    ) {
        public String firstMessageId() {
            if (messages == null || messages.isEmpty()) {
                return null;
            }
            return messages.get(0).id();
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record MessageMeta(String id) {
    }
}
