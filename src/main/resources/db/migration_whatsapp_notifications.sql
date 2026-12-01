-- =============================================================================
-- MIGRACIÓN INCREMENTAL: INTEGRACIÓN WHATSAPP Y RECORDATORIOS PROGRAMADOS
-- Ejecutar sobre una base de datos PostgreSQL existente de Encantadas.
-- =============================================================================

-- 1. Agregar estado Cancelada_por_clienta al enum existente
ALTER TYPE estado_cita_enum ADD VALUE IF NOT EXISTS 'Cancelada_por_clienta';

-- 2. Columnas de control de recordatorios y opt-out en CLIENTAS
ALTER TABLE clientas
    ADD COLUMN IF NOT EXISTS acepta_recordatorios_whatsapp BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS fecha_ultimo_recordatorio_retoque DATE;

-- 3. Columnas de auditoría e idempotencia de notificaciones en CITAS
ALTER TABLE citas
    ADD COLUMN IF NOT EXISTS confirmacion_whatsapp_enviada BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS recordatorio_2h_enviado BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS fecha_recordatorio_2h TIMESTAMPTZ;

-- 4. Índices de rendimiento para los @Scheduled jobs
CREATE INDEX IF NOT EXISTS idx_citas_recordatorio_2h
    ON citas (fecha_hora_inicio)
    WHERE recordatorio_2h_enviado = FALSE AND estado IN ('Pendiente', 'Confirmada');

CREATE INDEX IF NOT EXISTS idx_clientas_retoque_whatsapp
    ON clientas (acepta_recordatorios_whatsapp, fecha_ultimo_recordatorio_retoque);

-- 5. Actualizar trigger para liberar franja también cuando la clienta cancela vía WhatsApp
CREATE OR REPLACE FUNCTION fn_validar_disponibilidad_estilista()
RETURNS TRIGGER AS $$
DECLARE
    v_bloqueado INT;
    v_cruce_cita INT;
BEGIN
    IF NEW.estado IN ('Cancelada_por_retraso', 'Cancelada_por_clienta') THEN
        RETURN NEW;
    END IF;

    SELECT COUNT(*) INTO v_bloqueado
    FROM bloqueos_horario
    WHERE id_estilista = NEW.id_estilista
      AND (NEW.fecha_hora_inicio, NEW.fecha_hora_fin) OVERLAPS (fecha_hora_inicio, fecha_hora_fin);

    IF v_bloqueado > 0 THEN
        RAISE EXCEPTION 'La estilista no está disponible en esa franja debido a un bloqueo o ausencia programada.';
    END IF;

    SELECT COUNT(*) INTO v_cruce_cita
    FROM citas
    WHERE id_estilista = NEW.id_estilista
      AND id_cita <> COALESCE(NEW.id_cita, -1)
      AND estado IN ('Pendiente', 'Confirmada', 'Completada')
      AND (NEW.fecha_hora_inicio, NEW.fecha_hora_fin) OVERLAPS (fecha_hora_inicio, fecha_hora_fin);

    IF v_cruce_cita > 0 THEN
        RAISE EXCEPTION 'La estilista ya tiene otra cita agendada que se cruza con esta franja horaria.';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
