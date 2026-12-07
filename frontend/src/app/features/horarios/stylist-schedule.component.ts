import {
  Component,
  OnInit,
  DestroyRef,
  inject,
  signal,
  computed,
  effect,
  untracked
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule,
  FormBuilder,
  Validators,
  AbstractControl,
  ValidationErrors,
  ValidatorFn
} from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  LucideAngularModule,
  CalendarOff,
  Clock,
  Calendar,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  UserCheck,
  Plus,
  X
} from 'lucide-angular';
import { AuthService } from '../../core/auth/auth.service';
import { BloqueoHorarioService } from '../../core/services/bloqueo-horario.service';
import { ServicioApiService } from '../../core/services/servicio-api.service';
import { Estilista } from '../../core/models/estilista.model';
import {
  BloqueoHorario,
  CrearBloqueoHorarioRequest
} from '../../core/models/bloqueo-horario.model';

export interface CitaAgendadaEjemplo {
  id: number;
  estilistaId: number;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  nombreClienta: string;
  nombreServicio: string;
}

export type AtajoBloqueo = 'MANANA' | 'TARDE' | 'TODO_EL_DIA' | 'PERSONALIZADO';

export interface AtajoOpcion {
  codigo: AtajoBloqueo;
  etiqueta: string;
  descripcion: string;
  horaInicio: string;
  horaFin: string;
}

/**
 * Validador de rango horario: garantiza que horaInicio < horaFin y que ambos estén entre 09:00 y 19:00
 */
const rangoHorarioValidator: ValidatorFn = (
  group: AbstractControl
): ValidationErrors | null => {
  const inicio = group.get('horaInicio')?.value as string | undefined;
  const fin = group.get('horaFin')?.value as string | undefined;

  if (!inicio || !fin) {
    return null;
  }

  if (inicio < '09:00' || fin > '19:00') {
    return { fueraDeHorarioOperativo: true };
  }

  if (inicio >= fin) {
    return { rangoInvalido: true };
  }

  return null;
};

@Component({
  selector: 'app-stylist-schedule',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    LucideAngularModule
  ],
  templateUrl: './stylist-schedule.component.html'
})
export class StylistScheduleComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  readonly authService = inject(AuthService);
  readonly bloqueoService = inject(BloqueoHorarioService);
  readonly servicioApi = inject(ServicioApiService);

  readonly icons = {
    CalendarOff,
    Clock,
    Calendar,
    Trash2,
    AlertTriangle,
    CheckCircle2,
    Sparkles,
    UserCheck,
    Plus,
    X
  };

  readonly iconStrokeWidth = 1.5;

  // ==================== 1. ROL Y SELECTOR CONDICIONAL DE ESTILISTA ====================
  readonly isAdmin = computed<boolean>(() => this.authService.userRole() === 'ADMIN');

  private readonly fallbackEstilistas: Estilista[] = [
    {
      id: 1,
      nombre: 'Valentina Morales',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      activa: true
    },
    {
      id: 2,
      nombre: 'Camila Restrepo',
      avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80',
      activa: true
    },
    {
      id: 3,
      nombre: 'Sofía Mendoza',
      avatarUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=200&q=80',
      activa: true
    },
    {
      id: 4,
      nombre: 'Mariana Duarte',
      avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80',
      activa: true
    }
  ];

  readonly estilistasDisponibles = computed<Estilista[]>(() => {
    const cargadas = this.servicioApi.estilistasActivas();
    return cargadas.length > 0 ? cargadas : this.fallbackEstilistas;
  });

  readonly estilistaActivaId = signal<number>(
    this.authService.currentUser()?.estilistaId ?? 1
  );

  readonly estilistaSeleccionadaObj = computed<Estilista | undefined>(() =>
    this.estilistasDisponibles().find(e => e.id === this.estilistaActivaId())
  );

  // ==================== 2. ATAJOS RÁPIDOS E INTERVALOS DE 30 MIN (09:00 a 19:00) ====================
  readonly fechaMinima = this.obtenerFechaHoyIso();

  readonly atajos: readonly AtajoOpcion[] = [
    {
      codigo: 'MANANA',
      etiqueta: 'Mañana',
      descripcion: '09:00 a 13:00',
      horaInicio: '09:00',
      horaFin: '13:00'
    },
    {
      codigo: 'TARDE',
      etiqueta: 'Tarde',
      descripcion: '14:00 a 19:00',
      horaInicio: '14:00',
      horaFin: '19:00'
    },
    {
      codigo: 'TODO_EL_DIA',
      etiqueta: 'Todo el día',
      descripcion: '09:00 a 19:00',
      horaInicio: '09:00',
      horaFin: '19:00'
    },
    {
      codigo: 'PERSONALIZADO',
      etiqueta: 'Personalizado',
      descripcion: 'Elegir horas',
      horaInicio: '10:00',
      horaFin: '12:00'
    }
  ];

  readonly atajoSeleccionado = signal<AtajoBloqueo>('MANANA');

  readonly intervalosHorario: readonly string[] = this.generarIntervalos30Min();

  // ==================== 3. FORMULARIO REACTIVO DE BLOQUEO ====================
  readonly bloqueoForm = this.fb.nonNullable.group(
    {
      fecha: [this.fechaMinima, [Validators.required]],
      horaInicio: ['09:00', [Validators.required]],
      horaFin: ['13:00', [Validators.required]],
      motivo: ['']
    },
    { validators: [rangoHorarioValidator] }
  );

  readonly conflicto409Mensaje = signal<string | null>(null);
  readonly exitoMensaje = signal<string | null>(null);
  readonly eliminandoId = signal<number | null>(null);
  private readonly backendConectado = signal<boolean>(true);

  /** Citas de ejemplo para detectar colisiones en vista local si el backend está desconectado */
  readonly citasAgendadasEjemplo = signal<CitaAgendadaEjemplo[]>([
    {
      id: 101,
      estilistaId: 1,
      fecha: this.fechaMinima,
      horaInicio: '10:00',
      horaFin: '11:30',
      nombreClienta: 'Lucía Fernández',
      nombreServicio: 'Pestañas Volumen Ruso'
    },
    {
      id: 102,
      estilistaId: 2,
      fecha: this.fechaMinima,
      horaInicio: '15:00',
      horaFin: '16:30',
      nombreClienta: 'Paula Andrea Gómez',
      nombreServicio: 'Semipermanentes - Manos'
    }
  ]);

  private readonly bloqueosLocales = signal<BloqueoHorario[]>([
    {
      id: 9001,
      estilistaId: 1,
      fecha: this.fechaMinima,
      horaInicio: '13:00',
      horaFin: '14:00',
      motivo: 'Hora de almuerzo'
    }
  ]);

  /** Lista de bloqueos activos ordenada cronológicamente */
  readonly bloqueosActivos = computed<BloqueoHorario[]>(() => {
    if (this.backendConectado()) {
      return this.bloqueoService.bloqueosOrdenados();
    }
    const estId = this.estilistaActivaId();
    return this.bloqueosLocales()
      .filter(b => b.estilistaId === estId)
      .sort((a, b) => {
        const cmp = a.fecha.localeCompare(b.fecha);
        return cmp !== 0 ? cmp : a.horaInicio.localeCompare(b.horaInicio);
      });
  });

  constructor() {
    /**
     * Effect reactivo: cuando cambia la estilista seleccionada, carga su lista de bloqueos activos.
     */
    effect(() => {
      const idEstilista = this.estilistaActivaId();
      untracked(() => {
        this.cargarBloqueosDeEstilista(idEstilista);
      });
    });
  }

  ngOnInit(): void {
    // Si el rol es ESTILISTA, bloquea automáticamente la vista a su propio ID
    const user = this.authService.currentUser();
    if (user?.rol === 'ESTILISTA' && user.estilistaId) {
      this.estilistaActivaId.set(user.estilistaId);
    }

    if (this.isAdmin()) {
      this.servicioApi
        .cargarEstilistasActivas()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          error: () => {
            // Conserva fallbackEstilistas si el endpoint aún no responde
          }
        });
    }
  }

  seleccionarEstilista(id: number): void {
    if (!this.isAdmin()) {
      return;
    }
    this.conflicto409Mensaje.set(null);
    this.estilistaActivaId.set(id);
  }

  seleccionarAtajo(atajo: AtajoOpcion): void {
    this.atajoSeleccionado.set(atajo.codigo);
    this.conflicto409Mensaje.set(null);
    this.bloqueoForm.patchValue({
      horaInicio: atajo.horaInicio,
      horaFin: atajo.horaFin
    });
  }

  guardarBloqueo(): void {
    this.conflicto409Mensaje.set(null);
    this.exitoMensaje.set(null);

    if (this.bloqueoForm.invalid) {
      this.bloqueoForm.markAllAsTouched();
      return;
    }

    const { fecha, horaInicio, horaFin, motivo } = this.bloqueoForm.getRawValue();
    if (fecha < this.fechaMinima) {
      this.bloqueoForm.controls.fecha.setErrors({ fechaPasada: true });
      return;
    }

    const payload: CrearBloqueoHorarioRequest = {
      estilistaId: this.estilistaActivaId(),
      fecha,
      horaInicio,
      horaFin,
      motivo: motivo.trim() || 'Bloqueo de agenda operativa'
    };

    const choqueEjemplo = this.buscarChoqueConCitaEjemplo(payload);
    if (choqueEjemplo && !this.backendConectado()) {
      this.conflicto409Mensaje.set(
        `Conflicto de horario: ${choqueEjemplo.nombreClienta} tiene una cita de ${choqueEjemplo.nombreServicio} de ${this.formatearHora12(choqueEjemplo.horaInicio)} a ${this.formatearHora12(choqueEjemplo.horaFin)}.`
      );
      return;
    }

    this.bloqueoService
      .crear(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.backendConectado.set(true);
          this.exitoMensaje.set(
            `Horario bloqueado (${horaInicio} - ${horaFin}). Esas horas ya no aparecerán disponibles para las clientas.`
          );
          this.bloqueoForm.patchValue({ motivo: '' });
          setTimeout(() => this.exitoMensaje.set(null), 4500);
        },
        error: (err: HttpErrorResponse) => {
          if (err.status === 409) {
            this.conflicto409Mensaje.set(
              err.error?.message ??
                'No es posible bloquear esta franja porque ya existen citas agendadas con clientas en ese horario.'
            );
            return;
          }

          if (err.status === 0) {
            this.backendConectado.set(false);
            if (choqueEjemplo) {
              this.conflicto409Mensaje.set(
                `Conflicto de horario: ${choqueEjemplo.nombreClienta} tiene una cita de ${choqueEjemplo.nombreServicio} de ${this.formatearHora12(choqueEjemplo.horaInicio)} a ${this.formatearHora12(choqueEjemplo.horaFin)}.`
              );
              return;
            }
            const nuevoLocal: BloqueoHorario = {
              id: Date.now(),
              ...payload
            };
            this.bloqueosLocales.update(lista => [...lista, nuevoLocal]);
            this.exitoMensaje.set(
              `Horario bloqueado (${horaInicio} - ${horaFin}) en agenda local.`
            );
            this.bloqueoForm.patchValue({ motivo: '' });
            setTimeout(() => this.exitoMensaje.set(null), 4500);
            return;
          }

          this.conflicto409Mensaje.set(
            err.error?.message ?? 'Ocurrió un error al intentar guardar el bloqueo de horario.'
          );
        }
      });
  }

  eliminarBloqueo(bloqueo: BloqueoHorario): void {
    this.eliminandoId.set(bloqueo.id);
    this.conflicto409Mensaje.set(null);

    if (!this.backendConectado()) {
      this.bloqueosLocales.update(lista => lista.filter(b => b.id !== bloqueo.id));
      this.eliminandoId.set(null);
      this.exitoMensaje.set(
        'Bloqueo eliminado. Las horas han sido liberadas nuevamente en la vista pública.'
      );
      setTimeout(() => this.exitoMensaje.set(null), 4000);
      return;
    }

    this.bloqueoService
      .eliminar(bloqueo.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.eliminandoId.set(null);
          this.exitoMensaje.set(
            'Bloqueo eliminado. Las horas han sido liberadas nuevamente en la vista pública.'
          );
          setTimeout(() => this.exitoMensaje.set(null), 4000);
        },
        error: () => {
          this.eliminandoId.set(null);
          this.conflicto409Mensaje.set('No se pudo eliminar el bloqueo seleccionado.');
        }
      });
  }

  formatearFechaLegible(fechaIso: string): string {
    if (!fechaIso) return '';
    const limpia = fechaIso.split('T')[0];
    const [yyyy, mm, dd] = limpia.split('-').map(Number);
    if (!yyyy || !mm || !dd) return fechaIso;

    const date = new Date(yyyy, mm - 1, dd);
    return new Intl.DateTimeFormat('es-CO', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(date);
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

  private cargarBloqueosDeEstilista(estilistaId: number): void {
    this.bloqueoService
      .listarPorEstilista(estilistaId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.backendConectado.set(true);
        },
        error: (err: HttpErrorResponse) => {
          if (err.status === 0) {
            this.backendConectado.set(false);
          }
        }
      });
  }

  private buscarChoqueConCitaEjemplo(
    bloqueo: CrearBloqueoHorarioRequest
  ): CitaAgendadaEjemplo | undefined {
    return this.citasAgendadasEjemplo().find(
      cita =>
        cita.estilistaId === bloqueo.estilistaId &&
        cita.fecha === bloqueo.fecha &&
        bloqueo.horaInicio < cita.horaFin &&
        bloqueo.horaFin > cita.horaInicio
    );
  }

  private generarIntervalos30Min(): string[] {
    const slots: string[] = [];
    for (let hora = 9; hora <= 19; hora++) {
      const h = String(hora).padStart(2, '0');
      slots.push(`${h}:00`);
      if (hora < 19) {
        slots.push(`${h}:30`);
      }
    }
    return slots;
  }

  private obtenerFechaHoyIso(): string {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, '0');
    const dd = String(hoy.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
}
