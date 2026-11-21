export type UserRole = 'ADMIN' | 'ESTILISTA';

export interface LoginRequest {
  username: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  rol: UserRole;
  nombre?: string;
  estilistaId?: number;
  expiresAt?: string;
}

export interface AuthUser {
  username: string;
  nombre: string;
  rol: UserRole;
  estilistaId?: number;
}
