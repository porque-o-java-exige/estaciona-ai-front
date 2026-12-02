import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, catchError, finalize, map, of, tap, throwError } from 'rxjs';
import { UserVehicle } from '../interfaces/user.interface';
import { VehicleItem, VehicleRequest, VehicleResponse } from '../interfaces/vehicle.interface';
import { API_BASE_URL } from './api-base-url';
import { AuthService } from './auth.service';

type VehicleLocalMetadata = Pick<UserVehicle, 'vehicleType' | 'isPrimary'>;

@Injectable({
  providedIn: 'root',
})
export class VehicleService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly apiBaseUrl = inject(API_BASE_URL).replace(/\/+$/, '');

  readonly vehicles = signal<VehicleItem[]>([]);
  readonly loading = signal(false);
  readonly mutating = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly usingMockVehicles = signal(false);
  readonly editingVehicle = signal<VehicleItem | null>(null);
  readonly hasVehicles = computed(() => this.vehicles().length > 0);
  readonly primaryVehicle = computed(
    () => this.vehicles().find((vehicle) => vehicle.isPrimary) ?? this.vehicles()[0] ?? null,
  );

  private hasLoadedVehicles = false;

  loadVehicles = (): void => {
    if (this.loading() || this.hasLoadedVehicles) {
      return;
    }

    this.errorMessage.set(null);
    if (this.authService.isMockSession()) {
      this.useFallbackVehicles();
      this.hasLoadedVehicles = true;
      return;
    }

    this.loading.set(true);
    this.http
      .get<VehicleResponse[]>(`${this.apiBaseUrl}/vehicles`)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (vehicles) => {
          if (vehicles.length === 0) {
            this.useFallbackVehicles();
          } else {
            this.vehicles.set(vehicles.map((vehicle, index) => this.toVehicleItem(vehicle, index)));
            this.usingMockVehicles.set(false);
          }
          this.hasLoadedVehicles = true;
        },
        error: (error: unknown) => {
          this.errorMessage.set(this.getErrorMessage(error));
          this.useFallbackVehicles();
          this.hasLoadedVehicles = true;
        },
      });
  };

  setEditingVehicle = (vehicle: VehicleItem | null): void => {
    this.editingVehicle.set(vehicle);
  };

  setPrimaryVehicle = (vehicleId: string): void => {
    this.vehicles.update((vehicles) =>
      vehicles.map((vehicle) => ({ ...vehicle, isPrimary: vehicle.id === vehicleId })),
    );
    if (this.authService.isMockSession()) {
      this.authService.setPrimaryVehicle(vehicleId);
    }
  };

  createVehicle = (
    request: VehicleRequest,
    metadata: VehicleLocalMetadata,
  ): Observable<VehicleItem> => {
    request = this.normalizeRequest(request);
    this.errorMessage.set(null);
    if (this.authService.isMockSession()) {
      this.authService.addVehicle({
        ...request,
        ...metadata,
      });
      this.syncMockVehicles();
      const created = this.vehicles().at(-1);
      if (!created) {
        this.errorMessage.set('Não foi possível cadastrar o veículo.');
        return throwError(() => new Error('Não foi possível cadastrar o veículo.'));
      }
      return of(created);
    }

    this.mutating.set(true);
    return this.http
      .post<VehicleResponse>(`${this.apiBaseUrl}/vehicles`, request)
      .pipe(
        map((vehicle) => this.toVehicleItem(vehicle, this.vehicles().length, metadata)),
        tap((vehicle) => {
          this.vehicles.update((vehicles) => {
            const shouldBePrimary = vehicle.isPrimary || !vehicles.some((item) => item.isPrimary);
            return [
              ...(shouldBePrimary
                ? vehicles.map((item) => ({ ...item, isPrimary: false }))
                : vehicles),
              { ...vehicle, isPrimary: shouldBePrimary },
            ];
          });
          this.usingMockVehicles.set(false);
          this.hasLoadedVehicles = true;
        }),
        catchError((error: unknown) => this.handleMutationError(error)),
        finalize(() => this.mutating.set(false)),
      );
  };

  updateVehicle = (
    vehicleId: string,
    request: VehicleRequest,
    metadata: VehicleLocalMetadata,
  ): Observable<VehicleItem> => {
    request = this.normalizeRequest(request);
    this.errorMessage.set(null);
    const current = this.vehicles().find((vehicle) => vehicle.id === vehicleId);
    if (this.authService.isMockSession()) {
      if (!current) {
        this.errorMessage.set('Veículo não encontrado');
        return throwError(() => new Error('Veículo não encontrado'));
      }
      this.authService.updateVehicle(vehicleId, {
        ...request,
        ...metadata,
      });
      this.syncMockVehicles();
      const updated = this.vehicles().find((vehicle) => vehicle.id === vehicleId);
      if (!updated) {
        this.errorMessage.set('Não foi possível atualizar o veículo.');
        return throwError(() => new Error('Não foi possível atualizar o veículo.'));
      }
      this.editingVehicle.set(null);
      return of(updated);
    }

    this.mutating.set(true);
    return this.http
      .put<VehicleResponse>(`${this.apiBaseUrl}/vehicles/${encodeURIComponent(vehicleId)}`, request)
      .pipe(
        map((vehicle) => this.toVehicleItem(vehicle, 0, metadata)),
        tap((vehicle) => {
          this.vehicles.update((vehicles) =>
            vehicles.map((item) => ({
              ...(item.id === vehicleId ? vehicle : item),
              isPrimary:
                item.id === vehicleId
                  ? vehicle.isPrimary
                  : vehicle.isPrimary
                    ? false
                    : item.isPrimary,
            })),
          );
          this.usingMockVehicles.set(false);
          this.editingVehicle.set(null);
        }),
        catchError((error: unknown) => this.handleMutationError(error)),
        finalize(() => this.mutating.set(false)),
      );
  };

  deleteVehicle = (vehicleId: string): Observable<void> => {
    this.errorMessage.set(null);
    if (this.authService.isMockSession()) {
      if (!this.vehicles().some((vehicle) => vehicle.id === vehicleId)) {
        this.errorMessage.set('Veículo não encontrado');
        return throwError(() => new Error('Veículo não encontrado'));
      }
      this.authService.removeVehicle(vehicleId);
      this.syncMockVehicles();
      return of(undefined);
    }

    this.mutating.set(true);
    return this.http
      .delete<void>(`${this.apiBaseUrl}/vehicles/${encodeURIComponent(vehicleId)}`)
      .pipe(
        tap(() => {
          this.vehicles.update((vehicles) =>
            this.withPrimary(vehicles.filter((vehicle) => vehicle.id !== vehicleId)),
          );
          this.usingMockVehicles.set(false);
        }),
        catchError((error: unknown) => this.handleMutationError(error)),
        finalize(() => this.mutating.set(false)),
      );
  };

  private useFallbackVehicles(): void {
    this.syncMockVehicles();
    this.usingMockVehicles.set(true);
  }

  private syncMockVehicles(): void {
    this.vehicles.set(
      this.authService.vehicles().map((vehicle, index) => ({
        ...this.toVehicleItem(this.toVehicleResponse(vehicle), index, {
          vehicleType: vehicle.vehicleType,
          isPrimary: vehicle.isPrimary,
        }),
        verificationStatus: vehicle.verificationStatus,
      })),
    );
  }

  private toVehicleItem(
    vehicle: VehicleResponse,
    index: number,
    metadata?: Partial<VehicleLocalMetadata>,
  ): VehicleItem {
    const existing = this.vehicles().find((item) => item.id === vehicle.id);
    return {
      ...vehicle,
      vehicleType: metadata?.vehicleType ?? existing?.vehicleType ?? 'small-car',
      isPrimary: metadata?.isPrimary ?? existing?.isPrimary ?? index === 0,
      verificationStatus: existing?.verificationStatus ?? 'pending',
    };
  }

  private toVehicleResponse(vehicle: UserVehicle): VehicleResponse {
    return {
      id: vehicle.id,
      brand: vehicle.brand,
      model: vehicle.model,
      year: vehicle.year,
      color: vehicle.color,
      licensePlate: vehicle.licensePlate,
    };
  }

  private normalizeRequest(request: VehicleRequest): VehicleRequest {
    return {
      ...request,
      licensePlate: request.licensePlate.replace(/-/g, '').toUpperCase(),
    };
  }

  private withPrimary(vehicles: VehicleItem[]): VehicleItem[] {
    if (vehicles.length === 0 || vehicles.some((vehicle) => vehicle.isPrimary)) {
      return vehicles;
    }
    return vehicles.map((vehicle, index) => ({ ...vehicle, isPrimary: index === 0 }));
  }

  private handleMutationError(error: unknown): Observable<never> {
    this.errorMessage.set(this.getErrorMessage(error));
    return throwError(() => error);
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      switch (error.status) {
        case 400:
          return 'Dados ou formato da placa inválidos';
        case 401:
          return 'Sessão expirada. Faça login novamente';
        case 404:
          return 'Veículo não encontrado';
        case 0:
        case 500:
          return 'Erro ao comunicar com o servidor. Tente novamente.';
      }
    }
    return 'Não foi possível processar a solicitação de veículo.';
  }
}
