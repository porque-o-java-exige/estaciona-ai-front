import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import {
  Observable,
  Subscription,
  catchError,
  finalize,
  forkJoin,
  map,
  of,
  switchMap,
  tap,
  throwError,
} from 'rxjs';
import {
  BillingMode,
  BookingApiStatus,
  BookingFilter,
  BookingItem,
  BookingRequest,
  BookingResponse,
  BookingReviewRequest,
  BookingScope,
  BookingType,
  DriverReviewResponse,
  GarageItem,
  GarageResponse,
  GarageReviewResponse,
  PaymentMethodType,
  VehicleResponse,
} from '../interfaces';
import { API_BASE_URL } from './api-base-url';
import { AuthService } from './auth.service';
import { GarageService } from './garage.service';
import { VehicleService } from './vehicle.service';

const DEFAULT_GARAGE_IMAGE = 'assets/images/png/garage-interior.png';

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

interface ResolvedGarageMetadata {
  name?: string;
  address?: string;
  distanceMeters?: string;
  imageUrl?: string;
  ownerId?: string;
}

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
  private readonly vehicleService = inject(VehicleService);
  private readonly apiBaseUrl = inject(API_BASE_URL).replace(/\/+$/, '');

  private readonly initialAuthMode = this.authService.authMode();

  readonly bookings = signal<BookingItem[]>(
    this.initialAuthMode === 'api' ? [] : [...INITIAL_BOOKINGS],
  );
  readonly ownerBookings = signal<BookingItem[]>([]);
  readonly activeFilter = signal<BookingFilter>('Todas');
  readonly activeScope = signal<BookingScope>('driver');
  readonly selectedBookingId = signal<string>(
    this.initialAuthMode === 'api'
      ? ''
      : INITIAL_BOOKINGS.find((item) => item.paymentStatus === 'Pendente')?.id ?? '',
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

  readonly filteredBookings = computed(() =>
    this.applyFilter(this.bookings(), this.activeFilter()),
  );

  readonly filteredOwnerBookings = computed(() =>
    this.applyFilter(this.ownerBookings(), this.activeFilter()),
  );

  readonly visibleBookings = computed(() =>
    this.activeScope() === 'owner'
      ? this.filteredOwnerBookings()
      : this.filteredBookings(),
  );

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
  readonly refreshing = signal(false);
  readonly creating = signal(false);
  readonly cancellingBookingId = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly usingMockBookings = signal(this.initialAuthMode === 'mock');
  readonly ownerBookingsLoading = signal(false);
  readonly ownerBookingsError = signal<string | null>(null);
  readonly submittingReview = signal(false);
  readonly reviewErrorMessage = signal<string | null>(null);

  private readonly garageCache = new Map<string, GarageResponse>();
  private readonly garageMetadataCache = new Map<string, ResolvedGarageMetadata>();
  private readonly vehicleCache = new Map<string, VehicleResponse>();
  private readonly reviewedBookingIds = new Set<string>();
  private mockBookingSequence = 0;
  private hasLoadedApiBookings = false;
  private hasLoadedOwnerBookings = false;
  private hasFetchedVehiclesForEnrichment = false;
  private loadBookingsSub: Subscription | null = null;
  private enrichBookingsSub: Subscription | null = null;
  private loadOwnerBookingsSub: Subscription | null = null;
  private lastAuthSessionKey = this.buildAuthSessionKey();

  private readonly authSyncEffect = effect(() => {
    const nextKey = this.buildAuthSessionKey();
    if (nextKey === this.lastAuthSessionKey) {
      return;
    }

    const previousMode = this.lastAuthSessionKey.split(':')[0];
    this.lastAuthSessionKey = nextKey;
    const mode = this.authService.authMode();

    this.resetCaches();

    if (mode === 'api') {
      this.usingMockBookings.set(false);
      if (previousMode === 'api') {
        this.bookings.set([]);
        this.selectedBookingId.set('');
      } else {
        const realBookings = this.bookings().filter(
          (item) => !this.isMockBookingItem(item),
        );
        this.bookings.set(realBookings);
        this.syncSelectedBooking(realBookings);
      }
      this.ownerBookings.set([]);
      this.ownerBookingsError.set(null);
      this.errorMessage.set(null);
      this.reviewErrorMessage.set(null);
      return;
    }

    if (mode === 'mock') {
      this.usingMockBookings.set(true);
      if (previousMode === 'api' || this.bookings().length === 0) {
        this.bookings.set([...INITIAL_BOOKINGS]);
      } else {
        const existingMockItems = this.bookings().filter((item) =>
          this.isMockBookingItem(item),
        );
        this.bookings.set(
          existingMockItems.length > 0 ? existingMockItems : [...INITIAL_BOOKINGS],
        );
      }
      this.syncSelectedBooking(this.bookings());
      this.ownerBookings.set([]);
      this.ownerBookingsError.set(null);
      this.errorMessage.set(null);
      this.reviewErrorMessage.set(null);
      return;
    }

    this.usingMockBookings.set(false);
    this.bookings.set([]);
    this.ownerBookings.set([]);
    this.selectedBookingId.set('');
    this.currentBooking.set(null);
    this.errorMessage.set(null);
    this.ownerBookingsError.set(null);
    this.reviewErrorMessage.set(null);
  });

  setFilter = (filter: BookingFilter): void => {
    this.activeFilter.set(filter);
  };

  setScope = (scope: BookingScope): void => {
    this.activeScope.set(scope);
  };

  clearErrorMessage = (): void => {
    this.errorMessage.set(null);
  };

  clearReviewError = (): void => {
    this.reviewErrorMessage.set(null);
  };

  selectBooking = (id: string): void => {
    const candidate = this.paymentCandidates().find((item) => item.id === id);
    this.selectedBookingId.set(candidate?.id ?? '');
  };

  loadBookings = (force = false): void => {
    if (this.loading() && !force) {
      return;
    }

    this.errorMessage.set(null);
    if (this.authService.isMockSession()) {
      this.usingMockBookings.set(true);
      if (this.bookings().length === 0) {
        this.bookings.set([...INITIAL_BOOKINGS]);
        this.syncSelectedBooking(this.bookings());
      }
      return;
    }

    if (this.authService.authMode() === 'api') {
      if (this.bookings().some((item) => this.isSeedMockBooking(item))) {
        const preserved = this.bookings().filter(
          (item) => !this.isSeedMockBooking(item),
        );
        this.bookings.set(preserved);
        this.syncSelectedBooking(preserved);
      }
      this.usingMockBookings.set(false);
    }

    if (force) {
      this.loadBookingsSub?.unsubscribe();
      this.enrichBookingsSub?.unsubscribe();
      this.hasFetchedVehiclesForEnrichment = false;
    }

    const isRefresh = force && this.hasLoadedApiBookings;
    this.loading.set(true);
    this.refreshing.set(isRefresh);

    this.loadBookingsSub = this.http
      .get<BookingResponse[]>(`${this.apiBaseUrl}/bookings`)
      .pipe(
        finalize(() => {
          this.loading.set(false);
          this.refreshing.set(false);
        }),
      )
      .subscribe({
        next: (responses) => {
          const list = Array.isArray(responses) ? responses : [];
          const sortedResponses = this.sortBookingResponses(list);
          const apiItems = sortedResponses.map((response) =>
            this.mapBooking(response, 'driver'),
          );
          const apiIds = new Set(apiItems.map((item) => item.id));
          const localMockBookings = this.bookings().filter(
            (item) =>
              this.isLocalCreatedMockBooking(item) && !apiIds.has(item.id),
          );
          const items = [...localMockBookings, ...apiItems];
          this.bookings.set(items);
          this.usingMockBookings.set(false);
          this.hasLoadedApiBookings = true;
          this.syncSelectedBooking(items);
          this.enrichApiBookings(sortedResponses, 'driver');
        },
        error: (error: unknown) => {
          this.errorMessage.set(this.getErrorMessage(error));
        },
      });
  };

  loadOwnerBookings = (force = false): void => {
    if (this.ownerBookingsLoading() && !force) {
      return;
    }
    if (!force && this.hasLoadedOwnerBookings) {
      return;
    }

    this.ownerBookingsError.set(null);
    if (this.authService.isMockSession()) {
      this.ownerBookings.set([]);
      this.hasLoadedOwnerBookings = true;
      return;
    }

    if (force) {
      this.loadOwnerBookingsSub?.unsubscribe();
    }

    this.ownerBookingsLoading.set(true);
    this.loadOwnerBookingsSub = this.http
      .get<GarageResponse[]>(`${this.apiBaseUrl}/garages/owner`)
      .pipe(
        switchMap((garages) => {
          const owned = (Array.isArray(garages) ? garages : []).filter(
            (garage) =>
              Boolean(garage?.garageId) &&
              !garage.garageId.startsWith('own-gar-'),
          );
          for (const garage of owned) {
            this.garageCache.set(garage.garageId, garage);
          }

          if (owned.length === 0) {
            return of({
              responses: [] as BookingResponse[],
              failedCount: 0,
              totalCount: 0,
            });
          }

          return forkJoin(
            owned.map((garage) =>
              this.http
                .get<BookingResponse[]>(
                  `${this.apiBaseUrl}/bookings/garage/${encodeURIComponent(garage.garageId)}`,
                )
                .pipe(
                  map((bookings) => ({
                    bookings: Array.isArray(bookings) ? bookings : [],
                    failed: false,
                  })),
                  catchError(() =>
                    of({ bookings: [] as BookingResponse[], failed: true }),
                  ),
                ),
            ),
          ).pipe(
            map((results) => ({
              responses: results.flatMap((result) => result.bookings),
              failedCount: results.filter((result) => result.failed).length,
              totalCount: results.length,
            })),
          );
        }),
        finalize(() => this.ownerBookingsLoading.set(false)),
      )
      .subscribe({
        next: ({ responses, failedCount, totalCount }) => {
          if (totalCount > 0 && failedCount === totalCount) {
            this.ownerBookingsError.set(
              'Não foi possível carregar as reservas das suas garagens. Tente novamente.',
            );
            return;
          }

          const deduplicated = Array.from(
            new Map<string, BookingResponse>(
              responses.map((item): [string, BookingResponse] => [
                item.bookingId,
                item,
              ]),
            ).values(),
          );
          const sorted = this.sortBookingResponses(deduplicated);
          this.ownerBookings.set(
            sorted.map((response) => this.mapBooking(response, 'owner')),
          );
          this.hasLoadedOwnerBookings = true;
        },
        error: (error: unknown) => {
          this.ownerBookingsError.set(this.getErrorMessage(error));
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
          this.enrichApiBookings([response], 'driver');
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
    garageContext?: GarageItem,
  ): Observable<BookingResponse> => {
    this.errorMessage.set(null);
    this.creating.set(true);

    if (garageContext) {
      this.rememberGarageMetadata(garageContext);
    }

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
    const booking =
      this.bookings().find((item) => item.id === bookingId) ??
      this.ownerBookings().find((item) => item.id === bookingId);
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
      this.applyUpdatedBooking(response, booking.bookingRole ?? 'driver');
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
        tap((response) =>
          this.applyUpdatedBooking(response, booking.bookingRole ?? 'driver'),
        ),
        catchError((error: unknown) => {
          this.errorMessage.set(this.getErrorMessage(error));
          return throwError(() => error);
        }),
        finalize(() => this.cancellingBookingId.set(null)),
      );
  };

  submitReview = (
    booking: BookingItem,
    payload: { rating: number; comment?: string },
  ): Observable<GarageReviewResponse | DriverReviewResponse> => {
    this.reviewErrorMessage.set(null);

    if (booking.apiStatus !== 'COMPLETED' && booking.status !== 'Concluído') {
      const message = 'Apenas reservas concluídas podem ser avaliadas.';
      this.reviewErrorMessage.set(message);
      return throwError(() => new Error(message));
    }

    const rating = Math.round(payload.rating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      const message = 'Selecione uma nota entre 1 e 5 estrelas.';
      this.reviewErrorMessage.set(message);
      return throwError(() => new Error(message));
    }

    const trimmedComment = payload.comment?.trim().slice(0, 500) ?? '';
    const request: BookingReviewRequest = trimmedComment
      ? { bookingId: booking.id, rating, comment: trimmedComment }
      : { bookingId: booking.id, rating };

    this.submittingReview.set(true);

    if (this.authService.isMockSession() || this.isMockBookingItem(booking)) {
      const mockResponse: GarageReviewResponse = {
        id: `mock-review-${Date.now()}`,
        bookingId: booking.id,
        garageId: booking.garageId,
        rating,
        comment: trimmedComment || undefined,
        createdAt: new Date().toISOString(),
      };
      return of(mockResponse).pipe(
        tap(() => this.markBookingReviewed(booking.id)),
        finalize(() => this.submittingReview.set(false)),
      );
    }

    const currentUserId = this.authService.authenticatedUser()?.userId;
    const isOwnerReview =
      booking.bookingRole === 'owner' ||
      (Boolean(booking.driverId) &&
        Boolean(currentUserId) &&
        booking.driverId !== currentUserId);
    const endpoint = isOwnerReview
      ? `${this.apiBaseUrl}/drivers/reviews`
      : `${this.apiBaseUrl}/garages/reviews`;

    return this.http
      .post<GarageReviewResponse | DriverReviewResponse>(endpoint, request)
      .pipe(
        tap(() => this.markBookingReviewed(booking.id)),
        catchError((error: unknown) => {
          this.reviewErrorMessage.set(this.getReviewErrorMessage(error));
          return throwError(() => error);
        }),
        finalize(() => this.submittingReview.set(false)),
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
              apiStatus:
                item.apiStatus === 'PENDING' || item.apiStatus === 'IN_PROGRESS'
                  ? 'CONFIRMED'
                  : item.apiStatus,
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

  findBookingForGarage = (garageId: string): Observable<BookingItem | null> => {
    const pickMatching = (items: BookingItem[]): BookingItem | null => {
      const candidates = items.filter(
        (item) =>
          item.garageId === garageId &&
          item.apiStatus !== undefined &&
          item.apiStatus !== 'CANCELLED' &&
          !item.id.startsWith('mock-booking-'),
      );
      return (
        candidates.find(
          (item) =>
            item.apiStatus === 'CONFIRMED' ||
            item.apiStatus === 'ACTIVE' ||
            item.apiStatus === 'PENDING' ||
            item.apiStatus === 'IN_PROGRESS',
        ) ??
        candidates[0] ??
        null
      );
    };

    const existing = pickMatching(this.bookings());
    if (existing || this.hasLoadedApiBookings || this.authService.authMode() !== 'api') {
      return of(existing);
    }

    return this.http.get<BookingResponse[]>(`${this.apiBaseUrl}/bookings`).pipe(
      map((responses) => {
        const list = Array.isArray(responses) ? responses : [];
        const sorted = this.sortBookingResponses(list);
        const items = sorted.map((response) => this.mapBooking(response, 'driver'));
        this.bookings.set(items);
        this.usingMockBookings.set(false);
        this.hasLoadedApiBookings = true;
        this.syncSelectedBooking(items);
        return pickMatching(items);
      }),
      catchError(() => of(null)),
    );
  };

  canCancelBooking = (booking: BookingItem): boolean =>
    booking.apiStatus
      ? booking.apiStatus === 'PENDING' ||
        booking.apiStatus === 'CONFIRMED' ||
        booking.apiStatus === 'IN_PROGRESS' ||
        booking.apiStatus === 'ACTIVE'
      : booking.status === 'Em andamento' || booking.status === 'Ativo';

  private enrichApiBookings(
    responses: BookingResponse[],
    scope: BookingScope,
  ): void {
    if (responses.length === 0 || this.authService.isMockSession()) {
      return;
    }

    const missingGarageIds = Array.from(
      new Set(
        responses
          .map((item) => item.garageId)
          .filter(
            (garageId) =>
              Boolean(garageId) && !this.findGarageMetadata(garageId),
          ),
      ),
    );

    const needsVehicles =
      scope === 'driver' &&
      !this.hasFetchedVehiclesForEnrichment &&
      responses.some(
        (item) =>
          Boolean(item.vehicleId) && !this.findVehicleMetadata(item.vehicleId),
      );

    if (missingGarageIds.length === 0 && !needsVehicles) {
      return;
    }

    const garageRequests = missingGarageIds.map((garageId) =>
      this.http
        .get<GarageResponse>(
          `${this.apiBaseUrl}/garages/${encodeURIComponent(garageId)}`,
        )
        .pipe(
          map((garage) => ({ garageId, garage })),
          catchError(() =>
            of({ garageId, garage: null as GarageResponse | null }),
          ),
        ),
    );

    const vehiclesRequest = needsVehicles
      ? this.http
          .get<VehicleResponse[]>(`${this.apiBaseUrl}/vehicles`)
          .pipe(catchError(() => of([] as VehicleResponse[])))
      : of(null as VehicleResponse[] | null);

    const garagesRequest: Observable<
      Array<{ garageId: string; garage: GarageResponse | null }>
    > =
      garageRequests.length > 0
        ? forkJoin(garageRequests)
        : of<Array<{ garageId: string; garage: GarageResponse | null }>>([]);

    this.enrichBookingsSub = forkJoin({
      garages: garagesRequest,
      vehicles: vehiclesRequest,
    }).subscribe(({ garages, vehicles }) => {
      let updated = false;

      for (const entry of garages) {
        if (entry.garage) {
          this.garageCache.set(entry.garageId, entry.garage);
          updated = true;
        }
      }

      if (vehicles !== null) {
        this.hasFetchedVehiclesForEnrichment = true;
        const vehicleList = Array.isArray(vehicles) ? vehicles : [];
        for (const vehicle of vehicleList) {
          if (vehicle?.id) {
            this.vehicleCache.set(vehicle.id, vehicle);
            updated = true;
          }
        }
      }

      if (updated) {
        this.reapplyEnrichment(scope);
      }
    });
  }

  private reapplyEnrichment(scope: BookingScope): void {
    const targetSignal =
      scope === 'owner' ? this.ownerBookings : this.bookings;
    targetSignal.update((items) =>
      items.map((item) => {
        const garage = this.findGarageMetadata(item.garageId);
        const vehicle =
          scope === 'driver' && item.vehicleId
            ? this.findVehicleMetadata(
                item.vehicleId,
                this.isMockBookingItem(item) ||
                  this.authService.isMockSession(),
              )
            : null;
        const vehicleLabel = vehicle
          ? this.formatVehicleLabel(vehicle)
          : item.vehicleLabel;

        return {
          ...item,
          garageName: garage?.name || item.garageName,
          address: garage?.address || item.address,
          distanceMeters: garage?.distanceMeters || item.distanceMeters,
          imageUrl: garage?.imageUrl || item.imageUrl,
          garageOwnerId: garage?.ownerId ?? item.garageOwnerId,
          vehicleLabel,
          spotCode: vehicleLabel ?? item.spotCode,
        };
      }),
    );
  }

  private rememberGarageMetadata(garage: GarageItem): void {
    this.garageMetadataCache.set(garage.id, {
      name: garage.name,
      address: garage.address,
      distanceMeters: garage.distance,
      imageUrl: garage.imageUrl,
    });
  }

  private findGarageMetadata(garageId: string): ResolvedGarageMetadata | null {
    const cached = this.garageCache.get(garageId);
    const localMeta = this.garageMetadataCache.get(garageId);
    const fromCatalog = this.garageService
      .garages()
      .find((item) => item.id === garageId);
    const fromSelected =
      this.garageService.selectedGarage()?.id === garageId
        ? this.garageService.selectedGarage()
        : null;
    const fromDetails =
      this.garageService.garageDetails()?.garageId === garageId
        ? this.garageService.garageDetails()
        : null;
    const fromOwnerGarages = this.garageService
      .ownerGarages()
      .find((item) => item.id === garageId);

    const apiGarage = cached ?? fromDetails;
    const itemGarage = fromSelected ?? fromCatalog;

    if (apiGarage) {
      return {
        name:
          apiGarage.name?.trim() ||
          itemGarage?.name ||
          localMeta?.name ||
          apiGarage.address?.trim() ||
          undefined,
        address:
          apiGarage.address?.trim() ||
          itemGarage?.address ||
          localMeta?.address ||
          undefined,
        distanceMeters: itemGarage?.distance ?? localMeta?.distanceMeters,
        imageUrl:
          this.sanitizeImageUrl(apiGarage.coverImageUrl) ??
          this.sanitizeImageUrl(apiGarage.images?.[0]) ??
          itemGarage?.imageUrl ??
          localMeta?.imageUrl,
        ownerId: apiGarage.ownerId ?? localMeta?.ownerId,
      };
    }

    if (itemGarage) {
      return {
        name: itemGarage.name,
        address: itemGarage.address,
        distanceMeters: itemGarage.distance,
        imageUrl: itemGarage.imageUrl,
        ownerId: localMeta?.ownerId,
      };
    }

    if (fromOwnerGarages) {
      return {
        name: fromOwnerGarages.name,
        address: fromOwnerGarages.address,
        imageUrl: fromOwnerGarages.imageUrl,
        ownerId: localMeta?.ownerId,
      };
    }

    return localMeta ?? null;
  }

  private findVehicleMetadata(
    vehicleId: string,
    allowMockVehicles = false,
  ): VehicleResponse | null {
    const cached = this.vehicleCache.get(vehicleId);
    if (cached) {
      return cached;
    }

    if (!allowMockVehicles && this.vehicleService.usingMockVehicles()) {
      return null;
    }

    return (
      this.vehicleService
        .vehicles()
        .find((vehicle) => vehicle.id === vehicleId) ?? null
    );
  }

  private upsertBooking(response: BookingResponse): void {
    const item = this.mapBooking(response, 'driver');
    this.currentBooking.set(response);
    this.bookings.update((items) => {
      const cleaned =
        this.authService.authMode() === 'api' &&
        !response.bookingId.startsWith('mock-booking-')
          ? items.filter((booking) => !this.isSeedMockBooking(booking))
          : items;
      const exists = cleaned.some((booking) => booking.id === response.bookingId);
      return exists
        ? cleaned.map((booking) =>
            booking.id === response.bookingId ? item : booking,
          )
        : [item, ...cleaned];
    });
    this.selectedBookingId.set(response.bookingId);
  }

  private applyUpdatedBooking(
    response: BookingResponse,
    scope: BookingScope,
  ): void {
    this.currentBooking.set(response);
    const driverItem = this.mapBooking(response, 'driver');
    const ownerItem = this.mapBooking(response, 'owner');

    if (
      scope === 'driver' ||
      this.bookings().some((booking) => booking.id === response.bookingId)
    ) {
      this.bookings.update((items) => {
        const exists = items.some((booking) => booking.id === response.bookingId);
        return exists
          ? items.map((booking) =>
              booking.id === response.bookingId ? driverItem : booking,
            )
          : [driverItem, ...items];
      });
      this.syncSelectedBooking(this.bookings());
    }

    if (
      scope === 'owner' ||
      this.ownerBookings().some((booking) => booking.id === response.bookingId)
    ) {
      this.ownerBookings.update((items) =>
        items.map((booking) =>
          booking.id === response.bookingId ? ownerItem : booking,
        ),
      );
    }
  }

  private markBookingReviewed(bookingId: string): void {
    this.reviewedBookingIds.add(bookingId);
    const updateList = (items: BookingItem[]): BookingItem[] =>
      items.map((item) =>
        item.id === bookingId ? { ...item, reviewed: true } : item,
      );
    this.bookings.update(updateList);
    this.ownerBookings.update(updateList);
  }

  private mapBooking(
    response: BookingResponse,
    scope: BookingScope = 'driver',
  ): BookingItem {
    const garage = this.findGarageMetadata(response.garageId);
    const allowMockVehicle =
      response.bookingId.startsWith('mock-booking-') ||
      this.authService.isMockSession();
    const vehicle =
      scope === 'driver' && response.vehicleId
        ? this.findVehicleMetadata(response.vehicleId, allowMockVehicle)
        : null;
    const vehicleLabel = vehicle ? this.formatVehicleLabel(vehicle) : undefined;
    const status: BookingItem['status'] = this.mapStatus(response.status);
    const paymentStatus: BookingItem['paymentStatus'] =
      response.status === 'PENDING' || response.status === 'IN_PROGRESS'
        ? 'Pendente'
        : response.status === 'CANCELLED'
          ? 'Cancelado'
          : 'Pago';
    const billingLabel = response.bookingType === 'HOURLY' ? 'Hora' : 'Diária';

    return {
      id: response.bookingId,
      garageId: response.garageId,
      garageName: garage?.name ?? `Garagem #${response.garageId.slice(0, 8)}`,
      address: garage?.address ?? 'Endereço indisponível',
      dateTimeRange: this.formatDateTimeRange(
        response.startDateTime,
        response.endDateTime,
      ),
      spotCode:
        vehicleLabel ??
        (response.vehicleId
          ? `Veículo ${response.vehicleId.slice(0, 8)}`
          : `${billingLabel} · Vaga reservada`),
      status,
      paymentStatus,
      totalAmount: response.totalAmount,
      distanceMeters: garage?.distanceMeters ?? '—',
      billingLabel,
      imageUrl: garage?.imageUrl ?? DEFAULT_GARAGE_IMAGE,
      apiStatus: response.status,
      vehicleId: response.vehicleId,
      vehicleLabel,
      driverId: response.driverId,
      garageOwnerId: garage?.ownerId,
      bookingRole: scope,
      reviewed: this.reviewedBookingIds.has(response.bookingId),
      createdAt: response.createdAt,
      startDateTime: response.startDateTime,
      endDateTime: response.endDateTime,
    };
  }

  private applyFilter(
    items: BookingItem[],
    filter: BookingFilter,
  ): BookingItem[] {
    if (filter === 'Em andamento') {
      return items.filter((item) => item.status === 'Em andamento');
    }
    if (filter === 'Concluidas') {
      return items.filter((item) => item.status === 'Concluído');
    }
    if (filter === 'Ativas') {
      return items.filter((item) => item.status === 'Ativo');
    }
    if (filter === 'Canceladas') {
      return items.filter((item) => item.status === 'Cancelada');
    }
    return items;
  }

  private sortBookingResponses(
    responses: BookingResponse[],
  ): BookingResponse[] {
    return [...responses].sort((a, b) => {
      const timeA = Date.parse(a.createdAt ?? a.startDateTime ?? '') || 0;
      const timeB = Date.parse(b.createdAt ?? b.startDateTime ?? '') || 0;
      return timeB - timeA;
    });
  }

  private syncSelectedBooking(items: BookingItem[]): void {
    const selected = items.find((item) => item.id === this.selectedBookingId());
    this.selectedBookingId.set(
      selected?.paymentStatus === 'Pendente'
        ? selected.id
        : items.find((item) => item.paymentStatus === 'Pendente')?.id ?? '',
    );
  }

  private mapStatus(status: BookingApiStatus): BookingItem['status'] {
    switch (status) {
      case 'PENDING':
      case 'IN_PROGRESS':
        return 'Em andamento';
      case 'CONFIRMED':
      case 'ACTIVE':
        return 'Ativo';
      case 'CANCELLED':
        return 'Cancelada';
      case 'COMPLETED':
        return 'Concluído';
    }
  }

  private formatVehicleLabel(vehicle: VehicleResponse): string {
    const brand = vehicle.brand?.trim() ?? '';
    const model = vehicle.model?.trim() ?? '';
    const plate = vehicle.licensePlate?.trim().toUpperCase() ?? '';
    const modelIncludesBrand =
      brand.length > 0 &&
      model.toLocaleLowerCase().includes(brand.toLocaleLowerCase());
    const name = [brand && !modelIncludesBrand ? brand : '', model]
      .filter(Boolean)
      .join(' ');
    if (name && plate) {
      return `${name} · ${plate}`;
    }
    return name || plate || `Veículo ${vehicle.id.slice(0, 8)}`;
  }

  private sanitizeImageUrl(url?: string | null): string | undefined {
    const trimmed = url?.trim();
    if (!trimmed || trimmed === 'string') {
      return undefined;
    }
    return trimmed;
  }

  private formatDateTimeRange(
    startDateTime: string,
    endDateTime: string,
  ): string {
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
    const startDate = dateFormat.format(start);
    const endDate = dateFormat.format(end);
    if (startDate !== endDate) {
      return `${startDate} ${timeFormat.format(start)} – ${endDate} ${timeFormat.format(end)}`;
    }
    return `${startDate} · ${timeFormat.format(start)}–${timeFormat.format(end)}`;
  }

  private toBookingResponse(booking: BookingItem): BookingResponse {
    const startDateTime = booking.startDateTime ?? new Date().toISOString();
    const endDateTime =
      booking.endDateTime ?? new Date(Date.now() + 60 * 60 * 1000).toISOString();
    return {
      bookingId: booking.id,
      driverId: booking.driverId,
      garageId: booking.garageId,
      vehicleId: booking.vehicleId ?? 'mock-vehicle',
      bookingType: booking.billingLabel === 'Hora' ? 'HOURLY' : 'DAILY',
      startDateTime,
      endDateTime,
      totalAmount: booking.totalAmount,
      status: booking.apiStatus ?? 'PENDING',
      createdAt: booking.createdAt,
    };
  }

  private isSeedMockBooking(booking: BookingItem): boolean {
    return booking.apiStatus === undefined;
  }

  private isLocalCreatedMockBooking(booking: BookingItem): boolean {
    return booking.id.startsWith('mock-booking-');
  }

  private isMockBookingItem(booking: BookingItem): boolean {
    return (
      this.isSeedMockBooking(booking) || this.isLocalCreatedMockBooking(booking)
    );
  }

  private buildAuthSessionKey(): string {
    const mode = this.authService.authMode() ?? 'null';
    const userId = this.authService.authenticatedUser()?.userId ?? '';
    return `${mode}:${userId}`;
  }

  private resetCaches(): void {
    this.loadBookingsSub?.unsubscribe();
    this.enrichBookingsSub?.unsubscribe();
    this.loadOwnerBookingsSub?.unsubscribe();
    this.garageCache.clear();
    this.garageMetadataCache.clear();
    this.vehicleCache.clear();
    this.reviewedBookingIds.clear();
    this.hasLoadedApiBookings = false;
    this.hasLoadedOwnerBookings = false;
    this.hasFetchedVehiclesForEnrichment = false;
    this.loading.set(false);
    this.refreshing.set(false);
    this.ownerBookingsLoading.set(false);
    this.activeScope.set('driver');
  }

  private extractApiMessage(error: HttpErrorResponse): string | null {
    if (
      typeof error.error === 'object' &&
      error.error !== null &&
      'message' in error.error &&
      typeof error.error.message === 'string' &&
      error.error.message.trim().length > 0
    ) {
      return error.error.message.trim();
    }
    return null;
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const apiMessage = this.extractApiMessage(error);
      if (apiMessage) {
        return apiMessage;
      }

      switch (error.status) {
        case 400:
          return 'Horário indisponível ou dados da reserva inválidos';
        case 401:
          return 'Sessão expirada. Faça login novamente';
        case 403:
          return 'Você não tem permissão para acessar esta reserva.';
        case 404:
          return 'Reserva não encontrada';
        case 0:
        case 500:
          return 'Erro ao processar reserva. Tente novamente.';
      }
    }
    return 'Erro ao processar reserva. Tente novamente.';
  }

  private getReviewErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const apiMessage = this.extractApiMessage(error);
      if (apiMessage) {
        return apiMessage;
      }

      switch (error.status) {
        case 400:
          return 'Não foi possível avaliar. Verifique se esta reserva já foi concluída ou avaliada.';
        case 401:
          return 'Sessão expirada. Faça login novamente';
        case 403:
          return 'Você não tem permissão para avaliar esta reserva.';
        case 404:
          return 'Reserva não encontrada';
      }
    }
    return 'Não foi possível enviar sua avaliação. Tente novamente.';
  }
}

