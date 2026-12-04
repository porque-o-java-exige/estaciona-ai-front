import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import {
  EMPTY,
  Observable,
  Subject,
  catchError,
  exhaustMap,
  filter,
  finalize,
  map,
  of,
  takeUntil,
  takeWhile,
  tap,
  throwError,
  timer,
} from 'rxjs';
import { BookingItem } from '../interfaces/booking.interface';
import {
  PaymentApiStatus,
  PaymentRequest,
  PaymentResponse,
} from '../interfaces/payment.interface';
import { API_BASE_URL } from './api-base-url';
import { AuthService } from './auth.service';

export const DEFAULT_PAYMENT_POLL_INTERVAL_MS = 5000;
const MAX_CONSECUTIVE_POLL_ERRORS = 3;

export function sanitizeCpf(value: string): string {
  return value.replace(/\D/g, '').slice(0, 11);
}

export function formatCpfMask(value: string): string {
  const digits = sanitizeCpf(value);
  if (digits.length <= 3) {
    return digits;
  }
  if (digits.length <= 6) {
    return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  }
  if (digits.length <= 9) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  }
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

type RawPaymentResponse = Partial<PaymentResponse> & {
  bookingId: string;
  status: PaymentApiStatus;
  paymentId?: string;
  amount?: number;
  ownerAmount?: number;
  pixQrCode?: string | null;
  pixQrCodeBase64?: string | null;
  paidAt?: string;
};

@Injectable({
  providedIn: 'root',
})
export class PaymentService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly apiBaseUrl = inject(API_BASE_URL).replace(/\/+$/, '');
  private readonly stopPolling$ = new Subject<void>();

  private readonly currentPaymentState = signal<PaymentResponse | null>(null);
  private readonly paymentHistoryState = signal<PaymentResponse[]>([]);
  private readonly creatingState = signal(false);
  private readonly checkingStatusState = signal(false);
  private readonly simulatingState = signal(false);
  private readonly pollingState = signal(false);
  private readonly errorMessageState = signal<string | null>(null);

  readonly currentPayment = this.currentPaymentState.asReadonly();
  readonly paymentHistory = this.paymentHistoryState.asReadonly();
  readonly creating = this.creatingState.asReadonly();
  readonly checkingStatus = this.checkingStatusState.asReadonly();
  readonly simulating = this.simulatingState.asReadonly();
  readonly polling = this.pollingState.asReadonly();
  readonly errorMessage = this.errorMessageState.asReadonly();

  readonly isCurrentPaymentApproved = computed(() =>
    this.isApprovedStatus(this.currentPaymentState()?.status),
  );

  isMockBooking(
    booking: Pick<BookingItem, 'id' | 'apiStatus'> | null | undefined,
  ): boolean {
    if (this.authService.isMockSession() || !booking) {
      return true;
    }
    return (
      booking.id.startsWith('mock-booking-') ||
      booking.apiStatus === undefined
    );
  }

  isApprovedStatus(status: PaymentApiStatus | null | undefined): boolean {
    return status === 'APPROVED' || status === 'PAID';
  }

  isTerminalStatus(status: PaymentApiStatus | null | undefined): boolean {
    return (
      status === 'APPROVED' ||
      status === 'PAID' ||
      status === 'REJECTED' ||
      status === 'CANCELLED'
    );
  }

  clearError(): void {
    this.errorMessageState.set(null);
  }

  stopPolling(): void {
    this.stopPolling$.next();
    this.pollingState.set(false);
  }

  clearCurrentPayment(): void {
    this.stopPolling();
    this.currentPaymentState.set(null);
    this.errorMessageState.set(null);
  }

  findPaymentByBookingId(bookingId: string): PaymentResponse | null {
    return (
      this.paymentHistoryState().find((item) => item.bookingId === bookingId) ??
      null
    );
  }

  createPayment(request: PaymentRequest): Observable<PaymentResponse> {
    if (
      this.authService.isMockSession() ||
      request.bookingId.startsWith('mock-booking-')
    ) {
      this.errorMessageState.set(
        'Reservas de demonstração são pagas apenas localmente.',
      );
      return throwError(
        () => new Error('Mock booking cannot be sent to /payments'),
      );
    }

    const cleanCpf = sanitizeCpf(request.payerCpf);
    if (cleanCpf.length !== 11) {
      const message = 'Informe um CPF válido com 11 dígitos.';
      this.errorMessageState.set(message);
      return throwError(() => new Error(message));
    }

    const payload: PaymentRequest = {
      bookingId: request.bookingId,
      paymentMethod: request.paymentMethod,
      payerEmail: request.payerEmail.trim(),
      payerCpf: cleanCpf,
      ...(request.cardToken ? { cardToken: request.cardToken } : {}),
    };

    this.stopPolling();
    this.errorMessageState.set(null);
    this.creatingState.set(true);

    return this.http
      .post<RawPaymentResponse>(`${this.apiBaseUrl}/payments`, payload)
      .pipe(
        map((response) => this.normalizePaymentResponse(response)),
        tap((payment) => this.recordPayment(payment)),
        catchError((error: unknown) => {
          this.errorMessageState.set(this.getErrorMessage(error));
          return throwError(() => error);
        }),
        finalize(() => this.creatingState.set(false)),
      );
  }

  getPaymentById(paymentId: string): Observable<PaymentResponse> {
    if (
      this.authService.isMockSession() ||
      paymentId.startsWith('mock-')
    ) {
      return throwError(
        () => new Error('Mock payment cannot be fetched from /payments'),
      );
    }

    this.errorMessageState.set(null);
    this.checkingStatusState.set(true);

    return this.http
      .get<RawPaymentResponse>(
        `${this.apiBaseUrl}/payments/${encodeURIComponent(paymentId)}`,
      )
      .pipe(
        map((response) => this.normalizePaymentResponse(response)),
        tap((payment) => this.recordPayment(payment)),
        catchError((error: unknown) => {
          this.errorMessageState.set(this.getErrorMessage(error));
          return throwError(() => error);
        }),
        finalize(() => this.checkingStatusState.set(false)),
      );
  }

  pollPaymentStatus(
    paymentId: string,
    intervalMs = DEFAULT_PAYMENT_POLL_INTERVAL_MS,
  ): Observable<PaymentResponse> {
    if (
      this.authService.isMockSession() ||
      paymentId.startsWith('mock-')
    ) {
      return EMPTY;
    }

    this.stopPolling();
    this.pollingState.set(true);
    let consecutiveErrors = 0;

    return timer(intervalMs, intervalMs).pipe(
      takeUntil(this.stopPolling$),
      exhaustMap(() =>
        this.http
          .get<RawPaymentResponse>(
            `${this.apiBaseUrl}/payments/${encodeURIComponent(paymentId)}`,
          )
          .pipe(
            map((response) => this.normalizePaymentResponse(response)),
            tap((payment) => {
              consecutiveErrors = 0;
              this.recordPayment(payment);
            }),
            catchError((error: unknown) => {
              consecutiveErrors += 1;
              const isFatalHttp =
                error instanceof HttpErrorResponse &&
                (error.status === 401 ||
                  error.status === 403 ||
                  error.status === 404);

              if (isFatalHttp || consecutiveErrors >= MAX_CONSECUTIVE_POLL_ERRORS) {
                this.errorMessageState.set(this.getErrorMessage(error));
                return throwError(() => error);
              }
              return of(null);
            }),
          ),
      ),
      filter((payment): payment is PaymentResponse => payment !== null),
      takeWhile((payment) => !this.isTerminalStatus(payment.status), true),
      finalize(() => this.pollingState.set(false)),
    );
  }

  simulateApproval(paymentId: string): Observable<PaymentResponse> {
    if (
      this.authService.isMockSession() ||
      paymentId.startsWith('mock-')
    ) {
      return throwError(
        () => new Error('Mock payment cannot be simulated on /payments'),
      );
    }

    this.errorMessageState.set(null);
    this.simulatingState.set(true);

    return this.http
      .post<RawPaymentResponse>(
        `${this.apiBaseUrl}/payments/${encodeURIComponent(paymentId)}/simulate-approval`,
        null,
      )
      .pipe(
        map((response) => this.normalizePaymentResponse(response)),
        tap((payment) => {
          this.stopPolling();
          this.recordPayment(payment);
        }),
        catchError((error: unknown) => {
          this.errorMessageState.set(this.getErrorMessage(error));
          return throwError(() => error);
        }),
        finalize(() => this.simulatingState.set(false)),
      );
  }

  private recordPayment(payment: PaymentResponse): void {
    this.currentPaymentState.set(payment);
    this.paymentHistoryState.update((items) => {
      const exists = items.some((item) => item.id === payment.id);
      return exists
        ? items.map((item) => (item.id === payment.id ? payment : item))
        : [payment, ...items];
    });
  }

  private normalizePaymentResponse(raw: RawPaymentResponse): PaymentResponse {
    return {
      id: raw.id ?? raw.paymentId ?? '',
      bookingId: raw.bookingId,
      paymentMethod: raw.paymentMethod ?? 'PIX',
      status: raw.status,
      totalAmount: raw.totalAmount ?? raw.amount ?? 0,
      platformFee: raw.platformFee ?? 0,
      ownerNetAmount: raw.ownerNetAmount ?? raw.ownerAmount ?? 0,
      mpPaymentId: raw.mpPaymentId ?? null,
      qrCode: raw.qrCode ?? raw.pixQrCode ?? null,
      qrCodeBase64: raw.qrCodeBase64 ?? raw.pixQrCodeBase64 ?? null,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt ?? raw.paidAt,
    };
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const apiMessage = this.extractApiErrorMessage(error.error);
      switch (error.status) {
        case 400:
          return (
            apiMessage ??
            'Dados do pagamento inválidos. Verifique o CPF informado e tente novamente.'
          );
        case 401:
          return 'Sessão expirada. Faça login novamente.';
        case 403:
          return 'Você não tem permissão para realizar este pagamento.';
        case 404:
          return 'Pagamento ou reserva não encontrados.';
        case 0:
        case 500:
        case 502:
        case 503:
          return 'Erro ao processar pagamento. Tente novamente.';
        default:
          return apiMessage ?? 'Erro ao processar pagamento. Tente novamente.';
      }
    }
    return 'Erro ao processar pagamento. Tente novamente.';
  }

  private extractApiErrorMessage(body: unknown): string | null {
    if (
      typeof body === 'object' &&
      body !== null &&
      'message' in body &&
      typeof body.message === 'string' &&
      body.message.trim().length > 0
    ) {
      return body.message.trim();
    }
    return null;
  }
}
