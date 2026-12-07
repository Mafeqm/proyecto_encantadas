import {
  Component,
  DestroyRef,
  signal,
  computed,
  effect,
  inject,
  untracked
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  LucideAngularModule,
  CalendarCheck,
  TrendingUp,
  Sparkles,
  Users,
  Clock,
  ArrowUpRight,
  Award,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  AlertTriangle,
  CheckCircle2,
  Percent
} from 'lucide-angular';
import { CitaApiService } from '../../core/services/cita-api.service';
import { CitaResponse, EstadoCitaCodigo } from '../../core/models/cita.model';

export type EstadoEstilista = 'Disponible' | 'En Sesión' | 'En Descanso';

export interface EstilistaHoy {
  id: number;
  nombre: string;
  especialidad: string;
  avatarUrl: string;
  estado: EstadoEstilista;
  proximaHora?: string;
}

export interface ServicioPopular {
  nombre: string;
  reservasCount: number;
  porcentaje: number;
  acento: 'teal' | 'purple';
}

export interface DiaCalendario {
  numero: number | null;
  fechaIso: string | null;
  tieneCitas?: boolean;
  tipoIndicador?: 'amber' | 'teal';
}

export interface ToastDashboard {
  tipo: 'success' | 'error';
  mensaje: string;
}

@Component({
  selector: 'app-dashboard-home',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  templateUrl: './dashboard-home.component.html'
})
export class DashboardHomeComponent {
  private readonly destroyRef = inject(DestroyRef);
  readonly citaApi = inject(CitaApiService);

  readonly icons = {
    CalendarCheck,
    TrendingUp,
    Sparkles,
    Users,
    Clock,
    ArrowUpRight,
    Award,
    ChevronLeft,
    ChevronRight,
    Check,
    X,
    AlertTriangle,
    CheckCircle2,
    Percent
  };

  readonly iconStrokeWidth = 1.5;

  private readonly copFormatter = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0
  });

  // ==================== 1. MINI CALENDARIO Y FECHA SELECCIONADA (effect) ====================
  private readonly fechaHoy = new Date();
  readonly anioActual = signal<number>(this.fechaHoy.getFullYear());
  readonly mesIndexActual = signal<number>(this.fechaHoy.getMonth()); // 0-11
  readonly selectedDate = signal<string>(this.toIsoDate(this.fechaHoy));

  readonly diasSemana = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

  readonly mesActualLabel = computed<string>(() => {
    const nombresMeses = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    return `${nombresMeses[this.mesIndexActual()]} ${this.anioActual()}`;
  });

  readonly diaSeleccionadoNumero = computed<number>(() => {
    const partes = this.selectedDate().split('-');
    return Number(partes[2] ?? this.fechaHoy.getDate());
  });
  readonly selectedDay = this.diaSeleccionadoNumero;

  readonly diasCalendario = computed<DiaCalendario[]>(() => {
    const anio = this.anioActual();
    const mes = this.mesIndexActual();
    const primerDiaSemana = new Date(anio, mes, 1).getDay();
    const totalDiasMes = new Date(anio, mes + 1, 0).getDate();
    const diasConCitasMuestra = new Set<number>(
      this.citasMuestra().map(c => Number(c.fecha.split('-')[2]))
    );

    const celdas: DiaCalendario[] = [];
    for (let i = 0; i < primerDiaSemana; i++) {
      celdas.push({ numero: null, fechaIso: null });
    }

    for (let dia = 1; dia <= totalDiasMes; dia++) {
      const mm = String(mes + 1).padStart(2, '0');
      const dd = String(dia).padStart(2, '0');
      const fechaIso = `${anio}-${mm}-${dd}`;
      const tieneMuestra = diasConCitasMuestra.has(dia);
      const esDiaConcurrido = dia % 3 === 0 || dia === this.fechaHoy.getDate();

      celdas.push({
        numero: dia,
        fechaIso,
        tieneCitas: tieneMuestra || dia % 2 === 0,
        tipoIndicador: esDiaConcurrido ? 'amber' : 'teal'
      });
    }

    return celdas;
  });

  // ==================== 2. CITAS DEL DÍA Y KPIs DINÁMICOS CON computed() ====================
  readonly backendConectado = signal<boolean>(true);

  private readonly avataresEstilistas: Readonly<Record<string, string>> = {
    'Valentina Morales': 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    'Camila Restrepo': 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80',
    'Sofía Mendoza': 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=200&q=80',
    'Isabela Vargas': 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
    'Mariana Duarte': 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80'
  };

  /** Signal con citas de muestra para visualización inmediata y filtrado reactivo cuando no hay backend activo */
  readonly citasMuestra = signal<CitaResponse[]>(this.construirCitasMuestra());

  /** Computed Signal que expone citas reales del backend o filtra citasMuestra por el día seleccionado */
  readonly citasDelDia = computed<CitaResponse[]>(() => {
    if (this.backendConectado()) {
      return this.citaApi.citasDelDia();
    }
    const day = this.selectedDay();
    return this.citasMuestra().filter(c => Number(c.fecha.split('-')[2]) === day);
  });

  /** Total de reservas del día */
  readonly totalReservasDia = computed<number>(() => this.citasDelDia().length);
  readonly variacionReservas = signal<string>('+12%');

  /** Ingresos totales del día (suma de valorFinal o precioBase en citas COMPLETADA / CONFIRMADA) */
  readonly ingresosTotalesDia = computed<number>(() =>
    this.citasDelDia()
      .filter(c => c.estado === 'COMPLETADA' || c.estado === 'CONFIRMADA')
      .reduce((acc, c) => acc + (c.valorFinal ?? c.precioBase ?? 0), 0)
  );

  /** Total de comisiones acumuladas de estilistas en el día */
  readonly comisionesTotalesDia = computed<number>(() =>
    this.citasDelDia()
      .filter(c => c.estado === 'COMPLETADA')
      .reduce((acc, c) => acc + (c.comisionEstilista ?? 0), 0)
  );

  /** Conteo de servicios más solicitados para alimentar las barras de progreso */
  readonly serviciosMasSolicitados = computed<ServicioPopular[]>(() => {
    const citas = this.citasDelDia();
    if (citas.length === 0) {
      return [];
    }

    const conteo = new Map<string, number>();
    for (const cita of citas) {
      const nombre = cita.nombreServicio || 'Servicio Encantadas';
      conteo.set(nombre, (conteo.get(nombre) ?? 0) + 1);
    }

    const total = citas.length;
    return Array.from(conteo.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([nombre, reservasCount], index) => ({
        nombre,
        reservasCount,
        porcentaje: Math.min(100, Math.round((reservasCount / total) * 100)),
        acento: index % 2 === 0 ? 'teal' : 'purple'
      }));
  });

  readonly servicioLider = computed<string>(() => {
    const top = this.serviciosMasSolicitados();
    return top.length > 0 ? top[0].nombre : 'Sin registros en esta fecha';
  });

  // ==================== 3. MODALES DE ACCIONES RÁPIDAS Y TOAST ====================
  readonly citaParaCompletar = signal<CitaResponse | null>(null);
  readonly aplicaPromocionModal = signal<boolean>(false);
  readonly citaParaCancelarId = signal<number | null>(null);
  readonly procesandoAccionId = signal<number | null>(null);
  readonly toast = signal<ToastDashboard | null>(null);

  // ==================== 4. ESTADO DE ESTILISTAS ====================
  readonly estilistasHoy = signal<EstilistaHoy[]>([
    {
      id: 1,
      nombre: 'Valentina Morales',
      especialidad: 'Especialista en Mirada & Pestañas',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      estado: 'En Sesión',
      proximaHora: 'Turno activo'
    },
    {
      id: 2,
      nombre: 'Camila Restrepo',
      especialidad: 'Nail Artist Senior',
      avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80',
      estado: 'Disponible',
      proximaHora: 'Recepción inmediata'
    },
    {
      id: 3,
      nombre: 'Sofía Mendoza',
      especialidad: 'Micropigmentación & Cejas',
      avatarUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=200&q=80',
      estado: 'En Sesión',
      proximaHora: 'Turno activo'
    },
    {
      id: 4,
      nombre: 'Isabela Vargas',
      especialidad: 'Colorimetría & Balayage',
      avatarUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
      estado: 'En Descanso',
      proximaHora: 'Regresa 02:00 PM'
    },
    {
      id: 5,
      nombre: 'Mariana Duarte',
      especialidad: 'Manicura Rusa & Spa',
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80',
      estado: 'Disponible',
      proximaHora: 'Recepción inmediata'
    }
  ]);

  readonly estilistasDisponiblesCount = computed<number>(
    () => this.estilistasHoy().filter(e => e.estado === 'Disponible').length
  );

  constructor() {
    /**
     * Effect reactivo: cada vez que selectedDate cambia en el Mini Calendario,
     * invoca CitaApiService.obtenerCitasPorFecha(fecha) y actualiza las citas del día.
     */
    effect(() => {
      const fecha = this.selectedDate();
      untracked(() => {
        this.cargarCitasDeFecha(fecha);
      });
    });
  }

  private cargarCitasDeFecha(fecha: string): void {
    this.citaApi
      .obtenerCitasPorFecha(fecha)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.backendConectado.set(true);
        },
        error: () => {
          this.backendConectado.set(false);
          this.mostrarToast(
            'error',
            `Mostrando agenda local de muestra para ${fecha} (backend desconectado).`
          );
        }
      });
  }

  seleccionarDia(dia: DiaCalendario): void {
    if (dia.fechaIso) {
      this.selectedDate.set(dia.fechaIso);
    }
  }

  cambiarMes(delta: number): void {
    let nuevoMes = this.mesIndexActual() + delta;
    let nuevoAnio = this.anioActual();

    if (nuevoMes < 0) {
      nuevoMes = 11;
      nuevoAnio--;
    } else if (nuevoMes > 11) {
      nuevoMes = 0;
      nuevoAnio++;
    }

    this.mesIndexActual.set(nuevoMes);
    this.anioActual.set(nuevoAnio);

    const mm = String(nuevoMes + 1).padStart(2, '0');
    this.selectedDate.set(`${nuevoAnio}-${mm}-01`);
  }

  // ==================== ACCIÓN 1: COMPLETAR CITA (MINI-MODAL GLASSMORPHISM) ====================
  abrirModalCompletar(cita: CitaResponse): void {
    this.citaParaCompletar.set(cita);
    this.aplicaPromocionModal.set(Boolean(cita.enPromocion));
  }

  cerrarModalCompletar(): void {
    this.citaParaCompletar.set(null);
    this.aplicaPromocionModal.set(false);
  }

  togglePromocionModal(): void {
    this.aplicaPromocionModal.update(v => !v);
  }

  confirmarCompletarCita(): void {
    const cita = this.citaParaCompletar();
    if (!cita) return;

    const enPromocion = this.aplicaPromocionModal();
    this.procesandoAccionId.set(cita.id);

    this.citaApi
      .completarCita(cita.id, enPromocion, cita.valorFinal ?? cita.precioBase)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.procesandoAccionId.set(null);
          this.cerrarModalCompletar();
          this.mostrarToast(
            'success',
            `Cita de ${cita.nombreClienta} completada (${enPromocion ? '50%' : '45%'} comisión aplicada).`
          );
        },
        error: () => {
          this.procesandoAccionId.set(null);
          this.mostrarToast(
            'error',
            this.citaApi.error() ?? 'No fue posible completar la cita.'
          );
        }
      });
  }

  // ==================== ACCIÓN 2: CANCELAR POR RETRASO (CONFIRMACIÓN RÁPIDA) ====================
  solicitarCancelarPorRetraso(id: number): void {
    this.citaParaCancelarId.set(id);
  }

  abortarCancelacion(): void {
    this.citaParaCancelarId.set(null);
  }

  confirmarCancelarPorRetraso(cita: CitaResponse): void {
    this.procesandoAccionId.set(cita.id);

    this.citaApi
      .cancelarPorRetraso(cita.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.procesandoAccionId.set(null);
          this.citaParaCancelarId.set(null);
          this.mostrarToast(
            'success',
            `La cita de ${cita.nombreClienta} fue marcada como Cancelada por retraso.`
          );
        },
        error: () => {
          this.procesandoAccionId.set(null);
          this.mostrarToast(
            'error',
            this.citaApi.error() ?? 'No se pudo cancelar la cita por retraso.'
          );
        }
      });
  }

  // ==================== UTILIDADES DE FORMATO Y ESTILO ====================
  formatearCOP(valor: number | null | undefined): string {
    return this.copFormatter.format(valor ?? 0).replace(/\s+/g, '');
  }

  formatearHora(horaStr: string): string {
    if (!horaStr) return '';
    const limpia = horaStr.includes('T')
      ? horaStr.split('T')[1].substring(0, 5)
      : horaStr.substring(0, 5);
    const [hStr, mStr] = limpia.split(':');
    const h = Number(hStr);
    if (Number.isNaN(h)) return horaStr;
    const sufijo = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12.toString().padStart(2, '0')}:${mStr} ${sufijo}`;
  }

  esCitaAccionable(estado: EstadoCitaCodigo): boolean {
    return estado === 'PENDIENTE' || estado === 'CONFIRMADA';
  }

  getEstadoCitaLabel(estado: EstadoCitaCodigo): string {
    switch (estado) {
      case 'PENDIENTE':
        return 'Pendiente';
      case 'CONFIRMADA':
        return 'Confirmada';
      case 'COMPLETADA':
        return 'Completada';
      case 'CANCELADA_POR_RETRASO':
        return 'Cancelada por retraso';
    }
  }

  getEstadoCitaBadgeClasses(estado: EstadoCitaCodigo): string {
    switch (estado) {
      case 'COMPLETADA':
        return 'bg-teal-100/85 text-teal-700 ring-1 ring-teal-500/20';
      case 'CONFIRMADA':
        return 'bg-purple-100/85 text-purple-700 ring-1 ring-purple-500/20';
      case 'PENDIENTE':
        return 'bg-amber-100/85 text-amber-700 ring-1 ring-amber-500/20';
      case 'CANCELADA_POR_RETRASO':
        return 'bg-rose-100/85 text-rose-700 ring-1 ring-rose-500/20';
    }
  }

  getEstadoBadgeClasses(estado: EstadoEstilista): string {
    switch (estado) {
      case 'Disponible':
        return 'bg-teal-100/80 text-teal-700 ring-1 ring-teal-500/15';
      case 'En Sesión':
        return 'bg-purple-100/80 text-purple-700 ring-1 ring-purple-500/15';
      case 'En Descanso':
        return 'bg-amber-100/80 text-amber-700 ring-1 ring-amber-500/15';
    }
  }

  getEstadoDotClasses(estado: EstadoEstilista): string {
    switch (estado) {
      case 'Disponible':
        return 'bg-teal-500';
      case 'En Sesión':
        return 'bg-purple-500';
      case 'En Descanso':
        return 'bg-amber-400';
    }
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

  getAvatarEstilista(nombreEstilista: string): string {
    return (
      this.avataresEstilistas[nombreEstilista] ??
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'
    );
  }

  private construirCitasMuestra(): CitaResponse[] {
    const hoyDia = this.fechaHoy.getDate();
    const anio = this.fechaHoy.getFullYear();
    const mm = String(this.fechaHoy.getMonth() + 1).padStart(2, '0');
    const fechaHoyIso = `${anio}-${mm}-${String(hoyDia).padStart(2, '0')}`;
    const diaSiguiente = hoyDia < 28 ? hoyDia + 1 : 1;
    const fechaMananaIso = `${anio}-${mm}-${String(diaSiguiente).padStart(2, '0')}`;

    return [
      {
        id: 1,
        clientaId: 11,
        nombreClienta: 'Lucía Fernández',
        telefonoClienta: '3004128890',
        estilistaId: 1,
        nombreEstilista: 'Valentina Morales',
        servicioId: 50,
        nombreServicio: 'Pestañas Volumen Ruso',
        duracionMinutos: 90,
        precioBase: 130000,
        fecha: fechaHoyIso,
        horaInicio: '09:30',
        horaFin: '11:00',
        estado: 'COMPLETADA',
        valorFinal: 130000,
        enPromocion: false,
        comisionEstilista: 58500
      },
      {
        id: 2,
        clientaId: 12,
        nombreClienta: 'Paula Andrea Gómez',
        telefonoClienta: '3115902341',
        estilistaId: 2,
        nombreEstilista: 'Camila Restrepo',
        servicioId: 5,
        nombreServicio: 'Semipermanentes - Manos',
        duracionMinutos: 90,
        precioBase: 45000,
        fecha: fechaHoyIso,
        horaInicio: '11:00',
        horaFin: '12:30',
        estado: 'CONFIRMADA',
        valorFinal: null,
        enPromocion: false,
        comisionEstilista: null
      },
      {
        id: 3,
        clientaId: 13,
        nombreClienta: 'Daniela Ospina',
        telefonoClienta: '3158213319',
        estilistaId: 3,
        nombreEstilista: 'Sofía Mendoza',
        servicioId: 40,
        nombreServicio: 'Laminado de cejas + diseño',
        duracionMinutos: 60,
        precioBase: 80000,
        fecha: fechaHoyIso,
        horaInicio: '14:30',
        horaFin: '15:30',
        estado: 'PENDIENTE',
        valorFinal: null,
        enPromocion: false,
        comisionEstilista: null
      },
      {
        id: 4,
        clientaId: 14,
        nombreClienta: 'Carolina Jaramillo',
        telefonoClienta: '3209941020',
        estilistaId: 5,
        nombreEstilista: 'Mariana Duarte',
        servicioId: 14,
        nombreServicio: 'Acrílico Talla 1-2',
        duracionMinutos: 120,
        precioBase: 90000,
        fecha: fechaMananaIso,
        horaInicio: '10:00',
        horaFin: '12:00',
        estado: 'CONFIRMADA',
        valorFinal: null,
        enPromocion: false,
        comisionEstilista: null
      }
    ];
  }

  private toIsoDate(date: Date): string {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
}
