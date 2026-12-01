package com.encantadas.salon.config;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Propiedades tipadas para la integración con WhatsApp Cloud API de Meta
 * y la configuración de los jobs programados de recordatorios.
 */
@Getter
@Setter
@Validated
@ConfigurationProperties(prefix = "whatsapp")
public class WhatsAppProperties {

    /**
     * Activa o desactiva las llamadas HTTP reales hacia Meta Cloud API.
     * En false (entorno local sin credenciales), registra los mensajes en logs sin fallar.
     */
    private boolean enabled = false;

    @NotBlank
    private String apiUrl = "https://graph.facebook.com";

    @NotBlank
    private String apiVersion = "v20.0";

    private String phoneNumberId = "";

    private String accessToken = "";

    private String webhookVerifyToken = "";

    @NotBlank
    private String defaultCountryCode = "57";

    @Min(500)
    private int connectTimeoutMs = 5000;

    @Min(500)
    private int readTimeoutMs = 8000;

    private JobsProperties jobs = new JobsProperties();

    @Getter
    @Setter
    public static class JobsProperties {
        /** Frecuencia de ejecución del recordatorio 2 horas antes (por defecto cada 5 min) */
        private long reminder2hFixedDelayMs = 300_000L;

        /** Ventana inferior en minutos antes de la cita (ej. 105 min = 1h45m) */
        private long reminder2hMinWindowMinutes = 105L;

        /** Ventana superior en minutos antes de la cita (ej. 135 min = 2h15m) */
        private long reminder2hMaxWindowMinutes = 135L;

        /** Expresión cron diaria para recordatorios de retoque de pestañas cada 15 días */
        private String lashRetouchCron = "0 0 10 * * *";

        /** Intervalo en días para ciclo de retoque de pestañas */
        private long lashRetouchIntervalDays = 15L;
    }
}
