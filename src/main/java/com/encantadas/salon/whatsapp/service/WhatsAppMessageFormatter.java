package com.encantadas.salon.whatsapp.service;

import com.encantadas.salon.model.Cita;
import org.springframework.stereotype.Component;

import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/**
 * Formatea los mensajes salientes de WhatsApp con tono cercano, datos precisos
 * y las políticas oficiales del salón Encantadas.
 */
@Component
public class WhatsAppMessageFormatter {

    private static final Locale LOCALE_CO = new Locale("es", "CO");
    private static final ZoneId ZONA_COLOMBIA = ZoneId.of("America/Bogota");

    private static final DateTimeFormatter FORMATO_FECHA =
            DateTimeFormatter.ofPattern("EEEE d 'de' MMMM", LOCALE_CO);
    private static final DateTimeFormatter FORMATO_HORA =
            DateTimeFormatter.ofPattern("hh:mm a", LOCALE_CO);

    public String construirConfirmacionInmediata(Cita cita) {
        String fecha = cita.getFechaHoraInicio().atZoneSameInstant(ZONA_COLOMBIA).format(FORMATO_FECHA);
        String hora = cita.getFechaHoraInicio().atZoneSameInstant(ZONA_COLOMBIA).format(FORMATO_HORA);

        return """
                ✨ *¡Hola %s! Tu cita en Encantadas está agendada* ✨

                💅 *Servicio:* %s
                👩‍🎨 *Especialista:* %s
                📅 *Fecha:* %s
                ⏰ *Hora:* %s

                ⚠️ *Importante — Política de puntualidad:*
                Contamos con una *tolerancia máxima de llegada de 15 a 20 minutos*. Pasado ese tiempo, la cita podrá cancelarse por retraso para respetar los siguientes turnos.

                Responde *CONFIRMAR* (o *1*) para confirmar tu asistencia, o *CANCELAR* (o *2*) si necesitas liberar el espacio.
                """.formatted(
                cita.getClienta().getNombre(),
                cita.getServicio().getNombreServicio(),
                cita.getEstilista().getNombre(),
                capitalizar(fecha),
                hora
        );
    }

    public String construirRecordatorio2Horas(Cita cita) {
        String hora = cita.getFechaHoraInicio().atZoneSameInstant(ZONA_COLOMBIA).format(FORMATO_HORA);

        return """
                ⏰ *Recordatorio de tu cita hoy en Encantadas*

                Hola %s, te recordamos que en aproximadamente *2 horas* (%s) tienes tu sesión de *%s* con *%s*.

                ⚠️ Recuerda nuestra *tolerancia máxima de 15 a 20 minutos* de llegada; pasado ese límite la cita podrá cancelarse por retraso.

                ¿Nos vemos hoy? Responde *CONFIRMAR* (o *1*) o *CANCELAR* (o *2*).
                """.formatted(
                cita.getClienta().getNombre(),
                hora,
                cita.getServicio().getNombreServicio(),
                cita.getEstilista().getNombre()
        );
    }

    public String construirRecordatorioRetoquePestanas(String nombreClienta, long diasTranscurridos) {
        return """
                🌸 *¡Hola %s! Te extrañamos en Encantadas* ✨

                Ya han pasado *%d días* desde tu último servicio de pestañas y es el momento ideal para tu *retoque* y mantener tu mirada radiante 💕.

                Agenda fácil y sin contraseñas en nuestra web o escríbenos para reservar tu horario favorito.

                _(Si no deseas recibir recordatorios de retoque, responde *BAJA*)_.
                """.formatted(nombreClienta, diasTranscurridos);
    }

    public String construirRespuestaConfirmada(Cita cita) {
        String fecha = cita.getFechaHoraInicio().atZoneSameInstant(ZONA_COLOMBIA).format(FORMATO_FECHA);
        String hora = cita.getFechaHoraInicio().atZoneSameInstant(ZONA_COLOMBIA).format(FORMATO_HORA);

        return "✅ *¡Cita confirmada!* Gracias %s. Te esperamos el %s a las %s para tu %s. Recuerda llegar a tiempo (tolerancia máx. 15–20 min)."
                .formatted(
                        cita.getClienta().getNombre(),
                        fecha,
                        hora,
                        cita.getServicio().getNombreServicio()
                );
    }

    public String construirRespuestaCancelada(Cita cita) {
        String fecha = cita.getFechaHoraInicio().atZoneSameInstant(ZONA_COLOMBIA).format(FORMATO_FECHA);
        String hora = cita.getFechaHoraInicio().atZoneSameInstant(ZONA_COLOMBIA).format(FORMATO_HORA);

        return "🗓️ Hemos cancelado tu cita de *%s* del %s a las %s como solicitaste. ¡Cuando quieras volver a agendar, aquí estaremos para ti!"
                .formatted(cita.getServicio().getNombreServicio(), fecha, hora);
    }

    public String construirRespuestaSinCitasPendientes(String nombreClienta) {
        return "Hola %s 💜 No encontramos citas activas próximas asociadas a tu número en este momento. Puedes agendar una nueva cita desde nuestra página web."
                .formatted(nombreClienta);
    }

    public String construirRespuestaOptOut(String nombreClienta) {
        return "Listo %s, hemos desactivado los recordatorios automáticos de retoque para tu número. ¡Seguimos atentas cuando quieras agendar!"
                .formatted(nombreClienta);
    }

    public String construirRespuestaAyuda(String nombreClienta) {
        return "Hola %s ✨ Para gestionar tu próxima cita responde:\n• *CONFIRMAR* (o *1*) para confirmar asistencia\n• *CANCELAR* (o *2*) para cancelar tu cita\n• *BAJA* para dejar de recibir recordatorios de retoque.";
    }

    private String capitalizar(String texto) {
        if (texto == null || texto.isEmpty()) {
            return "";
        }
        return texto.substring(0, 1).toUpperCase(LOCALE_CO) + texto.substring(1);
    }
}
