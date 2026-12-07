import { Component, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule,
  FormBuilder,
  Validators
} from '@angular/forms';
import {
  LucideAngularModule,
  Plus,
  Sparkles,
  Phone,
  Percent,
  CheckCircle2,
  Clock,
  Coffee,
  X,
  UserPlus
} from 'lucide-angular';

export type EstadoEstilistaVivo = 'DISPONIBLE' | 'EN_SESION' | 'EN_DESCANSO';

export interface EstilistaEquipo {
  idEstilista: number;
  nombre: string;
  especialidad: string;
  telefono: string;
  avatarUrl: string;
  estado: EstadoEstilistaVivo;
  comisionNormal: number;
  comisionPromocion: number;
  citasHoy: number;
}

export interface OpcionEstadoEstilista {
  codigo: EstadoEstilistaVivo;
  etiqueta: string;
}

const EQUIPO_MUESTRA: EstilistaEquipo[] = [
  {
    idEstilista: 1,
    nombre: 'Valentina Morales',
    especialidad: 'Especialista en Mirada & Pestañas',
    telefono: '+57 301 440 1290',
    avatarUrl:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80',
    estado: 'EN_SESION',
    comisionNormal: 45,
    comisionPromocion: 50,
    citasHoy: 5
  },
  {
    idEstilista: 2,
    nombre: 'Camila Restrepo',
    especialidad: 'Nail Artist Senior • Uñas & Spa',
    telefono: '+57 312 889 4512',
    avatarUrl:
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=240&q=80',
    estado: 'DISPONIBLE',
    comisionNormal: 45,
    comisionPromocion: 50,
    citasHoy: 4
  },
  {
    idEstilista: 3,
    nombre: 'Sofía Mendoza',
    especialidad: 'Micropigmentación & Laminado de Cejas',
    telefono: '+57 315 223 9981',
    avatarUrl:
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=240&q=80',
    estado: 'EN_DESCANSO',
    comisionNormal: 45,
    comisionPromocion: 50,
    citasHoy: 3
  },
  {
    idEstilista: 4,
    nombre: 'Laura Ospina',
    especialidad: 'Diseñadora de Uñas Semipermanentes',
    telefono: '+57 318 711 0452',
    avatarUrl:
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=240&q=80',
    estado: 'DISPONIBLE',
    comisionNormal: 45,
    comisionPromocion: 50,
    citasHoy: 4
  }
];

@Component({
  selector: 'app-team-management',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LucideAngularModule],
  templateUrl: './team-management.component.html'
})
export class TeamManagementComponent {
  private readonly fb = inject(FormBuilder);

  readonly icons = {
    Plus,
    Sparkles,
    Phone,
    Percent,
    CheckCircle2,
    Clock,
    Coffee,
    X,
    UserPlus
  };

  readonly iconStrokeWidth = 1.5;

  readonly opcionesEstado: readonly OpcionEstadoEstilista[] = [
    { codigo: 'DISPONIBLE', etiqueta: 'Disponible' },
    { codigo: 'EN_SESION', etiqueta: 'En Sesión' },
    { codigo: 'EN_DESCANSO', etiqueta: 'En Descanso' }
  ];

  readonly equipo = signal<EstilistaEquipo[]>(EQUIPO_MUESTRA);
  readonly filtroEstado = signal<'TODAS' | EstadoEstilistaVivo>('TODAS');
  readonly modalNuevaAbierto = signal<boolean>(false);

  readonly nuevaEstilistaForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(80)]],
    especialidad: ['', [Validators.required, Validators.maxLength(100)]],
    telefono: ['+57 ', [Validators.required, Validators.pattern(/^\+?[0-9\s-]{8,20}$/)]],
    estado: ['DISPONIBLE' as EstadoEstilistaVivo, [Validators.required]],
    avatarUrl: [
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=240&q=80'
    ]
  });

  // ==================== COMPUTED SIGNALS DE RESUMEN ====================
  readonly equipoFiltrado = computed<EstilistaEquipo[]>(() => {
    const filtro = this.filtroEstado();
    if (filtro === 'TODAS') {
      return this.equipo();
    }
    return this.equipo().filter(e => e.estado === filtro);
  });

  readonly disponiblesCount = computed<number>(
    () => this.equipo().filter(e => e.estado === 'DISPONIBLE').length
  );

  readonly enSesionCount = computed<number>(
    () => this.equipo().filter(e => e.estado === 'EN_SESION').length
  );

  readonly enDescansoCount = computed<number>(
    () => this.equipo().filter(e => e.estado === 'EN_DESCANSO').length
  );

  // ==================== ACCIONES EN VIVO ====================
  cambiarEstadoEstilista(idEstilista: number, nuevoEstado: EstadoEstilistaVivo): void {
    this.equipo.update(lista =>
      lista.map(est =>
        est.idEstilista === idEstilista ? { ...est, estado: nuevoEstado } : est
      )
    );
  }

  abrirModalNuevaEstilista(): void {
    this.nuevaEstilistaForm.reset({
      nombre: '',
      especialidad: '',
      telefono: '+57 ',
      estado: 'DISPONIBLE',
      avatarUrl:
        'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=240&q=80'
    });
    this.modalNuevaAbierto.set(true);
  }

  cerrarModalNuevaEstilista(): void {
    this.modalNuevaAbierto.set(false);
  }

  guardarNuevaEstilista(): void {
    if (this.nuevaEstilistaForm.invalid) {
      this.nuevaEstilistaForm.markAllAsTouched();
      return;
    }

    const formVal = this.nuevaEstilistaForm.getRawValue();
    const nueva: EstilistaEquipo = {
      idEstilista: Date.now(),
      nombre: formVal.nombre.trim(),
      especialidad: formVal.especialidad.trim(),
      telefono: formVal.telefono.trim(),
      avatarUrl:
        formVal.avatarUrl.trim() ||
        'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=240&q=80',
      estado: formVal.estado,
      comisionNormal: 45,
      comisionPromocion: 50,
      citasHoy: 0
    };

    this.equipo.update(lista => [nueva, ...lista]);
    this.cerrarModalNuevaEstilista();
  }

  getBadgeEstadoClasses(estado: EstadoEstilistaVivo): string {
    switch (estado) {
      case 'DISPONIBLE':
        return 'bg-teal-400/15 text-teal-700 border border-teal-400/30';
      case 'EN_SESION':
        return 'bg-purple-400/15 text-purple-700 border border-purple-400/30';
      case 'EN_DESCANSO':
        return 'bg-amber-400/20 text-amber-800 border border-amber-400/40';
    }
  }

  getDotEstadoClasses(estado: EstadoEstilistaVivo): string {
    switch (estado) {
      case 'DISPONIBLE':
        return 'bg-teal-400';
      case 'EN_SESION':
        return 'bg-purple-500';
      case 'EN_DESCANSO':
        return 'bg-amber-400';
    }
  }

  getBotonSelectorClasses(
    estadoActual: EstadoEstilistaVivo,
    opcion: EstadoEstilistaVivo
  ): string {
    if (estadoActual !== opcion) {
      return 'bg-white/70 text-slate-500 hover:bg-white hover:text-slate-700';
    }
    switch (opcion) {
      case 'DISPONIBLE':
        return 'bg-teal-400 text-white shadow-sm';
      case 'EN_SESION':
        return 'bg-purple-500 text-white shadow-sm';
      case 'EN_DESCANSO':
        return 'bg-amber-400 text-white shadow-sm';
    }
  }

  getEtiquetaEstado(estado: EstadoEstilistaVivo): string {
    switch (estado) {
      case 'DISPONIBLE':
        return 'Disponible';
      case 'EN_SESION':
        return 'En Sesión';
      case 'EN_DESCANSO':
        return 'En Descanso';
    }
  }
}
