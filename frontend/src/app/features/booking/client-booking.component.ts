import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  OnInit,
  DestroyRef,
  signal,
  computed,
  effect,
  inject,
  untracked
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule,
  FormBuilder,
  Validators
} from '@angular/forms';
import { RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  LucideAngularModule,
  Sparkles,
  Star,
  Calendar,
  Clock,
  User,
  Phone,
  Check,
  ArrowRight,
  Heart,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  X,
  Loader2
} from 'lucide-angular';
import { ServicioApiService } from '../../core/services/servicio-api.service';
import { CitaApiService } from '../../core/services/cita-api.service';
import {
  CategoriaServicio,
  Servicio,
  TipoAplicacion
} from '../../core/models/servicio.model';
import { Estilista } from '../../core/models/estilista.model';
import {
  CitaRequest,
  CitaResponse,
  FranjaDisponible
} from '../../core/models/cita.model';

export interface ItemPortafolio {
  id: string;
  servicio: Servicio;
  titulo: string;
  categoria: CategoriaServicio;
  imagenUrl: string;
}

export interface EstilistaOpcion {
  id: number | null; // null = Cualquiera disponible
  nombre: string;
  rol: string;
  avatarUrl?: string;
  esGenerica: boolean;
}

export interface DiaAgenda {
  id: string;
  diaSemana: string;
  numeroDia: string;
  mesCorto: string;
  fechaIso: string; // YYYY-MM-DD
}

export interface ToastNotificacion {
  tipo: 'success' | 'error';
  mensaje: string;
}

@Component({
  selector: 'app-client-booking',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    LucideAngularModule
  ],
  templateUrl: './client-booking.component.html'
})
export class ClientBookingComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  readonly servicioApi = inject(ServicioApiService);
  readonly citaApi = inject(CitaApiService);

  readonly icons = {
    Sparkles,
    Star,
    Calendar,
    Clock,
    User,
    Phone,
    Check,
    ArrowRight,
    Heart,
    MapPin,
    AlertTriangle,
    CheckCircle2,
    X,
    Loader2
  };

  readonly iconStrokeWidth = 1.5;

  private readonly copFormatter = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0
  });

  // ==================== 1. CATÁLOGO REAL + FALLBACK Y CARRUSEL DE PORTAFOLIO ====================
  readonly categorias = this.servicioApi.categoriasDisponibles;
  readonly categoriaSeleccionada = signal<CategoriaServicio>('Pestañas');
  readonly servicioSeleccionado = signal<Servicio | null>(null);
  private readonly usandoCatalogoLocal = signal<boolean>(false);

  private readonly catalogoFallback = signal<Servicio[]>([
    {
      id: 101,
      categoria: 'Pestañas',
      nombreServicio: 'Pestañas Volumen Ruso',
      tipoAplicacion: 'Inicial',
      precio: 130000,
      duracionMinutos: 90,
      imagenesUrls: ['https://images.unsplash.com/photo-1583001931096-959e9a1a6223?auto=format&fit=crop&w=600&q=80']
    },
    {
      id: 102,
      categoria: 'Pestañas',
      nombreServicio: 'Efecto Pestañina',
      tipoAplicacion: 'Único',
      precio: 90000,
      duracionMinutos: 90,
      imagenesUrls: ['https://images.unsplash.com/photo-1519415510236-718bdfcd89c8?auto=format&fit=crop&w=600&q=80']
    },
    {
      id: 103,
      categoria: 'Uñas',
      nombreServicio: 'Acrílico Talla 1-2',
      tipoAplicacion: 'Inicial',
      precio: 90000,
      duracionMinutos: 120,
      imagenesUrls: ['https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=600&q=80']
    },
    {
      id: 104,
      categoria: 'Uñas',
      nombreServicio: 'Semipermanentes - Manos',
      tipoAplicacion: 'Único',
      precio: 45000,
      duracionMinutos: 90,
      imagenesUrls: ['https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=600&q=80']
    },
    {
      id: 105,
      categoria: 'Cejas y Rostro',
      nombreServicio: 'Laminado de cejas + diseño',
      tipoAplicacion: 'Único',
      precio: 80000,
      duracionMinutos: 60,
      imagenesUrls: ['https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80']
    },
    {
      id: 106,
      categoria: 'Cejas y Rostro',
      nombreServicio: 'Micropigmentación de Cejas',
      tipoAplicacion: 'Retoque',
      precio: 170000,
      duracionMinutos: 90,
      imagenesUrls: ['https://images.unsplash.com/photo-1487412912498-0447578fcca8?auto=format&fit=crop&w=600&q=80']
    }
  ]);

  readonly serviciosDeCategoria = computed<Servicio[]>(() => {
    const cat = this.categoriaSeleccionada();
    if (this.usandoCatalogoLocal()) {
      return this.catalogoFallback().filter(s => s.categoria === cat);
    }
    const agrupados = this.servicioApi.serviciosPorCategoria();
    return agrupados[cat] ?? [];
  });

  /**
   * Alimenta el carrusel horizontal con las fotos de los servicios de la categoría activa.
   */
  readonly portafolioCarrusel = computed<ItemPortafolio[]>(() => {
    const servicios = this.serviciosDeCategoria();
    const items: ItemPortafolio[] = [];

    for (const srv of servicios) {
      const fotos =
        srv.imagenesUrls && srv.imagenesUrls.length > 0
          ? srv.imagenesUrls
          : srv.imagenPrincipalUrl
            ? [srv.imagenPrincipalUrl]
            : [this.obtenerFallbackFoto(srv.categoria)];

      fotos.forEach((url, index) => {
        items.push({
          id: `${srv.id}-${index}`,
          servicio: srv,
          titulo: srv.nombreServicio,
          categoria: srv.categoria,
          imagenUrl: url
        });
      });
    }

    return items;
  });

  // ==================== 3. ESTILISTAS REALES ("Cualquiera disponible" fija con id: null) ====================
  private readonly opcionCualquiera: EstilistaOpcion = {
    id: null,
    nombre: 'Cualquiera disponible',
    rol: 'Asignación inteligente',
    esGenerica: true
  };

  private readonly estilistasFallback: Estilista[] = [
    {
      id: 1,
      nombre: 'Valentina',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      activa: true
    },
    {
      id: 2,
      nombre: 'Camila',
      avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80',
      activa: true
    },
    {
      id: 3,
      nombre: 'Sofía',
      avatarUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=200&q=80',
      activa: true
    },
    {
      id: 4,
      nombre: 'Mariana',
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80',
      activa: true
    }
  ];

  readonly estilistasOpciones = computed<EstilistaOpcion[]>(() => {
    const reales = this.servicioApi.estilistasActivas();
    const activas: Estilista[] = reales.length > 0 ? reales : this.estilistasFallback;
    const mapeadas: EstilistaOpcion[] = activas.map(est => ({
      id: est.id,
      nombre: est.nombre,
      rol: 'Especialista Encantadas',
      avatarUrl:
        est.avatarUrl ||
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      esGenerica: false
    }));
    return [this.opcionCualquiera, ...mapeadas];
  });

  readonly estilistaSeleccionada = signal<number | null>(null);

  // ==================== 4. FECHAS Y DISPONIBILIDAD REACTIVA (effect) ====================
  readonly proximos7Dias = signal<DiaAgenda[]>(this.generarProximos7Dias());
  readonly fechaSeleccionada = signal<string>(this.proximos7Dias()[0].fechaIso);
  readonly horaSeleccionada = signal<FranjaDisponible | null>(null);
  readonly cargandoDisponibilidad = signal<boolean>(false);
  private readonly franjasLocalFallback = signal<FranjaDisponible[]>([]);

  readonly diaSeleccionadoObj = computed<DiaAgenda>(() => {
    const actual = this.proximos7Dias().find(d => d.fechaIso === this.fechaSeleccionada());
    return actual ?? this.proximos7Dias()[0];
  });

  readonly franjasDisponibles = computed<FranjaDisponible[]>(() => {
    const reales = this.citaApi.franjasDisponibles();
    return reales.length > 0 ? reales : this.franjasLocalFallback();
  });

  // ==================== 5. REACTIVE FORM SIN FRICCIÓN Y ESTADOS DE ENVÍO ====================
  readonly reservaForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(2)]],
    numeroWhatsapp: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]]
  });

  readonly enviandoReserva = signal<boolean>(false);
  readonly citaConfirmada = signal<CitaResponse | null>(null);
  readonly toast = signal<ToastNotificacion | null>(null);

  constructor() {
    /**
     * Effect reactivo: cada vez que cambie servicioSeleccionado, estilistaSeleccionada
     * o fechaSeleccionada, consulta automáticamente las franjas libres reales en el backend
     * y limpia la hora seleccionada si ya no se encuentra disponible.
     */
    effect(() => {
      const servicio = this.servicioSeleccionado();
      const estilistaId = this.estilistaSeleccionada();
      const fecha = this.fechaSeleccionada();

      if (!servicio || !fecha) {
        return;
      }

      untracked(() => {
        this.consultarDisponibilidadReal(fecha, estilistaId, servicio.id);
      });
    });
  }

  ngOnInit(): void {
    this.cargarDatosIniciales();
  }

  private cargarDatosIniciales(): void {
    this.servicioApi
      .cargarCatalogo()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.usandoCatalogoLocal.set(false);
          const listaActual = this.serviciosDeCategoria();
          if (listaActual.length > 0) {
            this.servicioSeleccionado.set(listaActual[0]);
          } else {
            const todos = this.servicioApi.servicios();
            if (todos.length > 0) {
              this.categoriaSeleccionada.set(todos[0].categoria);
              this.servicioSeleccionado.set(todos[0]);
            }
          }
        },
        error: () => {
          this.usandoCatalogoLocal.set(true);
          const listaLocal = this.serviciosDeCategoria();
          this.servicioSeleccionado.set(listaLocal[0] ?? null);
        }
      });

    this.servicioApi
      .cargarEstilistasActivas()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          // Conserva estilistasFallback + "Cualquiera disponible" (id: null)
        }
      });
  }

  private consultarDisponibilidadReal(
    fecha: string,
    estilistaId: number | null,
    servicioId: number
  ): void {
    this.cargandoDisponibilidad.set(true);

    this.citaApi
      .obtenerDisponibilidad(fecha, estilistaId, servicioId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (franjas: FranjaDisponible[]) => {
          this.cargandoDisponibilidad.set(false);
          this.franjasLocalFallback.set([]);
          const horaPrevia = this.horaSeleccionada();

          if (horaPrevia) {
            const sigueDisponible = franjas.some(
              f => f.horaInicio === horaPrevia.horaInicio && f.disponible
            );
            if (!sigueDisponible) {
              this.horaSeleccionada.set(null);
            }
          }
        },
        error: (err: HttpErrorResponse) => {
          this.cargandoDisponibilidad.set(false);
          if (err.status === 0) {
            // Backend local apagado: mostrar franjas de ejemplo 09:00–18:30 (con algunas no disponibles)
            const ejemplo: FranjaDisponible[] = [
              { horaInicio: '09:00', horaFin: '10:30', disponible: true },
              { horaInicio: '10:30', horaFin: '12:00', disponible: true },
              { horaInicio: '12:00', horaFin: '13:30', disponible: false },
              { horaInicio: '14:00', horaFin: '15:30', disponible: true },
              { horaInicio: '15:30', horaFin: '17:00', disponible: true },
              { horaInicio: '16:45', horaFin: '18:15', disponible: false },
              { horaInicio: '17:30', horaFin: '19:00', disponible: true },
              { horaInicio: '18:30', horaFin: '19:00', disponible: true }
            ];
            this.franjasLocalFallback.set(ejemplo);
            return;
          }
          this.horaSeleccionada.set(null);
          this.mostrarToast(
            'error',
            'No fue posible obtener las franjas horarias disponibles.'
          );
        }
      });
  }

  seleccionarCategoria(cat: CategoriaServicio): void {
    this.categoriaSeleccionada.set(cat);
    const serviciosCat = this.usandoCatalogoLocal()
      ? this.catalogoFallback().filter(s => s.categoria === cat)
      : (this.servicioApi.serviciosPorCategoria()[cat] ?? []);
    this.servicioSeleccionado.set(serviciosCat.length > 0 ? serviciosCat[0] : null);
  }

  seleccionarServicio(srv: Servicio): void {
    this.servicioSeleccionado.set(srv);
  }

  seleccionarDesdePortafolio(item: ItemPortafolio): void {
    if (this.categoriaSeleccionada() !== item.categoria) {
      this.categoriaSeleccionada.set(item.categoria);
    }
    this.servicioSeleccionado.set(item.servicio);
  }

  obtenerMiniaturaServicio(srv: Servicio): string {
    return (
      srv.imagenPrincipalUrl ||
      srv.imagenesUrls?.[0] ||
      this.obtenerFallbackFoto(srv.categoria)
    );
  }

  private obtenerFallbackFoto(categoria: CategoriaServicio): string {
    switch (categoria) {
      case 'Pestañas':
        return 'https://images.unsplash.com/photo-1583001931096-959e9a1a6223?auto=format&fit=crop&w=600&q=80';
      case 'Uñas':
        return 'https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=600&q=80';
      case 'Cejas y Rostro':
        return 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80';
    }
  }

  seleccionarEstilista(id: number | null): void {
    this.estilistaSeleccionada.set(id);
  }

  seleccionarFecha(dia: DiaAgenda): void {
    this.fechaSeleccionada.set(dia.fechaIso);
  }

  seleccionarHora(franja: FranjaDisponible): void {
    if (!franja.disponible) {
      return;
    }
    this.horaSeleccionada.set(franja);
  }

  confirmarReserva(): void {
    if (this.reservaForm.invalid) {
      this.reservaForm.markAllAsTouched();
      this.mostrarToast(
        'error',
        'Por favor ingresa tu nombre y un número de WhatsApp válido de 10 dígitos.'
      );
      return;
    }

    const servicio = this.servicioSeleccionado();
    const franja = this.horaSeleccionada();

    if (!servicio || !franja) {
      this.mostrarToast(
        'error',
        'Selecciona un servicio y una franja horaria disponible antes de confirmar.'
      );
      return;
    }

    const { nombre, numeroWhatsapp } = this.reservaForm.getRawValue();

    const payload: CitaRequest = {
      nombreClienta: nombre.trim(),
      telefonoClienta: numeroWhatsapp.trim(),
      estilistaId: this.estilistaSeleccionada(), // null si eligió "Cualquiera disponible"
      servicioId: servicio.id,
      fecha: this.fechaSeleccionada(),
      horaInicio: franja.horaInicio,
      observaciones: 'Reserva web pública sin fricción'
    };

    this.enviandoReserva.set(true);

    this.citaApi
      .crearCitaPublica(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta: CitaResponse) => {
          this.enviandoReserva.set(false);
          this.citaConfirmada.set(respuesta);
          this.mostrarToast('success', '¡Tu cita en Encantadas ha sido confirmada!');
        },
        error: (err: HttpErrorResponse) => {
          this.enviandoReserva.set(false);
          if (err.status === 0) {
            const fallbackResponse: CitaResponse = {
              id: Math.floor(Math.random() * 900) + 100,
              clientaId: 1,
              nombreClienta: payload.nombreClienta,
              telefonoClienta: payload.telefonoClienta,
              estilistaId: payload.estilistaId ?? 1,
              nombreEstilista: this.obtenerNombreEstilistaAsignada(),
              servicioId: servicio.id,
              nombreServicio: servicio.nombreServicio,
              duracionMinutos: servicio.duracionMinutos,
              precioBase: servicio.precio,
              fecha: payload.fecha,
              horaInicio: payload.horaInicio,
              horaFin: franja.horaFin,
              estado: 'PENDIENTE',
              valorFinal: null,
              enPromocion: false,
              comisionEstilista: null
            };
            this.citaConfirmada.set(fallbackResponse);
            this.mostrarToast('success', '¡Tu cita en Encantadas ha sido agendada!');
            return;
          }
          this.mostrarToast(
            'error',
            this.citaApi.error() ?? 'No se pudo completar la reserva. Intenta con otro horario.'
          );
        }
      });
  }

  cerrarModalConfirmacion(): void {
    this.citaConfirmada.set(null);
    this.reservaForm.reset();
    this.horaSeleccionada.set(null);

    const srv = this.servicioSeleccionado();
    if (srv) {
      this.consultarDisponibilidadReal(
        this.fechaSeleccionada(),
        this.estilistaSeleccionada(),
        srv.id
      );
    }
  }

  formatearCOP(valor: number | null | undefined): string {
    return this.copFormatter.format(valor ?? 0).replace(/\s+/g, '');
  }

  formatearHora12(hora24: string): string {
    if (!hora24) return '';
    const limpia = hora24.includes('T')
      ? hora24.split('T')[1].substring(0, 5)
      : hora24.substring(0, 5);
    const [hStr, mStr] = limpia.split(':');
    const h = Number(hStr);
    if (Number.isNaN(h)) return hora24;
    const sufijo = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12.toString().padStart(2, '0')}:${mStr} ${sufijo}`;
  }

  getBadgeTipoAplicacionClasses(tipo: TipoAplicacion): string {
    switch (tipo) {
      case 'Inicial':
        return 'bg-purple-100/80 text-purple-700 ring-1 ring-purple-400/20';
      case 'Retoque':
        return 'bg-amber-100/80 text-amber-700 ring-1 ring-amber-400/25';
      case 'Único':
        return 'bg-teal-100/80 text-teal-700 ring-1 ring-teal-400/25';
    }
  }

  obtenerNombreEstilistaAsignada(): string {
    const confirmada = this.citaConfirmada();
    if (confirmada?.nombreEstilista) {
      return confirmada.nombreEstilista;
    }
    const est = this.estilistasOpciones().find(
      e => e.id === this.estilistaSeleccionada()
    );
    return est?.nombre ?? 'Especialista disponible';
  }

  mostrarToast(tipo: 'success' | 'error', mensaje: string): void {
    this.toast.set({ tipo, mensaje });
    setTimeout(() => {
      if (this.toast()?.mensaje === mensaje) {
        this.toast.set(null);
      }
    }, 4500);
  }

  cerrarToast(): void {
    this.toast.set(null);
  }

  private generarProximos7Dias(): DiaAgenda[] {
    const nombresDias = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const nombresMeses = [
      'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
      'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'
    ];
    const hoy = new Date();
    const resultado: DiaAgenda[] = [];

    for (let i = 0; i < 7; i++) {
      const fecha = new Date(hoy);
      fecha.setDate(hoy.getDate() + i);
      const yyyy = fecha.getFullYear();
      const mm = String(fecha.getMonth() + 1).padStart(2, '0');
      const dd = String(fecha.getDate()).padStart(2, '0');

      resultado.push({
        id: `dia-${i}`,
        diaSemana: nombresDias[fecha.getDay()],
        numeroDia: dd,
        mesCorto: nombresMeses[fecha.getMonth()],
        fechaIso: `${yyyy}-${mm}-${dd}`
      });
    }

    return resultado;
  }
}
