import {
  Component,
  OnInit,
  DestroyRef,
  inject,
  signal,
  computed
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule,
  FormBuilder,
  Validators
} from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  LucideAngularModule,
  Sparkles,
  Clock,
  Plus,
  Pencil,
  Trash2,
  ImagePlus,
  Star,
  X,
  AlertTriangle,
  CheckCircle2,
  Images
} from 'lucide-angular';
import { ServicioApiService } from '../../core/services/servicio-api.service';
import {
  CategoriaFiltroServicio,
  CategoriaServicio,
  Servicio,
  TipoAplicacion
} from '../../core/models/servicio.model';

export interface FotoItemEditor {
  uid: string;
  previewUrl: string;
  esExistente: boolean;
  urlOriginal?: string; // URL relativa o absoluta guardada en BD
  file?: File;          // Archivo nuevo pendiente de subir
}

export interface ToastServicio {
  tipo: 'success' | 'error';
  mensaje: string;
}

const MAX_FOTOS = 5;
const MAX_TAMANO_BYTES = 5 * 1024 * 1024;
const MIME_PERMITIDOS: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];

@Component({
  selector: 'app-service-catalog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LucideAngularModule],
  templateUrl: './service-catalog.component.html'
})
export class ServiceCatalogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  readonly servicioApi = inject(ServicioApiService);

  readonly icons = {
    Sparkles,
    Clock,
    Plus,
    Pencil,
    Trash2,
    ImagePlus,
    Star,
    X,
    AlertTriangle,
    CheckCircle2,
    Images
  };

  readonly iconStrokeWidth = 1.5;

  private readonly copFormatter = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0
  });

  // ==================== 1. FILTROS Y LISTADO ====================
  readonly filtrosCategoria: readonly CategoriaFiltroServicio[] = [
    'Todas',
    'Uñas',
    'Cejas y Rostro',
    'Pestañas'
  ];

  readonly categoriasFormulario: readonly CategoriaServicio[] = [
    'Uñas',
    'Cejas y Rostro',
    'Pestañas'
  ];

  readonly tiposAplicacion: readonly TipoAplicacion[] = [
    'Inicial',
    'Retoque',
    'Único'
  ];

  readonly categoriaFiltro = signal<CategoriaFiltroServicio>('Todas');

  readonly serviciosFiltrados = computed<Servicio[]>(() => {
    const filtro = this.categoriaFiltro();
    const todos = this.servicioApi.servicios();
    if (filtro === 'Todas') {
      return todos;
    }
    return todos.filter(s => s.categoria === filtro);
  });

  // ==================== 2. MODAL CREAR / EDITAR Y GESTOR DE 1 A 5 FOTOS ====================
  readonly modalAbierto = signal<boolean>(false);
  readonly servicioEditandoId = signal<number | null>(null);
  readonly fotosEditor = signal<FotoItemEditor[]>([]);
  readonly avisoFotos = signal<string | null>(null);
  readonly toast = signal<ToastServicio | null>(null);
  readonly confirmarEliminarId = signal<number | null>(null);

  readonly servicioForm = this.fb.nonNullable.group({
    nombreServicio: ['', [Validators.required, Validators.maxLength(120)]],
    categoria: ['Pestañas' as CategoriaServicio, [Validators.required]],
    tipoAplicacion: ['Único' as TipoAplicacion, [Validators.required]],
    duracionMinutos: [60, [Validators.required, Validators.min(15)]],
    precio: [90000, [Validators.required, Validators.min(0)]]
  });

  ngOnInit(): void {
    this.servicioApi
      .cargarCatalogo(true)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          this.mostrarToast(
            'error',
            'No se pudo cargar el catálogo de servicios desde el servidor.'
          );
        }
      });

    this.destroyRef.onDestroy(() => this.revocarObjectUrls(this.fotosEditor()));
  }

  abrirModalNuevo(): void {
    this.limpiarEditorFotos();
    this.servicioEditandoId.set(null);
    this.avisoFotos.set(null);
    this.servicioForm.reset({
      nombreServicio: '',
      categoria:
        this.categoriaFiltro() === 'Todas'
          ? 'Pestañas'
          : this.categoriaFiltro() as CategoriaServicio,
      tipoAplicacion: 'Único',
      duracionMinutos: 60,
      precio: 90000
    });
    this.modalAbierto.set(true);
  }

  abrirModalEditar(servicio: Servicio): void {
    this.limpiarEditorFotos();
    this.servicioEditandoId.set(servicio.id);
    this.avisoFotos.set(null);

    this.servicioForm.reset({
      nombreServicio: servicio.nombreServicio,
      categoria: servicio.categoria,
      tipoAplicacion: servicio.tipoAplicacion,
      duracionMinutos: servicio.duracionMinutos,
      precio: servicio.precio
    });

    const actuales: FotoItemEditor[] = (servicio.imagenesUrls ?? []).map((url, index) => ({
      uid: `existing-${servicio.id}-${index}-${Date.now()}`,
      previewUrl: url,
      esExistente: true,
      urlOriginal: this.extraerRutaAlmacenada(url)
    }));

    this.fotosEditor.set(actuales);
    this.modalAbierto.set(true);
  }

  cerrarModal(): void {
    this.limpiarEditorFotos();
    this.modalAbierto.set(false);
    this.servicioEditandoId.set(null);
    this.avisoFotos.set(null);
  }

  onSeleccionarArchivos(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = input.files;
    if (!files || files.length === 0) {
      return;
    }

    this.avisoFotos.set(null);
    const actuales = [...this.fotosEditor()];
    const espacioDisponible = MAX_FOTOS - actuales.length;

    if (espacioDisponible <= 0) {
      this.avisoFotos.set(
        `Ya alcanzaste el máximo de ${MAX_FOTOS} fotos por servicio. Quita una para agregar otra.`
      );
      input.value = '';
      return;
    }

    const archivosArray = Array.from(files);
    if (archivosArray.length > espacioDisponible) {
      this.avisoFotos.set(
        `Solo puedes agregar ${espacioDisponible} foto(s) más (máximo ${MAX_FOTOS} fotos por servicio).`
      );
    }

    const nuevosItems: FotoItemEditor[] = [];
    for (const file of archivosArray.slice(0, espacioDisponible)) {
      if (!MIME_PERMITIDOS.includes(file.type)) {
        this.avisoFotos.set(
          `El archivo "${file.name}" no es válido. Usa formato JPEG, PNG o WEBP.`
        );
        continue;
      }
      if (file.size > MAX_TAMANO_BYTES) {
        this.avisoFotos.set(
          `La imagen "${file.name}" supera el límite máximo de 5 MB.`
        );
        continue;
      }

      nuevosItems.push({
        uid: `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        previewUrl: URL.createObjectURL(file),
        esExistente: false,
        file
      });
    }

    this.fotosEditor.set([...actuales, ...nuevosItems]);
    input.value = '';
  }

  marcarComoPrincipal(index: number): void {
    if (index <= 0) {
      return;
    }
    this.fotosEditor.update(lista => {
      const copia = [...lista];
      const [seleccionada] = copia.splice(index, 1);
      copia.unshift(seleccionada);
      return copia;
    });
  }

  quitarFoto(index: number): void {
    this.avisoFotos.set(null);
    this.fotosEditor.update(lista => {
      const copia = [...lista];
      const [removida] = copia.splice(index, 1);
      if (removida && !removida.esExistente && removida.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(removida.previewUrl);
      }
      return copia;
    });
  }

  guardarServicio(): void {
    this.avisoFotos.set(null);

    if (this.servicioForm.invalid) {
      this.servicioForm.markAllAsTouched();
      this.avisoFotos.set('Completa todos los campos obligatorios del servicio.');
      return;
    }

    const fotos = this.fotosEditor();
    if (fotos.length < 1) {
      this.avisoFotos.set('Debes incluir al menos 1 fotografía antes de guardar el servicio.');
      return;
    }
    if (fotos.length > MAX_FOTOS) {
      this.avisoFotos.set(`Un servicio admite máximo ${MAX_FOTOS} fotografías.`);
      return;
    }

    const formData = this.construirFormData(fotos);
    const editandoId = this.servicioEditandoId();

    const peticion$ =
      editandoId === null
        ? this.servicioApi.crearServicio(formData)
        : this.servicioApi.actualizarServicio(editandoId, formData);

    peticion$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (guardado: Servicio) => {
        this.cerrarModal();
        this.mostrarToast(
          'success',
          editandoId === null
            ? `Servicio "${guardado.nombreServicio}" creado con ${guardado.imagenesUrls.length} foto(s).`
            : `Servicio "${guardado.nombreServicio}" actualizado correctamente.`
        );
      },
      error: (err: HttpErrorResponse) => {
        this.avisoFotos.set(
          err.error?.message ?? 'No se pudo guardar el servicio. Intenta nuevamente.'
        );
      }
    });
  }

  solicitarEliminar(id: number): void {
    this.confirmarEliminarId.set(id);
  }

  cancelarEliminar(): void {
    this.confirmarEliminarId.set(null);
  }

  confirmarEliminar(servicio: Servicio): void {
    this.servicioApi
      .eliminarServicio(servicio.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.confirmarEliminarId.set(null);
          this.mostrarToast(
            'success',
            `Servicio "${servicio.nombreServicio}" y sus fotografías fueron eliminados.`
          );
        },
        error: (err: HttpErrorResponse) => {
          this.confirmarEliminarId.set(null);
          this.mostrarToast(
            'error',
            err.error?.message ?? 'No fue posible eliminar el servicio.'
          );
        }
      });
  }

  formatearCOP(valor: number | null | undefined): string {
    return this.copFormatter.format(valor ?? 0).replace(/\s+/g, '');
  }

  getBadgeTipoClasses(tipo: TipoAplicacion): string {
    switch (tipo) {
      case 'Inicial':
        return 'bg-teal-100/85 text-teal-700';
      case 'Retoque':
        return 'bg-amber-100/85 text-amber-700';
      case 'Único':
        return 'bg-purple-100/85 text-purple-700';
    }
  }

  obtenerFotoPrincipal(servicio: Servicio): string {
    return (
      servicio.imagenPrincipalUrl ||
      servicio.imagenesUrls?.[0] ||
      'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80'
    );
  }

  private construirFormData(fotos: FotoItemEditor[]): FormData {
    const formValue = this.servicioForm.getRawValue();
    const formData = new FormData();

    const imagenesExistentes: string[] = [];
    const imagenesOrden: string[] = [];
    let nuevoIndice = 0;

    for (const foto of fotos) {
      if (foto.esExistente && foto.urlOriginal) {
        imagenesExistentes.push(foto.urlOriginal);
        imagenesOrden.push(foto.urlOriginal);
      } else if (foto.file) {
        formData.append('files', foto.file, foto.file.name);
        imagenesOrden.push(`NEW:${nuevoIndice}`);
        nuevoIndice++;
      }
    }

    const dtoPayload = {
      nombreServicio: formValue.nombreServicio.trim(),
      categoria: formValue.categoria,
      tipoAplicacion: formValue.tipoAplicacion,
      duracionMinutos: Number(formValue.duracionMinutos),
      precio: Number(formValue.precio),
      imagenesExistentes,
      imagenesOrden
    };

    formData.append(
      'servicio',
      new Blob([JSON.stringify(dtoPayload)], { type: 'application/json' })
    );

    return formData;
  }

  private extraerRutaAlmacenada(url: string): string {
    const idx = url.indexOf('/uploads/');
    return idx >= 0 ? url.substring(idx) : url;
  }

  private limpiarEditorFotos(): void {
    this.revocarObjectUrls(this.fotosEditor());
    this.fotosEditor.set([]);
  }

  private revocarObjectUrls(fotos: FotoItemEditor[]): void {
    for (const foto of fotos) {
      if (!foto.esExistente && foto.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(foto.previewUrl);
      }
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
}
