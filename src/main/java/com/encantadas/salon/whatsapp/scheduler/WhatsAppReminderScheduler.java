package com.encantadas.salon.whatsapp.scheduler;

import com.encantadas.salon.config.WhatsAppProperties;
import com.encantadas.salon.model.Cita;
import com.encantadas.salon.model.Clienta;
import com.encantadas.salon.model.enums.CategoriaServicio;
import com.encantadas.salon.model.enums.EstadoCita;
import com.encantadas.salon.repository.CitaRepository;
import com.encantadas.salon.whatsapp.service.WhatsAppNotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Tareas programadas (@Scheduled) para recordatorios automáticos de Encantadas:
 * 1. Recordatorio 2 horas antes de la cita con aviso de tolerancia (15-20 min).
 * 2. Recordatorio cada 15 días para retoque de pestañas.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class WhatsAppReminderScheduler {

    private static final ZoneId ZONA_COLOMBIA = ZoneId.of("America/Bogota");

    private final CitaRepository citaRepository;
    private final WhatsAppNotificationService notificationService;
    private final WhatsAppProperties properties;

    /**
     * Job 1: Revisa periódicamente citas en estado Pendiente o Confirmada cuya fecha_hora_inicio
     * se encuentre en una ventana cercana a 2 horas (por defecto entre +105 y +135 min)
     * y marca recordatorio2hEnviado = true para no repetir el envío.
     */
    @Scheduled(fixedDelayString = "${whatsapp.jobs.reminder-2h-fixed-delay-ms:300000}")
    public void enviarRecordatoriosDosHorasAntes() {
        OffsetDateTime ahora = OffsetDateTime.now(ZONA_COLOMBIA);
        OffsetDateTime inicioVentana = ahora.plusMinutes(properties.getJobs().getReminder2hMinWindowMinutes());
        OffsetDateTime finVentana = ahora.plusMinutes(properties.getJobs().getReminder2hMaxWindowMinutes());

        List<Cita> citasObjetivo = citaRepository.findCitasParaRecordatorio2Horas(
                List.of(EstadoCita.Pendiente, EstadoCita.Confirmada),
                inicioVentana,
                finVentana
        );

        if (citasObjetivo.isEmpty()) {
            return;
        }

        int enviados = 0;
        for (Cita cita : citasObjetivo) {
            try {
                if (notificationService.enviarRecordatorio2Horas(cita)) {
                    enviados++;
                }
            } catch (Exception ex) {
                log.error("Error procesando recordatorio 2h para cita {}: {}", cita.getIdCita(), ex.getMessage());
            }
        }
        log.info("Job recordatorio 2h finalizado: {}/{} recordatorios enviados.", enviados, citasObjetivo.size());
    }

    /**
     * Job 2: Se ejecuta una vez al día (10:00 AM America/Bogota) para detectar clientas
     * cuyo último servicio completado de la categoría Pestañas ocurrió hace 15 días exactos
     * (o múltiplos de 15 días: 15, 30, 45...) y no tienen una nueva cita futura agendada.
     */
    @Scheduled(cron = "${whatsapp.jobs.lash-retouch-cron:0 0 10 * * *}", zone = "America/Bogota")
    public void enviarRecordatoriosRetoquePestanas() {
        LocalDate hoy = LocalDate.now(ZONA_COLOMBIA);
        OffsetDateTime ahora = OffsetDateTime.now(ZONA_COLOMBIA);
        long intervalo = properties.getJobs().getLashRetouchIntervalDays();

        List<Cita> citasPestanas = citaRepository.findCitasCompletadasPorCategoriaParaRecordatorio(
                EstadoCita.Completada,
                CategoriaServicio.PESTANAS
        );

        // Conservar únicamente la cita más reciente por clienta (vienen ordenadas DESC)
        Map<Long, Cita> ultimaCitaPorClienta = new LinkedHashMap<>();
        for (Cita cita : citasPestanas) {
            ultimaCitaPorClienta.putIfAbsent(cita.getClienta().getIdClienta(), cita);
        }

        int enviados = 0;
        for (Cita ultimaCita : ultimaCitaPorClienta.values()) {
            Clienta clienta = ultimaCita.getClienta();
            try {
                // Evitar duplicados el mismo día
                if (hoy.equals(clienta.getFechaUltimoRecordatorioRetoque())) {
                    continue;
                }

                LocalDate fechaServicio = ultimaCita.getFechaHoraInicio()
                        .atZoneSameInstant(ZONA_COLOMBIA)
                        .toLocalDate();
                long diasTranscurridos = ChronoUnit.DAYS.between(fechaServicio, hoy);

                if (diasTranscurridos < intervalo || diasTranscurridos % intervalo != 0) {
                    continue;
                }

                // No saturar si la clienta ya tiene una cita futura activa agendada
                boolean tieneCitaFutura = citaRepository.existsCitaFuturaActivaPorClienta(
                        clienta.getIdClienta(),
                        List.of(EstadoCita.Pendiente, EstadoCita.Confirmada),
                        ahora
                );
                if (tieneCitaFutura) {
                    continue;
                }

                if (notificationService.enviarRecordatorioRetoquePestanas(clienta, diasTranscurridos, hoy)) {
                    enviados++;
                }
            } catch (Exception ex) {
                log.error("Error procesando recordatorio de retoque para clienta {}: {}",
                        clienta.getIdClienta(), ex.getMessage());
            }
        }

        log.info("Job retoque pestañas (cada {} días) finalizado: {} recordatorios enviados.", intervalo, enviados);
    }
}
