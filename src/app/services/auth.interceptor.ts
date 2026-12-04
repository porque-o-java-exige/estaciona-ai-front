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
  const isApiRequest =
    request.url === normalizedApiBaseUrl ||
    request.url.startsWith(`${normalizedApiBaseUrl}/`);
  const apiPath = isApiRequest ? request.url.slice(normalizedApiBaseUrl.length) : '';
  const cleanPath = apiPath.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  const isPublicAuthOrUserRequest =
    (method === 'POST' &&
      (cleanPath === '/auth/login' ||
        cleanPath === '/users' ||
        cleanPath === '/users/forgot-password')) ||
    (method === 'PATCH' && cleanPath === '/users/reset-password');

  const isPublicGarageRead =
    method === 'GET' &&
    cleanPath !== '/garages/owner' &&
    (cleanPath === '/garages' ||
      cleanPath === '/garages/nearby' ||
      /^\/garages\/[^/]+(\/(rating|reviews))?$/.test(cleanPath));

  const isPublicRequest = isPublicAuthOrUserRequest || isPublicGarageRead;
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
