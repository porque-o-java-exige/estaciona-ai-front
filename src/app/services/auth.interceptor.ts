import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { API_BASE_URL } from './api-base-url';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const apiBaseUrl = inject(API_BASE_URL);
  const normalizedApiBaseUrl = apiBaseUrl.replace(/\/+$/, '');
  const isLoginRequest = request.url.endsWith('/auth/login');
  const isRegistrationRequest =
    request.method === 'POST' && request.url.endsWith('/users');
  const isPublicGarageRead =
    request.method === 'GET' &&
    (request.url === `${normalizedApiBaseUrl}/garages` ||
      request.url === `${normalizedApiBaseUrl}/garages/nearby`);
  const isPublicRequest =
    isLoginRequest || isRegistrationRequest || isPublicGarageRead;
  const isApiRequest =
    request.url === normalizedApiBaseUrl ||
    request.url.startsWith(`${normalizedApiBaseUrl}/`);
  const token = isApiRequest && !isPublicRequest ? authService.getValidToken() : null;
  const authorizedRequest = token
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;

  return next(authorizedRequest).pipe(
    catchError((error: unknown) => {
      if (
        isApiRequest &&
        !isPublicRequest &&
        !authService.isMockSession() &&
        error instanceof HttpErrorResponse &&
        error.status === 401
      ) {
        authService.clearSession();
        void router.navigate(['/login']);
      }
      return throwError(() => error);
    }),
  );
};
