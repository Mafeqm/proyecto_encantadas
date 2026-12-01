package com.encantadas.salon.repository;

import com.encantadas.salon.model.Clienta;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ClientaRepository extends JpaRepository<Clienta, Long> {

    Optional<Clienta> findByNumeroWhatsapp(String numeroWhatsapp);

    /**
     * Busca una clienta tolerando distintos formatos telefónicos (+57 300..., 57300..., 300...).
     * Compara solo los dígitos completos o los últimos 10 dígitos locales en Colombia.
     */
    @Query(value = """
            SELECT * FROM clientas
            WHERE regexp_replace(numero_whatsapp, '[^0-9]', '', 'g') = :digits
               OR RIGHT(regexp_replace(numero_whatsapp, '[^0-9]', '', 'g'), 10) = :last10
            ORDER BY id_clienta ASC
            LIMIT 1
            """, nativeQuery = true)
    Optional<Clienta> findByTelefonoNormalizado(
            @Param("digits") String digits,
            @Param("last10") String last10);
}
