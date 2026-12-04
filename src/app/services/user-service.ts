import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import {
  Observable,
  catchError,
  finalize,
  forkJoin,
  of,
  switchMap,
  tap,
  throwError,
} from 'rxjs';
import {
  ApiUserResponse,
  DriverRatingSummary,
  UpdateUserRequest,
} from '../interfaces/user.interface';
import { API_BASE_URL } from './api-base-url';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root',
})
export class UserService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly apiBaseUrl = inject(API_BASE_URL).replace(/\/+$/, '');

  readonly loading = signal(false);
  readonly mutating = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly driverRating = signal<DriverRatingSummary | null>(null);

  private loadedUserId: string | null = null;
  private loadedSessionVersion: number | null = null;
  private loadingUserId: string | null = null;
  private loadingSessionVersion: number | null = null;
  private activeRequestId = 0;

  resetProfileState = (): void => {
    this.activeRequestId += 1;
    this.loadedUserId = null;
    this.loadedSessionVersion = null;
    this.loadingUserId = null;
    this.loadingSessionVersion = null;
    this.loading.set(false);
    this.driverRating.set(null);
    this.errorMessage.set(null);
  };

  loadCurrentUserProfile = (force = false): void => {
    const authUser = this.authService.authenticatedUser();
    if (
      this.authService.authMode() !== 'api' ||
      !this.authService.hasValidSession() ||
      !authUser?.userId
    ) {
      return;
    }

    const sessionVersion = this.authService.sessionVersion();
    const isAlreadyLoading =
      this.loading() &&
      this.loadingUserId === authUser.userId &&
      this.loadingSessionVersion === sessionVersion;
    const isAlreadyLoaded =
      this.loadedUserId === authUser.userId &&
      this.loadedSessionVersion === sessionVersion;

    if (!force && (isAlreadyLoading || isAlreadyLoaded)) {
      return;
    }

    const requestId = ++this.activeRequestId;
    const targetUserId = authUser.userId;
    this.loadingUserId = targetUserId;
    this.loadingSessionVersion = sessionVersion;
    this.loading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      profile: this.getUserById(targetUserId),
      rating: this.getDriverRating(targetUserId).pipe(catchError(() => of(null))),
    })
      .pipe(
        finalize(() => {
          if (this.activeRequestId === requestId) {
            this.loading.set(false);
            this.loadingUserId = null;
            this.loadingSessionVersion = null;
          }
        }),
      )
      .subscribe({
        next: ({ profile, rating }) => {
          if (
            this.activeRequestId !== requestId ||
            this.authService.authMode() !== 'api' ||
            this.authService.authenticatedUser()?.userId !== targetUserId ||
            this.authService.sessionVersion() !== sessionVersion
          ) {
            return;
          }
          this.loadedUserId = targetUserId;
          this.loadedSessionVersion = sessionVersion;
          this.driverRating.set(rating);
          this.authService.syncProfileFromApi({
            name: profile.name,
            email: profile.email,
            phone: profile.phoneNumber ?? '',
            avatarUrl: profile.photoUrl ?? '',
            rating: rating?.averageRating,
            totalReviews: rating?.totalReviews,
          });
        },
        error: (error: unknown) => {
          if (this.activeRequestId === requestId) {
            this.errorMessage.set(this.getErrorMessage(error));
          }
        },
      });
  };

  getUserById = (userId: string): Observable<ApiUserResponse> =>
    this.http.get<ApiUserResponse>(
      `${this.apiBaseUrl}/users/${encodeURIComponent(userId)}`,
    );

  updateUser = (userId: string, payload: UpdateUserRequest): Observable<ApiUserResponse> => {
    const normalizedPayload: UpdateUserRequest = {
      name: payload.name.trim(),
      email: payload.email.trim(),
      phoneNumber: payload.phoneNumber.trim() || '11999998888',
      ...(payload.password?.trim() ? { password: payload.password.trim() } : {}),
    };

    return this.http.put<ApiUserResponse>(
      `${this.apiBaseUrl}/users/${encodeURIComponent(userId)}`,
      normalizedPayload,
    );
  };

  updateUserPhoto = (userId: string, file: File): Observable<ApiUserResponse> => {
    const formData = new FormData();
    formData.append('file', file, file.name);

    return this.http.patch<ApiUserResponse>(
      `${this.apiBaseUrl}/users/${encodeURIComponent(userId)}/photo`,
      formData,
    );
  };

  getDriverRating = (driverId: string): Observable<DriverRatingSummary> =>
    this.http.get<DriverRatingSummary>(
      `${this.apiBaseUrl}/drivers/${encodeURIComponent(driverId)}/rating`,
    );

  saveProfile = (
    payload: UpdateUserRequest,
    options?: { photoFile?: File | null; previewAvatarUrl?: string | null },
  ): Observable<ApiUserResponse | null> => {
    this.errorMessage.set(null);

    if (this.authService.isMockSession()) {
      this.authService.updateProfile({
        name: payload.name,
        email: payload.email,
        phone: payload.phoneNumber,
        avatarUrl: options?.previewAvatarUrl ?? undefined,
      });
      return of(null);
    }

    const userId = this.authService.authenticatedUser()?.userId;
    if (!userId) {
      const message = 'Sessão inválida. Faça login novamente para atualizar o perfil.';
      this.errorMessage.set(message);
      return throwError(() => new Error(message));
    }

    this.mutating.set(true);
    return this.updateUser(userId, payload).pipe(
      switchMap((updatedProfile) =>
        options?.photoFile
          ? this.updateUserPhoto(userId, options.photoFile)
          : of(updatedProfile),
      ),
      tap((latestProfile) => {
        this.loadedUserId = userId;
        this.loadedSessionVersion = this.authService.sessionVersion();
        const resolvedAvatarUrl =
          latestProfile.photoUrl ??
          (options?.photoFile ? (options.previewAvatarUrl ?? '') : '');
        this.authService.syncProfileFromApi({
          name: latestProfile.name,
          email: latestProfile.email,
          phone: latestProfile.phoneNumber ?? payload.phoneNumber,
          avatarUrl: resolvedAvatarUrl,
        });
      }),
      catchError((error: unknown) => {
        this.errorMessage.set(this.getErrorMessage(error));
        return throwError(() => error);
      }),
      finalize(() => this.mutating.set(false)),
    );
  };

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const apiMessage =
        typeof error.error === 'object' &&
        error.error !== null &&
        'message' in error.error &&
        typeof error.error.message === 'string'
          ? error.error.message.trim()
          : '';
      if (apiMessage) {
        return apiMessage;
      }

      switch (error.status) {
        case 400:
          return 'Dados do perfil inválidos. Verifique os campos informados.';
        case 401:
          return 'Sessão expirada. Faça login novamente.';
        case 403:
          return 'Você não tem permissão para atualizar este perfil.';
        case 404:
          return 'Usuário não encontrado.';
        case 409:
          return 'Este e-mail já está em uso por outra conta.';
        case 0:
          return 'Não foi possível conectar à API. Verifique sua conexão ou proxy local.';
      }
    }

    return 'Não foi possível atualizar seu perfil. Tente novamente.';
  }
}
