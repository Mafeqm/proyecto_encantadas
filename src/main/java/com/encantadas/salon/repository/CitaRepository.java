package com.encantadas.salon.repository;

import com.encantadas.salon.model.Cita;
import com.encantadas.salon.model.enums.CategoriaServicio;
import com.encantadas.salon.model.enums.EstadoCita;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface CitaRepository extends JpaRepository<Cita, Long> {

    @Query("""
                SELECT COUNT(c) > 0 FROM Cita c
                WHERE c.estilista.idEstilista = :idEstilista
                  AND c.estado IN (:estadosActivos)
                  AND (:idCitaExcluir IS NULL OR c.idCita <> :idCitaExcluir)
                  AND (c.fechaHoraInicio < :fechaHoraFin AND c.fechaHoraFin > :fechaHoraInicio)
            """)
    boolean existeCruceCita(
            @Param("idEstilista") Long idEstilista,
            @Param("fechaHoraInicio") OffsetDateTime fechaHoraInicio,
            @Param("fechaHoraFin") OffsetDateTime fechaHoraFin,
            @Param("estadosActivos") List<EstadoCita> estadosActivos,
            @Param("idCitaExcluir") Long idCitaExcluir);

    List<Cita> findByEstilistaIdEstilistaAndFechaHoraInicioBetween(
            Long idEstilista, OffsetDateTime inicio, OffsetDateTime fin);

    /**
     * Consulta JPQL optimizada con JOIN FETCH de estilista, clienta y servicio para evitar el problema N+1
     * al generar el reporte financiero y de liquidación de comisiones por rango de fechas.
     */
    @Query("""
                SELECT c FROM Cita c
                JOIN FETCH c.estilista e
                JOIN FETCH c.clienta cl
                JOIN FETCH c.servicio s
                WHERE c.fechaHoraInicio >= :fechaInicio
                  AND c.fechaHoraInicio <= :fechaFin
                  AND (:estilistaId IS NULL OR e.idEstilista = :estilistaId)
                ORDER BY c.fechaHoraInicio DESC
            """)
    List<Cita> findCitasParaReporteFinanciero(
            @Param("fechaInicio") OffsetDateTime fechaInicio,
            @Param("fechaFin") OffsetDateTime fechaFin,
            @Param("estilistaId") Long estilistaId);

    /**
     * Carga una cita con sus relaciones (clienta, estilista, servicio) en una sola consulta.
     */
    @Query("""
                SELECT c FROM Cita c
                JOIN FETCH c.clienta cl
                JOIN FETCH c.estilista e
                JOIN FETCH c.servicio s
                WHERE c.idCita = :idCita
            """)
    Optional<Cita> findByIdConDetalles(@Param("idCita") Long idCita);

    /**
     * Obtiene las citas próximas activas de una clienta ordenadas de la más cercana en adelante.
     * Usado por el webhook bidireccional de WhatsApp al recibir CONFIRMAR o CANCELAR.
     */
    @Query("""
                SELECT c FROM Cita c
                JOIN FETCH c.clienta cl
                JOIN FETCH c.estilista e
                JOIN FETCH c.servicio s
                WHERE cl.idClienta = :idClienta
                  AND c.estado IN (:estados)
                  AND c.fechaHoraInicio >= :desde
                ORDER BY c.fechaHoraInicio ASC
            """)
    List<Cita> findProximasCitasActivasPorClienta(
            @Param("idClienta") Long idClienta,
            @Param("estados") List<EstadoCita> estados,
            @Param("desde") OffsetDateTime desde);

    /**
     * Job 2 horas antes: obtiene citas PENDIENTE o CONFIRMADA en la ventana objetivo
     * cuyo recordatorio de 2 horas aún no ha sido enviado.
     */
    @Query("""
                SELECT c FROM Cita c
                JOIN FETCH c.clienta cl
                JOIN FETCH c.estilista e
                JOIN FETCH c.servicio s
                WHERE c.estado IN (:estados)
                  AND c.recordatorio2hEnviado = false
                  AND c.fechaHoraInicio >= :inicioVentana
                  AND c.fechaHoraInicio <= :finVentana
                ORDER BY c.fechaHoraInicio ASC
            """)
    List<Cita> findCitasParaRecordatorio2Horas(
            @Param("estados") List<EstadoCita> estados,
            @Param("inicioVentana") OffsetDateTime inicioVentana,
            @Param("finVentana") OffsetDateTime finVentana);

    /**
     * Job de retoque de pestañas (cada 15 días): obtiene citas completadas de la categoría Pestañas
     * pertenecientes a clientas que aceptan recordatorios por WhatsApp.
     */
    @Query("""
                SELECT c FROM Cita c
                JOIN FETCH c.clienta cl
                JOIN FETCH c.estilista e
                JOIN FETCH c.servicio s
                WHERE c.estado = :estadoCompletada
                  AND s.categoria = :categoria
                  AND cl.aceptaRecordatoriosWhatsapp = true
                ORDER BY c.fechaHoraInicio DESC
            """)
    List<Cita> findCitasCompletadasPorCategoriaParaRecordatorio(
            @Param("estadoCompletada") EstadoCita estadoCompletada,
            @Param("categoria") CategoriaServicio categoria);

    /**
     * Verifica si una clienta ya tiene una cita futura activa (Pendiente o Confirmada)
     * para evitar saturarla con recordatorios de retoque.
     */
    @Query("""
                SELECT COUNT(c) > 0 FROM Cita c
                WHERE c.clienta.idClienta = :idClienta
                  AND c.estado IN (:estados)
                  AND c.fechaHoraInicio > :desde
            """)
    boolean existsCitaFuturaActivaPorClienta(
            @Param("idClienta") Long idClienta,
            @Param("estados") List<EstadoCita> estados,
            @Param("desde") OffsetDateTime desde);

    boolean existsByServicioIdServicio(Long idServicio);
}
