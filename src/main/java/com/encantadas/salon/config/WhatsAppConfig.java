package com.encantadas.salon.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/**
 * Configura un RestClient dedicado para WhatsApp Cloud API con timeouts explícitos
 * de conexión y lectura para evitar bloqueos en los hilos de negocio o schedulers.
 */
@Configuration
public class WhatsAppConfig {

    @Bean
    public RestClient whatsAppRestClient(WhatsAppProperties properties) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(properties.getConnectTimeoutMs());
        requestFactory.setReadTimeout(properties.getReadTimeoutMs());

        return RestClient.builder()
                .baseUrl(properties.getApiUrl())
                .requestFactory(requestFactory)
                .build();
    }
}
