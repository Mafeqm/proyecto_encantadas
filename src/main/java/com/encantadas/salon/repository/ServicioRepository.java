package com.encantadas.salon.repository;

import com.encantadas.salon.model.Servicio;
import com.encantadas.salon.model.enums.CategoriaServicio;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ServicioRepository extends JpaRepository<Servicio, Long> {

    List<Servicio> findByActivoTrue();

    List<Servicio> findByCategoriaAndActivoTrue(CategoriaServicio categoria);

    @Query("""
            SELECT DISTINCT s FROM Servicio s
            LEFT JOIN FETCH s.imagenesUrls
            WHERE s.activo = true
            ORDER BY s.categoria ASC, s.nombreServicio ASC
            """)
    List<Servicio> findAllActivosConImagenes();

    @Query("""
            SELECT DISTINCT s FROM Servicio s
            LEFT JOIN FETCH s.imagenesUrls
            WHERE s.idServicio = :id
            """)
    Optional<Servicio> findByIdConImagenes(@Param("id") Long id);
}
