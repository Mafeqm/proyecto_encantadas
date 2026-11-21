package com.encantadas.salon.service;

import com.encantadas.salon.dto.DetalleCitaFinanzaDTO;
import com.encantadas.salon.dto.LiquidacionEstilistaDTO;
import com.encantadas.salon.dto.ReporteFinancieroResponseDTO;
import com.encantadas.salon.model.Cita;
import com.encantadas.salon.model.Estilista;
import com.encantadas.salon.model.PagoComision;
import com.encantadas.salon.model.enums.EstadoCita;
import com.encantadas.salon.repository.CitaRepository;
import com.encantadas.salon.repository.PagoComisionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ReporteService {

    private final CitaRepository citaRepository;
    private final PagoComisionRepository pagoComisionRepository;

    private static final ZoneOffset ZONA_COLOMBIA = ZoneOffset.of("-05:00");
    private static final BigDecimal FACTOR_COMISION_NORMAL = new BigDecimal("0.45");
    private static final BigDecimal FACTOR_COMISION_PROMO = new BigDecimal("0.50");

    private static final Map<Long, String> AVATARES_POR_DEFECTO = Map.of(
            1L, "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80",
            2L, "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80",
            3L, "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=200&q=80",
            4L, "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80"
    );

    @Transactional(readOnly = true)
    public ReporteFinancieroResponseDTO obtenerReporteFinanciero(
            LocalDate fechaInicio,
            LocalDate fechaFin,
            Long estilistaId) {

        if (fechaInicio.isAfter(fechaFin)) {
            throw new IllegalArgumentException("La fecha de inicio no puede ser posterior a la fecha final.");
        }

        OffsetDateTime inicioRango = fechaInicio.atStartOfDay().atOffset(ZONA_COLOMBIA);
        OffsetDateTime finRango = fechaFin.atTime(LocalTime.MAX).atOffset(ZONA_COLOMBIA);

        // 1. Obtener citas en 1 sola consulta con JOIN FETCH (estilista, clienta, servicio)
        List<Cita> citasPeriodo = citaRepository.findCitasParaReporteFinanciero(
                inicioRango, finRango, estilistaId
        );

        // 2. Obtener registros de PagoComision en bloque para evitar N+1
        List<Long> idsCitasCompletadas = citasPeriodo.stream()
                .filter(c -> c.getEstado() == EstadoCita.Completada)
                .map(Cita::getIdCita)
                .toList();

        Map<Long, PagoComision> pagosPorCitaId = idsCitasCompletadas.isEmpty()
                ? Collections.emptyMap()
                : pagoComisionRepository.findByCitaIdCitaIn(idsCitasCompletadas).stream()
                        .collect(Collectors.toMap(p -> p.getCita().getIdCita(), Function.identity(), (a, b) -> a));

        BigDecimal ingresosTotales = BigDecimal.ZERO;
        BigDecimal comisionesTotales = BigDecimal.ZERO;
        BigDecimal gananciaNetaSalon = BigDecimal.ZERO;
        int totalCompletadas = 0;
        int totalCanceladasPorRetraso = 0;

        // Mapa acumulador por estilista
        Map<Long, AcumuladorEstilista> acumuladores = new LinkedHashMap<>();

        for (Cita cita : citasPeriodo) {
            if (cita.getEstado() == EstadoCita.Cancelada_por_retraso) {
                totalCanceladasPorRetraso++;
                continue;
            }

            // Regla estricta: solo las citas en estado COMPLETADA suman a los ingresos y comisiones reales
            if (cita.getEstado() != EstadoCita.Completada) {
                continue;
            }

            totalCompletadas++;

            PagoComision pago = pagosPorCitaId.get(cita.getIdCita());
            BigDecimal valorFinal = (pago != null && pago.getValorFinalCobrado() != null)
                    ? pago.getValorFinalCobrado()
                    : cita.getServicio().getPrecioBase();

            boolean enPromocion = pago != null && Boolean.TRUE.equals(pago.getEsPromocion());
            BigDecimal factor = enPromocion ? FACTOR_COMISION_PROMO : FACTOR_COMISION_NORMAL;
            int porcentajeEntero = enPromocion ? 50 : 45;

            // Pesos colombianos sin decimales (RoundingMode.HALF_UP a escala 0)
            BigDecimal valorFinalRedondeado = valorFinal.setScale(0, RoundingMode.HALF_UP);
            BigDecimal comisionEstilista = valorFinalRedondeado
                    .multiply(factor)
                    .setScale(0, RoundingMode.HALF_UP);
            BigDecimal gananciaSalon = valorFinalRedondeado.subtract(comisionEstilista);

            ingresosTotales = ingresosTotales.add(valorFinalRedondeado);
            comisionesTotales = comisionesTotales.add(comisionEstilista);
            gananciaNetaSalon = gananciaNetaSalon.add(gananciaSalon);

            Estilista est = cita.getEstilista();
            AcumuladorEstilista acum = acumuladores.computeIfAbsent(
                    est.getIdEstilista(),
                    id -> new AcumuladorEstilista(
                            id,
                            est.getNombre(),
                            AVATARES_POR_DEFECTO.getOrDefault(
                                    id,
                                    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80"
                            )
                    )
            );

            acum.registrarCita(
                    DetalleCitaFinanzaDTO.builder()
                            .citaId(cita.getIdCita())
                            .fechaHoraInicio(cita.getFechaHoraInicio())
                            .nombreClienta(cita.getClienta().getNombre())
                            .nombreServicio(cita.getServicio().getNombreServicio())
                            .valorFinal(valorFinalRedondeado)
                            .enPromocion(enPromocion)
                            .porcentajeComision(porcentajeEntero)
                            .comisionEstilista(comisionEstilista)
                            .gananciaSalon(gananciaSalon)
                            .build()
            );
        }

        List<LiquidacionEstilistaDTO> liquidaciones = acumuladores.values().stream()
                .map(AcumuladorEstilista::toDTO)
                .sorted(Comparator.comparing(LiquidacionEstilistaDTO::getTotalFacturado).reversed())
                .toList();

        return ReporteFinancieroResponseDTO.builder()
                .fechaInicio(fechaInicio)
                .fechaFin(fechaFin)
                .ingresosTotales(ingresosTotales)
                .comisionesTotalesAPagar(comisionesTotales)
                .gananciaNetaSalon(gananciaNetaSalon)
                .totalCitasCompletadas(totalCompletadas)
                .totalCitasCanceladasPorRetraso(totalCanceladasPorRetraso)
                .liquidacionesPorEstilista(liquidaciones)
                .build();
    }

    private static class AcumuladorEstilista {
        private final Long estilistaId;
        private final String nombre;
        private final String avatarUrl;
        private int cantidadNormales = 0;
        private int cantidadPromo = 0;
        private BigDecimal totalFacturado = BigDecimal.ZERO;
        private BigDecimal comisionAPagar = BigDecimal.ZERO;
        private BigDecimal gananciaSalon = BigDecimal.ZERO;
        private final List<DetalleCitaFinanzaDTO> detalles = new ArrayList<>();

        AcumuladorEstilista(Long estilistaId, String nombre, String avatarUrl) {
            this.estilistaId = estilistaId;
            this.nombre = nombre;
            this.avatarUrl = avatarUrl;
        }

        void registrarCita(DetalleCitaFinanzaDTO detalle) {
            if (detalle.isEnPromocion()) {
                cantidadPromo++;
            } else {
                cantidadNormales++;
            }
            totalFacturado = totalFacturado.add(detalle.getValorFinal());
            comisionAPagar = comisionAPagar.add(detalle.getComisionEstilista());
            gananciaSalon = gananciaSalon.add(detalle.getGananciaSalon());
            detalles.add(detalle);
        }

        LiquidacionEstilistaDTO toDTO() {
            return LiquidacionEstilistaDTO.builder()
                    .estilistaId(estilistaId)
                    .nombre(nombre)
                    .avatarUrl(avatarUrl)
                    .cantidadServiciosNormales(cantidadNormales)
                    .cantidadServiciosPromo(cantidadPromo)
                    .totalServiciosCompletados(cantidadNormales + cantidadPromo)
                    .totalFacturado(totalFacturado)
                    .comisionAPagar(comisionAPagar)
                    .gananciaSalon(gananciaSalon)
                    .detallesCitas(detalles)
                    .build();
        }
    }
}
