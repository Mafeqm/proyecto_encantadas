package com.encantadas.salon.whatsapp.service;

import com.encantadas.salon.model.Cita;
import com.encantadas.salon.model.Clienta;
import com.encantadas.salon.model.enums.EstadoCita;
import com.encantadas.salon.repository.CitaRepository;
import com.encantadas.salon.repository.ClientaRepository;
import com.encantadas.salon.service.CitaService;
import com.encantadas.salon.whatsapp.client.WhatsAppNotificationClient;
import com.encantadas.salon.whatsapp.dto.WhatsAppSendResult;
import com.encantadas.salon.whatsapp.dto.WhatsAppWebhookPayloadDTO;
import com.encantadas.salon.whatsapp.dto.WhatsAppWebhookPayloadDTO.Change;
import com.encantadas.salon.whatsapp.dto.WhatsAppWebhookPayloadDTO.Entry;
import com.encantadas.salon.whatsapp.dto.WhatsAppWebhookPayloadDTO.IncomingMessage;
import com.encantadas.salon.whatsapp.event.CitaCreadaEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.text.Normalizer;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

/**
 * Orquesta las notificaciones salientes de WhatsApp y el procesamiento bidireccional
 * de respuestas entrantes desde el webhook de Meta.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class WhatsAppNotificationService {

    private static final ZoneId ZONA_COLOMBIA = ZoneId.of("America/Bogota");

    private final WhatsAppNotificationClient whatsAppClient;
    private final WhatsAppMessageFormatter formatter;
    private final CitaRepository citaRepository;
    private final ClientaRepository clientaRepository;
    private final CitaService citaService;

    /**
     * Se ejecuta de forma asíncrona DESPUÉS de que la cita queda confirmada en PostgreSQL.
     * Un fallo o lentitud en WhatsApp jamás revierte ni bloquea la reserva de la clienta.
     */
    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void onCitaCreada(CitaCreadaEvent event) {
        try {
            Optional<Cita> citaOpt = citaRepository.findByIdConDetalles(event.idCita());
            if (citaOpt.isEmpty()) {
                log.warn("No se encontró cita {} para enviar confirmación por WhatsApp.", event.idCita());
                return;
            }

            Cita cita = citaOpt.get();
            if (Boolean.TRUE.equals(cita.getConfirmacionWhatsappEnviada())) {
                log.debug("Confirmación WhatsApp ya enviada previamente para cita {}.", cita.getIdCita());
                return;
            }

            String mensaje = formatter.construirConfirmacionInmediata(cita);
            WhatsAppSendResult result = whatsAppClient.sendInteractiveConfirmation(
                    cita.getClienta().getNumeroWhatsapp(),
                    mensaje,
                    "CONFIRMAR",
                    "Confirmar (1)",
                    "CANCELAR",
                    "Cancelar (2)"
            );

            if (result.success()) {
                cita.setConfirmacionWhatsappEnviada(true);
                citaRepository.save(cita);
                log.info("Confirmación inmediata de cita {} enviada a {} (idExterno={})",
                        cita.getIdCita(), cita.getClienta().getNumeroWhatsapp(), result.externalMessageId());
            } else {
                log.warn("No se pudo enviar confirmación WhatsApp para cita {}: {}",
                        cita.getIdCita(), result.errorDetail());
            }
        } catch (Exception ex) {
            log.error("Error inesperado enviando confirmación WhatsApp para cita {}: {}",
                    event.idCita(), ex.getMessage(), ex);
        }
    }

    /**
     * Envía el recordatorio de 2 horas antes en su propia transacción aislada y actualiza el flag
     * recordatorio2hEnviado para evitar duplicados.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public boolean enviarRecordatorio2Horas(Cita cita) {
        if (Boolean.TRUE.equals(cita.getRecordatorio2hEnviado())) {
            return false;
        }

        String mensaje = formatter.construirRecordatorio2Horas(cita);
        WhatsAppSendResult result = whatsAppClient.sendInteractiveConfirmation(
                cita.getClienta().getNumeroWhatsapp(),
                mensaje,
                "CONFIRMAR",
                "Confirmar (1)",
                "CANCELAR",
                "Cancelar (2)"
        );

        if (result.success()) {
            cita.setRecordatorio2hEnviado(true);
            cita.setFechaRecordatorio2h(OffsetDateTime.now(ZONA_COLOMBIA));
            citaRepository.save(cita);
            return true;
        }

        log.warn("Fallo enviando recordatorio 2h para cita {}: {}", cita.getIdCita(), result.errorDetail());
        return false;
    }

    /**
     * Envía el recordatorio de retoque de pestañas (ciclo de 15 días) y registra la fecha de envío.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public boolean enviarRecordatorioRetoquePestanas(Clienta clienta, long diasTranscurridos, LocalDate fechaHoy) {
        if (fechaHoy.equals(clienta.getFechaUltimoRecordatorioRetoque())) {
            return false;
        }

        String mensaje = formatter.construirRecordatorioRetoquePestanas(clienta.getNombre(), diasTranscurridos);
        WhatsAppSendResult result = whatsAppClient.sendTextMessage(clienta.getNumeroWhatsapp(), mensaje);

        if (result.success()) {
            clienta.setFechaUltimoRecordatorioRetoque(fechaHoy);
            clientaRepository.save(clienta);
            return true;
        }

        log.warn("Fallo enviando recordatorio de retoque a clienta {}: {}",
                clienta.getIdClienta(), result.errorDetail());
        return false;
    }

    /**
     * Procesa el payload entrante del webhook de Meta Cloud API, identifica la clienta
     * por su número de WhatsApp, interpreta su intención y actualiza su cita próxima.
     */
    @Transactional
    public void procesarMensajeEntrante(WhatsAppWebhookPayloadDTO payload) {
        if (payload == null || payload.entry() == null) {
            return;
        }

        for (Entry entry : payload.entry()) {
            if (entry.changes() == null) {
                continue;
            }
            for (Change change : entry.changes()) {
                if (change.value() == null || change.value().messages() == null) {
                    continue;
                }
                for (IncomingMessage message : change.value().messages()) {
                    procesarMensajeIndividual(message);
                }
            }
        }
    }

    private void procesarMensajeIndividual(IncomingMessage message) {
        String telefonoRemitente = message.from();
        String textoCrudo = message.extractCommandText();

        if (telefonoRemitente == null || telefonoRemitente.isBlank() || textoCrudo == null) {
            log.debug("Mensaje entrante sin remitente o contenido textual (id={}, type={}).",
                    message.id(), message.type());
            return;
        }

        Optional<Clienta> clientaOpt = buscarClientaPorTelefono(telefonoRemitente);
        if (clientaOpt.isEmpty()) {
            log.info("Mensaje entrante de número no registrado en Encantadas: {}", telefonoRemitente);
            return;
        }

        Clienta clienta = clientaOpt.get();
        ComandoWhatsApp comando = interpretarComando(textoCrudo);
        log.info("Webhook WhatsApp recibido de clienta={} ({}): '{}' -> comando={}",
                clienta.getNombre(), telefonoRemitente, textoCrudo, comando);

        switch (comando) {
            case CONFIRMAR -> manejarConfirmacion(clienta, telefonoRemitente);
            case CANCELAR -> manejarCancelacion(clienta, telefonoRemitente);
            case OPT_OUT -> manejarOptOut(clienta, telefonoRemitente);
            case DESCONOCIDO -> whatsAppClient.sendTextMessage(
                    telefonoRemitente,
                    formatter.construirRespuestaAyuda(clienta.getNombre())
            );
        }
    }

    private void manejarConfirmacion(Clienta clienta, String telefonoRespuesta) {
        List<Cita> proximas = citaRepository.findProximasCitasActivasPorClienta(
                clienta.getIdClienta(),
                List.of(EstadoCita.Pendiente, EstadoCita.Confirmada),
                OffsetDateTime.now(ZONA_COLOMBIA).minusMinutes(20)
        );

        if (proximas.isEmpty()) {
            whatsAppClient.sendTextMessage(
                    telefonoRespuesta,
                    formatter.construirRespuestaSinCitasPendientes(clienta.getNombre())
            );
            return;
        }

        Cita citaProxima = proximas.get(0);
        Cita citaConfirmada = citaService.confirmarCitaDesdeWhatsApp(citaProxima.getIdCita());
        whatsAppClient.sendTextMessage(
                telefonoRespuesta,
                formatter.construirRespuestaConfirmada(citaConfirmada)
        );
    }

    private void manejarCancelacion(Clienta clienta, String telefonoRespuesta) {
        List<Cita> proximas = citaRepository.findProximasCitasActivasPorClienta(
                clienta.getIdClienta(),
                List.of(EstadoCita.Pendiente, EstadoCita.Confirmada),
                OffsetDateTime.now(ZONA_COLOMBIA).minusMinutes(20)
        );

        if (proximas.isEmpty()) {
            whatsAppClient.sendTextMessage(
                    telefonoRespuesta,
                    formatter.construirRespuestaSinCitasPendientes(clienta.getNombre())
            );
            return;
        }

        Cita citaProxima = proximas.get(0);
        Cita citaCancelada = citaService.cancelarPorClientaDesdeWhatsApp(citaProxima.getIdCita());
        whatsAppClient.sendTextMessage(
                telefonoRespuesta,
                formatter.construirRespuestaCancelada(citaCancelada)
        );
    }

    private void manejarOptOut(Clienta clienta, String telefonoRespuesta) {
        clienta.setAceptaRecordatoriosWhatsapp(false);
        clientaRepository.save(clienta);
        whatsAppClient.sendTextMessage(
                telefonoRespuesta,
                formatter.construirRespuestaOptOut(clienta.getNombre())
        );
    }

    private Optional<Clienta> buscarClientaPorTelefono(String rawPhone) {
        Optional<Clienta> exacta = clientaRepository.findByNumeroWhatsapp(rawPhone);
        if (exacta.isPresent()) {
            return exacta;
        }
        String digits = rawPhone.replaceAll("[^0-9]", "");
        if (digits.isBlank()) {
            return Optional.empty();
        }
        String last10 = digits.length() > 10 ? digits.substring(digits.length() - 10) : digits;
        return clientaRepository.findByTelefonoNormalizado(digits, last10);
    }

    private ComandoWhatsApp interpretarComando(String rawText) {
        String normalized = Normalizer.normalize(rawText.trim().toUpperCase(Locale.ROOT), Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "");

        if (normalized.equals("1")
                || normalized.equals("SI")
                || normalized.contains("CONFIRMAR")
                || normalized.contains("CONFIRMO")
                || normalized.equals("ASISTIRE")) {
            return ComandoWhatsApp.CONFIRMAR;
        }

        if (normalized.equals("2")
                || normalized.equals("NO")
                || normalized.contains("CANCELAR")
                || normalized.contains("CANCELO")) {
            return ComandoWhatsApp.CANCELAR;
        }

        if (normalized.equals("BAJA")
                || normalized.equals("STOP")
                || normalized.contains("NO RECORDATORIOS")
                || normalized.contains("NO MAS")) {
            return ComandoWhatsApp.OPT_OUT;
        }

        return ComandoWhatsApp.DESCONOCIDO;
    }

    private enum ComandoWhatsApp {
        CONFIRMAR,
        CANCELAR,
        OPT_OUT,
        DESCONOCIDO
    }
}
