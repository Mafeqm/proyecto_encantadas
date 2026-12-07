import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule,
  FormBuilder,
  Validators
} from '@angular/forms';
import {
  LucideAngularModule,
  Users,
  Search,
  MessageCircle,
  CalendarCheck,
  Clock,
  AlertTriangle,
  Plus,
  X,
  Sparkles,
  ChevronRight,
  CheckCircle2
} from 'lucide-angular';

export type EstadoHistorialCita = 'COMPLETADA' | 'CANCELADA_POR_RETRASO' | 'CONFIRMADA';

export interface HistorialCitaClienta {
  idCita: number;
  fecha: string;
  hora: string;
  nombreServicio: string;
  nombreEstilista: string;
  estado: EstadoHistorialCita;
  valorCobrado: number;
  observaciones?: string;
}

export interface ClientaDirectorio {
  idClienta: number;
  nombre: string;
  numeroWhatsapp: string;
  fechaRegistro: string;
  visitasCompletadas: number;
  ultimaAtencion: string;
  servicioFavorito: string;
  cancelacionesPorRetraso: number;
  historial: HistorialCitaClienta[];
}

export type FiltroClientas = 'TODAS' | 'CON_RETRASOS';

const CLIENTAS_MUESTRA: ClientaDirectorio[] = [
  {
    idClienta: 101,
    nombre: 'Valentina Gómez',
    numeroWhatsapp: '+57 300 412 8890',
    fechaRegistro: '2025-11-14',
    visitasCompletadas: 14,
    ultimaAtencion: '2026-11-28',
    servicioFavorito: 'Pestañas Volumen Ruso',
    cancelacionesPorRetraso: 0,
    historial: [
      {
        idCita: 901,
        fecha: '2026-11-28',
        hora: '10:30',
        nombreServicio: 'Pestañas Volumen Ruso',
        nombreEstilista: 'Valentina Morales',
        estado: 'COMPLETADA',
        valorCobrado: 145000,
        observaciones: 'Curvatura D, longitud 12mm.'
      },
      {
        idCita: 842,
        fecha: '2026-11-05',
        hora: '14:00',
        nombreServicio: 'Lifting de Pestañas + Tinte',
        nombreEstilista: 'Valentina Morales',
        estado: 'COMPLETADA',
        valorCobrado: 85000
      },
      {
        idCita: 780,
        fecha: '2026-10-12',
        hora: '11:00',
        nombreServicio: 'Diseño & Laminado de Cejas',
        nombreEstilista: 'Sofía Mendoza',
        estado: 'COMPLETADA',
        valorCobrado: 75000
      }
    ]
  },
  {
    idClienta: 102,
    nombre: 'Mariana Restrepo',
    numeroWhatsapp: '+57 311 590 2341',
    fechaRegistro: '2026-01-22',
    visitasCompletadas: 9,
    ultimaAtencion: '2026-11-24',
    servicioFavorito: 'Retoque Micropigmentación Cejas',
    cancelacionesPorRetraso: 1,
    historial: [
      {
        idCita: 895,
        fecha: '2026-11-24',
        hora: '15:00',
        nombreServicio: 'Retoque Micropigmentación Cejas',
        nombreEstilista: 'Sofía Mendoza',
        estado: 'COMPLETADA',
        valorCobrado: 160000
      },
      {
        idCita: 830,
        fecha: '2026-10-30',
        hora: '09:30',
        nombreServicio: 'Diseño & Laminado de Cejas',
        nombreEstilista: 'Sofía Mendoza',
        estado: 'CANCELADA_POR_RETRASO',
        valorCobrado: 0,
        observaciones: 'Superó los 20 min de tolerancia.'
      }
    ]
  },
  {
    idClienta: 103,
    nombre: 'Isabela Torres',
    numeroWhatsapp: '+57 315 821 3319',
    fechaRegistro: '2026-03-19',
    visitasCompletadas: 6,
    ultimaAtencion: '2026-11-30',
    servicioFavorito: 'Uñas Acrílicas Esculpidas',
    cancelacionesPorRetraso: 0,
    historial: [
      {
        idCita: 912,
        fecha: '2026-11-30',
        hora: '16:00',
        nombreServicio: 'Uñas Acrílicas Esculpidas',
        nombreEstilista: 'Camila Restrepo',
        estado: 'COMPLETADA',
        valorCobrado: 120000,
        observaciones: 'Tono perla francés con brillo sutil.'
      },
      {
        idCita: 855,
        fecha: '2026-11-08',
        hora: '16:30',
        nombreServicio: 'Manicure Semipermanente Spa',
        nombreEstilista: 'Camila Restrepo',
        estado: 'COMPLETADA',
        valorCobrado: 65000
      }
    ]
  },
  {
    idClienta: 104,
    nombre: 'Gabriela Duarte',
    numeroWhatsapp: '+57 320 994 1020',
    fechaRegistro: '2026-05-08',
    visitasCompletadas: 4,
    ultimaAtencion: '2026-11-21',
    servicioFavorito: 'Manicure Semipermanente Spa',
    cancelacionesPorRetraso: 2,
    historial: [
      {
        idCita: 880,
        fecha: '2026-11-21',
        hora: '17:30',
        nombreServicio: 'Manicure Semipermanente Spa',
        nombreEstilista: 'Camila Restrepo',
        estado: 'COMPLETADA',
        valorCobrado: 65000
      },
      {
        idCita: 814,
        fecha: '2026-10-18',
        hora: '18:00',
        nombreServicio: 'Lifting de Pestañas + Tinte',
        nombreEstilista: 'Valentina Morales',
        estado: 'CANCELADA_POR_RETRASO',
        valorCobrado: 0,
        observaciones: 'Cancelada automáticamente por retraso (>20 min).'
      },
      {
        idCita: 752,
        fecha: '2026-09-10',
        hora: '10:00',
        nombreServicio: 'Manicure Semipermanente Spa',
        nombreEstilista: 'Camila Restrepo',
        estado: 'CANCELADA_POR_RETRASO',
        valorCobrado: 0,
        observaciones: 'Reagendada por tráfico.'
      }
    ]
  },
  {
    idClienta: 105,
    nombre: 'Daniela Salgado',
    numeroWhatsapp: '+57 304 677 5410',
    fechaRegistro: '2026-07-11',
    visitasCompletadas: 8,
    ultimaAtencion: '2026-12-01',
    servicioFavorito: 'Lifting de Pestañas + Tinte',
    cancelacionesPorRetraso: 0,
    historial: [
      {
        idCita: 920,
        fecha: '2026-12-01',
        hora: '09:30',
        nombreServicio: 'Lifting de Pestañas + Tinte',
        nombreEstilista: 'Valentina Morales',
        estado: 'COMPLETADA',
        valorCobrado: 85000
      }
    ]
  }
];

@Component({
  selector: 'app-clients-directory',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LucideAngularModule],
  templateUrl: './clients-directory.component.html'
})
export class ClientsDirectoryComponent {
  private readonly fb = inject(FormBuilder);

  readonly icons = {
    Users,
    Search,
    MessageCircle,
    CalendarCheck,
    Clock,
    AlertTriangle,
    Plus,
    X,
    Sparkles,
    ChevronRight,
    CheckCircle2
  };

  readonly iconStrokeWidth = 1.5;

  private readonly copFormatter = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0
  });

  // ==================== SIGNALS DE BÚSQUEDA, FILTRO Y MODALES ====================
  readonly clientas = signal<ClientaDirectorio[]>(CLIENTAS_MUESTRA);
  readonly busqueda = signal<string>('');
  readonly filtroActivo = signal<FiltroClientas>('TODAS');
  readonly clientaSeleccionada = signal<ClientaDirectorio | null>(null);
  readonly modalNuevaAbierto = signal<boolean>(false);

  readonly nuevaClientaForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
    numeroWhatsapp: [
      '+57 ',
      [Validators.required, Validators.pattern(/^\+?[0-9\s-]{8,20}$/)]
    ],
    servicioFavorito: ['Pestañas Volumen Ruso', [Validators.required]]
  });

  // ==================== COMPUTED SIGNALS ====================
  readonly clientasFiltradas = computed<ClientaDirectorio[]>(() => {
    const query = this.busqueda().trim().toLowerCase();
    const queryDigitos = query.replace(/\D/g, '');
    const filtro = this.filtroActivo();

    return this.clientas().filter(clienta => {
      if (filtro === 'CON_RETRASOS' && clienta.cancelacionesPorRetraso === 0) {
        return false;
      }

      if (!query) {
        return true;
      }

      const coincideNombre = clienta.nombre.toLowerCase().includes(query);
      const telefonoNormalizado = clienta.numeroWhatsapp.replace(/\D/g, '');
      const coincideWhatsapp =
        clienta.numeroWhatsapp.toLowerCase().includes(query) ||
        (queryDigitos.length > 0 && telefonoNormalizado.includes(queryDigitos));

      return coincideNombre || coincideWhatsapp;
    });
  });

  readonly totalClientas = computed<number>(() => this.clientas().length);

  readonly totalVisitasAcumuladas = computed<number>(() =>
    this.clientas().reduce((acc, c) => acc + c.visitasCompletadas, 0)
  );

  readonly clientasConRetrasosCount = computed<number>(
    () => this.clientas().filter(c => c.cancelacionesPorRetraso > 0).length
  );

  readonly totalInvertidoClientaSeleccionada = computed<number>(() => {
    const clienta = this.clientaSeleccionada();
    if (!clienta) {
      return 0;
    }
    return clienta.historial
      .filter(h => h.estado === 'COMPLETADA')
      .reduce((acc, h) => acc + h.valorCobrado, 0);
  });

  // ==================== ACCIONES ====================
  onBuscarInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.busqueda.set(input.value);
  }

  actualizarBusqueda(valor: string): void {
    this.busqueda.set(valor);
  }

  abrirHistorial(clienta: ClientaDirectorio): void {
    this.clientaSeleccionada.set(clienta);
  }

  cerrarHistorial(): void {
    this.clientaSeleccionada.set(null);
  }

  abrirModalNuevaClienta(): void {
    this.nuevaClientaForm.reset({
      nombre: '',
      numeroWhatsapp: '+57 ',
      servicioFavorito: 'Pestañas Volumen Ruso'
    });
    this.modalNuevaAbierto.set(true);
  }

  cerrarModalNuevaClienta(): void {
    this.modalNuevaAbierto.set(false);
  }

  guardarNuevaClienta(): void {
    if (this.nuevaClientaForm.invalid) {
      this.nuevaClientaForm.markAllAsTouched();
      return;
    }

    const { nombre, numeroWhatsapp, servicioFavorito } =
      this.nuevaClientaForm.getRawValue();
    const hoyIso = new Date().toISOString().split('T')[0];

    const nueva: ClientaDirectorio = {
      idClienta: Date.now(),
      nombre: nombre.trim(),
      numeroWhatsapp: numeroWhatsapp.trim(),
      fechaRegistro: hoyIso,
      visitasCompletadas: 0,
      ultimaAtencion: hoyIso,
      servicioFavorito,
      cancelacionesPorRetraso: 0,
      historial: []
    };

    this.clientas.update(lista => [nueva, ...lista]);
    this.cerrarModalNuevaClienta();
  }

  generarEnlaceWhatsapp(numeroWhatsapp: string, nombreClienta?: string): string {
    const soloDigitos = numeroWhatsapp.replace(/\D/g, '');
    if (!nombreClienta) {
      return `https://wa.me/${soloDigitos}`;
    }
    const mensaje = encodeURIComponent(
      `Hola ${nombreClienta}, te escribimos de Encantadas Beauty Studio ✨`
    );
    return `https://wa.me/${soloDigitos}?text=${mensaje}`;
  }

  obtenerIniciales(nombre: string): string {
    const partes = nombre.trim().split(/\s+/);
    if (partes.length >= 2) {
      return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
    }
    return nombre.slice(0, 2).toUpperCase();
  }

  formatearFechaCorta(fechaIso: string): string {
    const parsed = new Date(`${fechaIso}T12:00:00`);
    if (Number.isNaN(parsed.getTime())) {
      return fechaIso;
    }
    return new Intl.DateTimeFormat('es-CO', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(parsed);
  }

  formatearCOP(valor: number): string {
    return this.copFormatter.format(valor).replace(/\s+/g, '');
  }
}
