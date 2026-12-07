import { Component, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  LucideAngularModule,
  Sparkles,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertTriangle,
  ArrowLeft
} from 'lucide-angular';
import { AuthService } from '../../core/auth/auth.service';
import { AuthResponse } from '../../core/models/auth.model';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    LucideAngularModule
  ],
  templateUrl: './login.component.html'
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly icons = {
    Sparkles,
    Mail,
    Lock,
    Eye,
    EyeOff,
    ArrowRight,
    AlertTriangle,
    ArrowLeft
  };

  readonly iconStrokeWidth = 1.5;

  readonly showPassword = signal<boolean>(false);
  readonly loading = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);

  readonly loginForm = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.minLength(3)]],
    password: ['', [Validators.required, Validators.minLength(4)]]
  });

  togglePasswordVisibility(): void {
    this.showPassword.update(visible => !visible);
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      this.errorMessage.set('Por favor completa tu usuario/correo y contraseña.');
      return;
    }

    const { email, password } = this.loginForm.getRawValue();
    this.loading.set(true);
    this.errorMessage.set(null);

    this.authService
      .login({
        username: email.trim(),
        password
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response: AuthResponse) => {
          this.loading.set(false);
          if (response.rol === 'ADMIN') {
            void this.router.navigate(['/admin/dashboard']);
          } else {
            void this.router.navigate(['/admin/horarios']);
          }
        },
        error: (err: HttpErrorResponse) => {
          this.loading.set(false);
          if (err.status === 401 || err.status === 403) {
            this.errorMessage.set(
              'Credenciales incorrectas. Verifica tu usuario y contraseña.'
            );
            return;
          }

          if (err.status === 0) {
            // Modo demostración local si el backend Spring Boot aún no está encendido
            const lowerUser = email.trim().toLowerCase();
            if (password.trim() === '123456' || password.trim().length >= 4) {
              const rolDetectado =
                lowerUser.includes('estilista') || lowerUser.includes('valentina')
                  ? 'ESTILISTA'
                  : 'ADMIN';
              const demoRes = this.authService.iniciarSesionDemo(email.trim(), rolDetectado);
              void this.router.navigate([
                demoRes.rol === 'ADMIN' ? '/admin/dashboard' : '/admin/horarios'
              ]);
              return;
            }
          }

          this.errorMessage.set(
            err.error?.message ?? 'No fue posible iniciar sesión en este momento.'
          );
        }
      });
  }
}
