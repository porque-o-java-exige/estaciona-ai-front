import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Observable, catchError, finalize, of, tap, throwError } from 'rxjs';
import {
  BillingMode,
  BookingApiStatus,
  BookingFilter,
  BookingItem,
  BookingRequest,
  BookingResponse,
  BookingType,
  GarageItem,
  PaymentMethodType,
} from '../interfaces';
import { API_BASE_URL } from './api-base-url';
import { AuthService } from './auth.service';
import { GarageService } from './garage.service';

const INITIAL_BOOKINGS: BookingItem[] = [
  {
    id: 'res-paulista-900',
    garageId: 'garagem-paulista-prime',
    garageName: 'Estacionamento Central Paulista',
    address: 'Av. paulista, 900',
    dateTimeRange: '08/06 · 19:00–21:00',
    spotCode: 'C03 · Nível 1',
    status: 'Ativo',
    paymentStatus: 'Pago',
    totalAmount: 24,
    distanceMeters: '120m',
    billingLabel: 'Hora',
    imageUrl: 'assets/images/png/garage-interior.png',
  },
  {
    id: 'res-frei-caneca-1',
    garageId: 'spot-frei-caneca',
    garageName: 'Shopping Frei Caneca P2',
    address: 'Shopping Frei Caneca P2',
    dateTimeRange: '08/06 · 19:00–21:00',
    spotCode: 'C03 · Nível 1',
    status: 'Em andamento',
    paymentStatus: 'Pendente',
    totalAmount: 24,
    distanceMeters: '180m',
    billingLabel: 'Hora',
    imageUrl: 'assets/images/png/garage-interior.png',
  },
  {
    id: 'res-frei-caneca-2',
    garageId: 'spot-frei-caneca',
    garageName: 'Shopping Frei Caneca P2',
    address: 'Shopping Frei Caneca P2',
    dateTimeRange: '08/06 · 19:00–21:00',
    spotCode: 'C03 · Nível 1',
    status: 'Concluído',
    paymentStatus: 'Pago',
    totalAmount: 24,
    distanceMeters: '180m',
    billingLabel: 'Hora',
    imageUrl: 'assets/images/png/garage-interior.png',
  },
  {
    id: 'res-jardins-1',
    garageId: 'vaga-jardins-residence',
    garageName: 'Vaga Jardins Residence',
    address: 'Alameda Santos, 1420',
    dateTimeRange: '06/06 · 14:00–18:00',
    spotCode: 'B12 · Subsolo 1',
    status: 'Concluído',
    paymentStatus: 'Pago',
    totalAmount: 32,
    distanceMeters: '210m',
    billingLabel: 'Hora',
    imageUrl: 'assets/images/png/garage-tesla.png',
  },
  {
    id: 'res-masp-center',
    garageId: 'estaciona-masp-center',
    garageName: 'Estaciona MASP Center',
    address: 'Rua Carlos Comenale, 85',
    dateTimeRange: '04/06 · 09:00–12:00',
    spotCode: 'A07 · Térreo',
    status: 'Concluído',
    paymentStatus: 'Pago',
    totalAmount: 24,
    distanceMeters: '150m',
    billingLabel: 'Hora',
    imageUrl: 'assets/images/png/garage-outdoor.png',
  },
  {
    id: 'res-trianon-vip',
    garageId: 'garagem-trianon-vip',
    garageName: 'Garagem Trianon VIP',
    address: 'Alameda Jaú, 1190',
    dateTimeRange: '10/06 · 08:00–18:00',
    spotCode: 'D04 · Nível 1',
    status: 'Ativo',
    paymentStatus: 'Pendente',
    totalAmount: 30,
    distanceMeters: '250m',
    billingLabel: 'Diária',
    imageUrl: 'assets/images/png/garage-interior.png',
  },
];

export type PaymentResult =
  | 'paid'
  | 'no-pending-booking'
  | 'insufficient-wallet-balance';

@Injectable({
  providedIn: 'root',
})
export class BookingService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly garageService = inject(GarageService);
  private readonly apiBaseUrl = inject(API_BASE_URL).replace(/\/+$/, '');

  readonly bookings = signal<BookingItem[]>(INITIAL_BOOKINGS);
  readonly activeFilter = signal<BookingFilter>('Todas');
  readonly selectedBookingId = signal<string>(
    INITIAL_BOOKINGS.find((item) => item.paymentStatus === 'Pendente')?.id ?? ''
  );

  readonly billingMode = signal<BillingMode>('day');
  readonly selectedDays = signal<number[]>([11, 14]);
  readonly selectedHours = signal<number>(2);
  readonly paymentMethod = signal<PaymentMethodType>('card');
  readonly walletBalance = signal<number>(23.5);

  readonly pixCode = signal<string>(
    '06465a4s654d32a13654r68a4s5d.pix.a3s21d68w4as54f23r1bv'
  );

  readonly filterOptions: BookingFilter[] = [
    'Todas',
    'Em andamento',
    'Concluidas',
    'Ativas',
    'Canceladas',
  ];

  readonly filteredBookings = computed(() => {
    const filter = this.activeFilter();
    const all = this.bookings();

    if (filter === 'Em andamento') {
      return all.filter((item) => item.status === 'Em andamento');
    }
    if (filter === 'Concluidas') {
      return all.filter((item) => item.status === 'Concluído');
    }
    if (filter === 'Ativas') {
      return all.filter((item) => item.status === 'Ativo');
    }
    if (filter === 'Canceladas') {
      return all.filter((item) => item.status === 'Cancelada');
    }
    return all;
  });

  readonly paymentCandidates = computed(() =>
    this.bookings().filter((item) => item.paymentStatus === 'Pendente')
  );

  readonly selectedBooking = computed(
    () => this.paymentCandidates().find((item) => item.id === this.selectedBookingId())
  );

  readonly selectedBookingTotal = computed(() => {
    const booking = this.selectedBooking();
    return booking?.apiStatus === undefined ? null : booking.totalAmount;
  });

  readonly baseSubtotal = computed(() => {
    const bookingTotal = this.selectedBookingTotal();
    if (bookingTotal !== null) {
      return bookingTotal;
    }
    if (this.billingMode() === 'hour') {
      return this.selectedHours() * 8;
    }
    const daysCount = Math.max(1, this.selectedDays().length);
    return daysCount * 12;
  });

  readonly serviceFee = computed(() =>
    this.selectedBookingTotal() !== null
      ? 0
      : this.billingMode() === 'hour'
        ? 1.5
        : 2.0,
  );

  readonly discountAmount = computed(() =>
    this.selectedBookingTotal() !== null
      ? 0
      : this.billingMode() === 'hour'
        ? 5.0
        : 0.0,
  );

  readonly finalTotal = computed(() =>
    Math.max(
      0,
      this.baseSubtotal() + this.serviceFee() - this.discountAmount()
    )
  );
  readonly currentBooking = signal<BookingResponse | null>(null);
  readonly loading = signal(false);
  readonly creating = signal(false);
  readonly cancellingBookingId = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly usingMockBookings = signal(false);

  private mockBookingSequence = 0;

  setFilter = (filter: BookingFilter): void => {
    this.activeFilter.set(filter);
  };

  clearErrorMessage = (): void => {
    this.errorMessage.set(null);
  };

  selectBooking = (id: string): void => {
    const candidate = this.paymentCandidates().find((item) => item.id === id);
    this.selectedBookingId.set(candidate?.id ?? '');
  };

  loadBookings = (): void => {
    if (this.loading()) {
      return;
    }

    this.errorMessage.set(null);
    if (this.authService.isMockSession()) {
      this.usingMockBookings.set(true);
      return;
    }

    this.loading.set(true);
    this.http.get<BookingResponse[]>(`${this.apiBaseUrl}/bookings`).subscribe({
      next: (responses) => {
        const items = responses.map((response) => this.mapBooking(response));
        this.bookings.set(items);
        this.usingMockBookings.set(false);
        const selected = items.find((item) => item.id === this.selectedBookingId());
        this.selectedBookingId.set(
          selected?.paymentStatus === 'Pendente'
            ? selected.id
            : items.find((item) => item.paymentStatus === 'Pendente')?.id ?? '',
        );
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(this.getErrorMessage(error));
        this.loading.set(false);
      },
    });
  };

  loadBookingById = (bookingId: string): void => {
    const localBooking = this.bookings().find((item) => item.id === bookingId);
    if (this.authService.isMockSession() || bookingId.startsWith('mock-booking-')) {
      this.currentBooking.set(localBooking ? this.toBookingResponse(localBooking) : null);
      if (!localBooking) {
        this.errorMessage.set('Reserva não encontrada');
      } else {
        this.selectedBookingId.set(localBooking.id);
      }
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    this.http
      .get<BookingResponse>(`${this.apiBaseUrl}/bookings/${encodeURIComponent(bookingId)}`)
      .subscribe({
        next: (response) => {
          this.upsertBooking(response);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.errorMessage.set(this.getErrorMessage(error));
          this.loading.set(false);
        },
      });
  };

  createBooking = (
    request: BookingRequest,
    estimatedTotal: number,
    useMockData: boolean,
  ): Observable<BookingResponse> => {
    this.errorMessage.set(null);
    this.creating.set(true);

    if (this.authService.isMockSession() || useMockData) {
      const response: BookingResponse = {
        ...request,
        bookingId: `mock-booking-${Date.now()}-${++this.mockBookingSequence}`,
        totalAmount: estimatedTotal,
        status: 'PENDING',
        createdAt: new Date().toISOString(),
      };
      return of(response).pipe(
        tap((booking) => this.upsertBooking(booking)),
        finalize(() => this.creating.set(false)),
      );
    }

    return this.http
      .post<BookingResponse>(`${this.apiBaseUrl}/bookings`, request)
      .pipe(
        tap((booking) => this.upsertBooking(booking)),
        catchError((error: unknown) => {
          this.errorMessage.set(this.getErrorMessage(error));
          return throwError(() => error);
        }),
        finalize(() => this.creating.set(false)),
      );
  };

  cancelBooking = (bookingId: string): Observable<BookingResponse> => {
    const booking = this.bookings().find((item) => item.id === bookingId);
    if (!booking) {
      this.errorMessage.set('Reserva não encontrada');
      return throwError(() => new Error('Booking not found'));
    }
    if (!this.canCancelBooking(booking)) {
      this.errorMessage.set('Esta reserva não pode ser cancelada.');
      return throwError(() => new Error('Booking cannot be cancelled'));
    }

    if (
      this.authService.isMockSession() ||
      bookingId.startsWith('mock-booking-') ||
      booking.apiStatus === undefined
    ) {
      const response: BookingResponse = {
        ...this.toBookingResponse(booking),
        status: 'CANCELLED',
      };
      this.upsertBooking(response);
      return of(response);
    }

    this.errorMessage.set(null);
    this.cancellingBookingId.set(bookingId);
    return this.http
      .patch<BookingResponse>(
        `${this.apiBaseUrl}/bookings/${encodeURIComponent(bookingId)}/cancel`,
        null,
      )
      .pipe(
        tap((response) => this.upsertBooking(response)),
        catchError((error: unknown) => {
          this.errorMessage.set(this.getErrorMessage(error));
          return throwError(() => error);
        }),
        finalize(() => this.cancellingBookingId.set(null)),
      );
  };

  setBillingMode = (mode: BillingMode): void => {
    this.billingMode.set(mode);
  };

  toggleCalendarDay = (day: number): void => {
    const current = this.selectedDays();
    if (current.includes(day)) {
      if (current.length > 1) {
        this.selectedDays.set(current.filter((d) => d !== day));
      }
    } else {
      this.selectedDays.set([...current, day].sort((a, b) => a - b));
    }
  };

  incrementHours = (): void => {
    this.selectedHours.update((h) => Math.min(24, h + 1));
  };

  decrementHours = (): void => {
    this.selectedHours.update((h) => Math.max(1, h - 1));
  };

  setPaymentMethod = (method: PaymentMethodType): void => {
    this.paymentMethod.set(method);
  };

  addBookingFromGarage = (garage: GarageItem): BookingItem => {
    const existing = this.bookings().find((b) => b.garageId === garage.id);
    if (existing) {
      this.selectedBookingId.set(existing.id);
      if (existing.status === 'Em andamento') {
        return existing;
      }

      const resumedBooking = { ...existing, status: 'Em andamento' as const };
      this.bookings.update((list) =>
        list.map((item) => (item.id === existing.id ? resumedBooking : item))
      );
      return resumedBooking;
    }

    const newBooking: BookingItem = {
      id: `res-${garage.id}`,
      garageId: garage.id,
      garageName: garage.name,
      address: garage.address,
      dateTimeRange: 'Hoje · 19:00–21:00',
      spotCode: 'A01 · Nível 1',
      status: 'Em andamento',
      paymentStatus: 'Pendente',
      totalAmount: garage.hourlyPrice * 2,
      distanceMeters: garage.distance,
      billingLabel: 'Hora',
      imageUrl: garage.imageUrl,
    };

    this.bookings.update((list) => [newBooking, ...list]);
    this.selectedBookingId.set(newBooking.id);
    return newBooking;
  };

  markSelectedBookingPaid = (): PaymentResult => {
    const activeId = this.selectedBookingId();
    const booking = this.paymentCandidates().find((item) => item.id === activeId);
    if (!booking) {
      return 'no-pending-booking';
    }

    const total = booking.apiStatus === undefined
      ? this.finalTotal()
      : booking.totalAmount;
    if (this.paymentMethod() === 'wallet' && this.walletBalance() < total) {
      return 'insufficient-wallet-balance';
    }

    this.bookings.update((list) =>
      list.map((item) =>
        item.id === activeId
          ? {
              ...item,
              status: item.status === 'Em andamento' ? 'Ativo' : item.status,
              paymentStatus: 'Pago',
              apiStatus: item.apiStatus === 'PENDING' ? 'CONFIRMED' : item.apiStatus,
              totalAmount: total,
            }
          : item
      )
    );

    if (this.paymentMethod() === 'wallet') {
      this.walletBalance.update((balance) => balance - total);
    }

    this.selectedBookingId.set(this.paymentCandidates()[0]?.id ?? '');
    return 'paid';
  };

  estimateBookingTotal = (
    garage: GarageItem,
    bookingType: BookingType,
    startDateTime: string,
    endDateTime: string,
  ): number => {
    const durationMs = Date.parse(endDateTime) - Date.parse(startDateTime);
    if (!Number.isFinite(durationMs) || durationMs <= 0) {
      return 0;
    }

    const unitMs = bookingType === 'HOURLY' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    const units = Math.ceil(durationMs / unitMs);
    const rate = bookingType === 'HOURLY' ? garage.hourlyPrice : garage.dailyPrice;
    return Number((units * rate).toFixed(2));
  };

  canCancelBooking = (booking: BookingItem): boolean =>
    booking.apiStatus
      ? booking.apiStatus === 'PENDING' || booking.apiStatus === 'CONFIRMED'
      : booking.status === 'Em andamento' || booking.status === 'Ativo';

  private upsertBooking(response: BookingResponse): void {
    const item = this.mapBooking(response);
    this.currentBooking.set(response);
    this.bookings.update((items) => {
      const exists = items.some((booking) => booking.id === response.bookingId);
      return exists
        ? items.map((booking) => booking.id === response.bookingId ? item : booking)
        : [item, ...items];
    });
    this.selectedBookingId.set(response.bookingId);
  }

  private mapBooking(response: BookingResponse): BookingItem {
    const garage = this.garageService.garages().find(
      (item) => item.id === response.garageId,
    );
    const status: BookingItem['status'] = this.mapStatus(response.status);
    const paymentStatus: BookingItem['paymentStatus'] =
      response.status === 'PENDING'
        ? 'Pendente'
        : response.status === 'CANCELLED'
          ? 'Cancelado'
          : 'Pago';

    return {
      id: response.bookingId,
      garageId: response.garageId,
      garageName: garage?.name ?? `Garagem ${response.garageId.slice(0, 8)}`,
      address: garage?.address ?? 'Endereço indisponível',
      dateTimeRange: this.formatDateTimeRange(
        response.startDateTime,
        response.endDateTime,
      ),
      spotCode: `Veículo ${response.vehicleId.slice(0, 8)}`,
      status,
      paymentStatus,
      totalAmount: response.totalAmount,
      distanceMeters: garage?.distance ?? '—',
      billingLabel: response.bookingType === 'HOURLY' ? 'Hora' : 'Diária',
      imageUrl: garage?.imageUrl ?? 'assets/images/png/garage-interior.png',
      apiStatus: response.status,
      vehicleId: response.vehicleId,
      startDateTime: response.startDateTime,
      endDateTime: response.endDateTime,
    };
  }

  private mapStatus(status: BookingApiStatus): BookingItem['status'] {
    switch (status) {
      case 'PENDING':
        return 'Em andamento';
      case 'CONFIRMED':
        return 'Ativo';
      case 'CANCELLED':
        return 'Cancelada';
      case 'COMPLETED':
        return 'Concluído';
    }
  }

  private formatDateTimeRange(startDateTime: string, endDateTime: string): string {
    const start = new Date(startDateTime);
    const end = new Date(endDateTime);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) {
      return `${startDateTime} – ${endDateTime}`;
    }

    const dateFormat = new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
    });
    const timeFormat = new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    return `${dateFormat.format(start)} · ${timeFormat.format(start)}–${timeFormat.format(end)}`;
  }

  private toBookingResponse(booking: BookingItem): BookingResponse {
    const startDateTime = booking.startDateTime ?? new Date().toISOString();
    const endDateTime =
      booking.endDateTime ?? new Date(Date.now() + 60 * 60 * 1000).toISOString();
    return {
      bookingId: booking.id,
      garageId: booking.garageId,
      vehicleId: booking.vehicleId ?? 'mock-vehicle',
      bookingType: booking.billingLabel === 'Hora' ? 'HOURLY' : 'DAILY',
      startDateTime,
      endDateTime,
      totalAmount: booking.totalAmount,
      status: booking.apiStatus ?? 'PENDING',
    };
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      switch (error.status) {
        case 400:
          return 'Horário indisponível ou dados da reserva inválidos';
        case 401:
          return 'Sessão expirada. Faça login novamente';
        case 404:
          return 'Reserva não encontrada';
        case 0:
        case 500:
          return 'Erro ao processar reserva. Tente novamente.';
      }
    }
    return 'Erro ao processar reserva. Tente novamente.';
  }
}

