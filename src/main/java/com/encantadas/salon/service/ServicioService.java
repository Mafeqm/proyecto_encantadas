package com.encantadas.salon.service;

import com.encantadas.salon.dto.ServicioRequestDTO;
import com.encantadas.salon.dto.ServicioResponseDTO;
import com.encantadas.salon.exception.ResourceNotFoundException;
import com.encantadas.salon.model.Servicio;
import com.encantadas.salon.repository.CitaRepository;
import com.encantadas.salon.repository.ServicioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;

@Service
@RequiredArgsConstructor
public class ServicioService {

    private static final String NEW_FILE_PREFIX = "NEW:";

    private final ServicioRepository servicioRepository;
    private final CitaRepository citaRepository;
    private final FileStorageService fileStorageService;

    @Transactional(readOnly = true)
    public List<ServicioResponseDTO> listarServiciosActivos() {
        return servicioRepository.findAllActivosConImagenes().stream()
                .map(this::toResponseDTO)
                .toList();
    }

    @Transactional(readOnly = true)
    public ServicioResponseDTO obtenerPorId(Long id) {
        Servicio servicio = servicioRepository.findByIdConImagenes(id)
                .orElseThrow(() -> new ResourceNotFoundException("Servicio no encontrado con ID: " + id));
        return toResponseDTO(servicio);
    }

    @Transactional
    public ServicioResponseDTO crearServicio(ServicioRequestDTO dto, List<MultipartFile> files) {
        List<MultipartFile> archivosValidos = limpiarArchivosVacios(files);
        List<String> orden = dto.getImagenesOrden();
        List<String> existentes = dto.getImagenesExistentes() != null ? dto.getImagenesExistentes() : List.of();

        int totalEsperado = calcularTotalImagenes(orden, existentes, archivosValidos);
        fileStorageService.validarRangoFotos(totalEsperado);

        List<String> nuevasUrls = fileStorageService.storeFiles(archivosValidos);
        try {
            List<String> galeriaFinal = construirGaleriaOrdenada(orden, existentes, nuevasUrls);
            fileStorageService.validarRangoFotos(galeriaFinal.size());

            Servicio servicio = Servicio.builder()
                    .categoria(dto.getCategoria())
                    .nombreServicio(dto.getNombreServicio().trim())
                    .tipoAplicacion(dto.getTipoAplicacion())
                    .precioBase(dto.getPrecio())
                    .duracionMinutos(dto.getDuracionMinutos())
                    .activo(true)
                    .imagenesUrls(galeriaFinal)
                    .build();

            Servicio guardado = servicioRepository.save(servicio);
            return toResponseDTO(guardado);
        } catch (RuntimeException ex) {
            // Si falla la persistencia en BD, evitar archivos huérfanos
            fileStorageService.deleteFiles(nuevasUrls);
            throw ex;
        }
    }

    @Transactional
    public ServicioResponseDTO actualizarServicio(Long id, ServicioRequestDTO dto, List<MultipartFile> files) {
        Servicio servicio = servicioRepository.findByIdConImagenes(id)
                .orElseThrow(() -> new ResourceNotFoundException("Servicio no encontrado con ID: " + id));

        List<String> urlsAnteriores = new ArrayList<>(servicio.getImagenesUrls());
        List<MultipartFile> archivosValidos = limpiarArchivosVacios(files);
        List<String> orden = dto.getImagenesOrden();
        List<String> existentes = dto.getImagenesExistentes() != null ? dto.getImagenesExistentes() : List.of();

        int totalEsperado = calcularTotalImagenes(orden, existentes, archivosValidos);
        fileStorageService.validarRangoFotos(totalEsperado);

        List<String> nuevasUrls = fileStorageService.storeFiles(archivosValidos);
        try {
            List<String> galeriaFinal = construirGaleriaOrdenada(orden, existentes, nuevasUrls);
            fileStorageService.validarRangoFotos(galeriaFinal.size());

            servicio.setCategoria(dto.getCategoria());
            servicio.setNombreServicio(dto.getNombreServicio().trim());
            servicio.setTipoAplicacion(dto.getTipoAplicacion());
            servicio.setPrecioBase(dto.getPrecio());
            servicio.setDuracionMinutos(dto.getDuracionMinutos());
            servicio.getImagenesUrls().clear();
            servicio.getImagenesUrls().addAll(galeriaFinal);

            Servicio actualizado = servicioRepository.saveAndFlush(servicio);

            // Eliminar archivos físicos removidos del servicio
            Set<String> conservadas = new HashSet<>(galeriaFinal);
            List<String> huerfanas = urlsAnteriores.stream()
                    .filter(url -> !conservadas.contains(url))
                    .toList();
            fileStorageService.deleteFiles(huerfanas);

            return toResponseDTO(actualizado);
        } catch (RuntimeException ex) {
            fileStorageService.deleteFiles(nuevasUrls);
            throw ex;
        }
    }

    @Transactional
    public void eliminarServicio(Long id) {
        Servicio servicio = servicioRepository.findByIdConImagenes(id)
                .orElseThrow(() -> new ResourceNotFoundException("Servicio no encontrado con ID: " + id));

        if (citaRepository.existsByServicioIdServicio(id)) {
            throw new IllegalArgumentException(
                    "No se puede eliminar este servicio porque tiene citas asociadas en el historial."
            );
        }

        List<String> urlsAEliminar = new ArrayList<>(servicio.getImagenesUrls());
        servicioRepository.delete(servicio);
        servicioRepository.flush();

        fileStorageService.deleteFiles(urlsAEliminar);
    }

    private List<MultipartFile> limpiarArchivosVacios(List<MultipartFile> files) {
        if (files == null || files.isEmpty()) {
            return List.of();
        }
        return files.stream()
                .filter(Objects::nonNull)
                .filter(f -> !f.isEmpty())
                .toList();
    }

    private int calcularTotalImagenes(
            List<String> orden,
            List<String> existentes,
            List<MultipartFile> archivosNuevos) {
        if (orden != null && !orden.isEmpty()) {
            return orden.size();
        }
        return existentes.size() + archivosNuevos.size();
    }

    private List<String> construirGaleriaOrdenada(
            List<String> orden,
            List<String> existentes,
            List<String> nuevasUrls) {

        List<String> resultado = new ArrayList<>();

        if (orden != null && !orden.isEmpty()) {
            for (String token : orden) {
                if (token == null || token.isBlank()) {
                    continue;
                }
                if (token.startsWith(NEW_FILE_PREFIX)) {
                    int idx = Integer.parseInt(token.substring(NEW_FILE_PREFIX.length()));
                    if (idx < 0 || idx >= nuevasUrls.size()) {
                        throw new IllegalArgumentException("Índice de nueva imagen inválido: " + token);
                    }
                    resultado.add(nuevasUrls.get(idx));
                } else {
                    resultado.add(token);
                }
            }
            return resultado;
        }

        resultado.addAll(existentes);
        resultado.addAll(nuevasUrls);
        return resultado;
    }

    private ServicioResponseDTO toResponseDTO(Servicio servicio) {
        List<String> imagenes = servicio.getImagenesUrls() != null
                ? List.copyOf(servicio.getImagenesUrls())
                : List.of();

        String principal = imagenes.isEmpty() ? null : imagenes.get(0);

        return ServicioResponseDTO.builder()
                .id(servicio.getIdServicio())
                .categoria(servicio.getCategoria())
                .nombreServicio(servicio.getNombreServicio())
                .tipoAplicacion(servicio.getTipoAplicacion())
                .precio(servicio.getPrecioBase())
                .duracionMinutos(servicio.getDuracionMinutos())
                .activo(servicio.getActivo())
                .imagenesUrls(imagenes)
                .imagenPrincipalUrl(principal)
                .build();
    }
}
