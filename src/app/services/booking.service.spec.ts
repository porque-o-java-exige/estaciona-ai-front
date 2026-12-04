import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { BookingService } from './booking.service';

const API_URL =
  'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net';

describe('BookingService', () => {
  let service: BookingService;
  let authService: AuthService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    authService = TestBed.inject(AuthService);
    service = TestBed.inject(BookingService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    authService.clearSession();
  });

  it('loads bookings, enriches garage and vehicle metadata, and sorts newest first', () => {
    service.loadBookings();
    const request = httpTesting.expectOne(`${API_URL}/bookings`);
    expect(request.request.method).toBe('GET');
    request.flush([
      {
        bookingId: 'booking-older',
        garageId: 'garage-123',
        vehicleId: 'vehicle-123',
        bookingType: 'HOURLY',
        startDateTime: '2026-12-02T10:00:00Z',
        endDateTime: '2026-12-02T11:00:00Z',
        totalAmount: 12,
        status: 'COMPLETED',
        createdAt: '2026-12-02T09:00:00Z',
      },
      {
        bookingId: 'booking-123',
        garageId: 'garage-123',
        vehicleId: 'vehicle-123',
        bookingType: 'HOURLY',
        startDateTime: '2026-12-03T10:00:00Z',
        endDateTime: '2026-12-03T11:00:00Z',
        totalAmount: 12,
        status: 'PENDING',
        createdAt: '2026-12-03T09:00:00Z',
      },
    ]);

    expect(service.bookings()[0]).toMatchObject({
      id: 'booking-123',
      garageId: 'garage-123',
      status: 'Em andamento',
      paymentStatus: 'Pendente',
      apiStatus: 'PENDING',
      totalAmount: 12,
    });
    expect(service.selectedBookingId()).toBe('booking-123');
    expect(service.loading()).toBe(false);

    // Enriches unique garageId once and fetches user vehicles once
    const garageReq = httpTesting.expectOne(`${API_URL}/garages/garage-123`);
    expect(garageReq.request.method).toBe('GET');
    garageReq.flush({
      garageId: 'garage-123',
      ownerId: 'owner-1',
      name: 'Garagem MASP Consolação',
      address: 'Av. Paulista, 1578',
      coverImageUrl: 'https://cdn.example/cover.jpg',
    });

    const vehiclesReq = httpTesting.expectOne(`${API_URL}/vehicles`);
    expect(vehiclesReq.request.method).toBe('GET');
    vehiclesReq.flush([
      {
        id: 'vehicle-123',
        brand: 'TOYOTA',
        model: 'COROLLA',
        licensePlate: 'ABC1D23',
      },
    ]);

    expect(service.bookings()[0]).toMatchObject({
      garageName: 'Garagem MASP Consolação',
      address: 'Av. Paulista, 1578',
      imageUrl: 'https://cdn.example/cover.jpg',
      vehicleLabel: 'TOYOTA COROLLA · ABC1D23',
      spotCode: 'TOYOTA COROLLA · ABC1D23',
    });
  });

  it('does not leak mock INITIAL_BOOKINGS in real API sessions even if GET /bookings fails', () => {
    authService.login({ email: 'driver@estaciona.ai', password: 'secret' }).subscribe();
    httpTesting.expectOne(`${API_URL}/auth/login`).flush({
      token: 'jwt-real',
      userId: 'driver-1',
      name: 'Motorista',
      email: 'driver@estaciona.ai',
    });

    service.loadBookings(true);
    expect(service.bookings()).toEqual([]);

    httpTesting
      .expectOne(`${API_URL}/bookings`)
      .flush(null, { status: 500, statusText: 'Server Error' });

    expect(service.bookings()).toEqual([]);
    expect(service.usingMockBookings()).toBe(false);
    expect(service.errorMessage()).toBe('Erro ao processar reserva. Tente novamente.');
  });

  it('creates a booking with the OpenAPI request shape and updates signals', () => {
    const payload = {
      garageId: 'garage-123',
      vehicleId: 'vehicle-123',
      bookingType: 'DAILY' as const,
      startDateTime: '2026-12-03T10:00:00Z',
      endDateTime: '2026-12-04T10:00:00Z',
    };
    let responseBookingId: string | undefined;

    service.createBooking(payload, 48, false).subscribe((response) => {
      responseBookingId = response.bookingId;
    });
    const request = httpTesting.expectOne(`${API_URL}/bookings`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(payload);
    request.flush({
      ...payload,
      bookingId: 'booking-created',
      totalAmount: 48,
      status: 'PENDING',
    });

    expect(responseBookingId).toBe('booking-created');
    expect(service.currentBooking()?.bookingId).toBe('booking-created');
    expect(service.bookings()[0].id).toBe('booking-created');
    expect(service.creating()).toBe(false);
  });

  it('loads one booking by id and enriches garage metadata', () => {
    service.loadBookingById('booking-details');
    const request = httpTesting.expectOne(`${API_URL}/bookings/booking-details`);
    expect(request.request.method).toBe('GET');
    request.flush({
      bookingId: 'booking-details',
      garageId: 'garage-123',
      vehicleId: 'vehicle-123',
      bookingType: 'DAILY',
      startDateTime: '2026-12-03T10:00:00Z',
      endDateTime: '2026-12-04T10:00:00Z',
      totalAmount: 48,
      status: 'CONFIRMED',
    });

    httpTesting.expectOne(`${API_URL}/garages/garage-123`).flush({
      garageId: 'garage-123',
      name: 'Garagem Paulista',
      address: 'Av. Paulista, 900',
    });
    httpTesting.expectOne(`${API_URL}/vehicles`).flush([]);

    expect(service.currentBooking()?.bookingId).toBe('booking-details');
    expect(service.bookings()[0].status).toBe('Ativo');
    expect(service.bookings()[0].garageName).toBe('Garagem Paulista');
    expect(service.bookings()[0].totalAmount).toBe(48);
  });

  it('cancels a pending booking and updates its status reactively', () => {
    service.loadBookings();
    httpTesting.expectOne(`${API_URL}/bookings`).flush([
      {
        bookingId: 'booking-to-cancel',
        garageId: 'garage-123',
        vehicleId: 'vehicle-123',
        bookingType: 'HOURLY',
        startDateTime: '2026-12-03T10:00:00Z',
        endDateTime: '2026-12-03T11:00:00Z',
        totalAmount: 12,
        status: 'PENDING',
      },
    ]);
    httpTesting.expectOne(`${API_URL}/garages/garage-123`).flush({
      garageId: 'garage-123',
      name: 'Garagem Paulista',
      address: 'Av. Paulista, 900',
    });
    httpTesting.expectOne(`${API_URL}/vehicles`).flush([]);

    service.cancelBooking('booking-to-cancel').subscribe();
    const request = httpTesting.expectOne(
      `${API_URL}/bookings/booking-to-cancel/cancel`,
    );
    expect(request.request.method).toBe('PATCH');
    request.flush({
      bookingId: 'booking-to-cancel',
      garageId: 'garage-123',
      vehicleId: 'vehicle-123',
      bookingType: 'HOURLY',
      startDateTime: '2026-12-03T10:00:00Z',
      endDateTime: '2026-12-03T11:00:00Z',
      totalAmount: 12,
      status: 'CANCELLED',
    });

    expect(service.bookings()[0].status).toBe('Cancelada');
    expect(service.bookings()[0].apiStatus).toBe('CANCELLED');
  });

  it('submits garage and driver reviews via OpenAPI endpoints and keeps mock bookings local', () => {
    service.loadBookings();
    httpTesting.expectOne(`${API_URL}/bookings`).flush([
      {
        bookingId: 'booking-done',
        driverId: 'driver-1',
        garageId: 'garage-123',
        vehicleId: 'vehicle-123',
        bookingType: 'HOURLY',
        startDateTime: '2026-12-03T10:00:00Z',
        endDateTime: '2026-12-03T11:00:00Z',
        totalAmount: 12,
        status: 'COMPLETED',
      },
    ]);
    httpTesting.expectOne(`${API_URL}/garages/garage-123`).flush({
      garageId: 'garage-123',
      name: 'Garagem Paulista',
      address: 'Av. Paulista, 900',
    });
    httpTesting.expectOne(`${API_URL}/vehicles`).flush([]);

    const driverBooking = service.bookings()[0];
    service
      .submitReview(driverBooking, { rating: 5, comment: 'Ótima vaga!' })
      .subscribe();
    const garageReviewReq = httpTesting.expectOne(`${API_URL}/garages/reviews`);
    expect(garageReviewReq.request.method).toBe('POST');
    expect(garageReviewReq.request.body).toEqual({
      bookingId: 'booking-done',
      rating: 5,
      comment: 'Ótima vaga!',
    });
    garageReviewReq.flush({ id: 'rev-g-1', bookingId: 'booking-done', rating: 5 });
    expect(service.bookings()[0].reviewed).toBe(true);

    service
      .submitReview(
        { ...driverBooking, id: 'booking-owner-done', bookingRole: 'owner' },
        { rating: 4, comment: 'Motorista pontual' },
      )
      .subscribe();
    const driverReviewReq = httpTesting.expectOne(`${API_URL}/drivers/reviews`);
    expect(driverReviewReq.request.method).toBe('POST');
    driverReviewReq.flush({ id: 'rev-d-1', bookingId: 'booking-owner-done', rating: 4 });

    // Mock booking review must NEVER call backend
    service
      .submitReview(
        {
          ...driverBooking,
          id: 'mock-booking-99',
          apiStatus: undefined,
        },
        { rating: 5 },
      )
      .subscribe();
    httpTesting.expectNone(`${API_URL}/garages/reviews`);
    httpTesting.expectNone(`${API_URL}/drivers/reviews`);
  });

  it('loads owner garage bookings via GET /garages/owner and GET /bookings/garage/{id}', () => {
    service.loadOwnerBookings(true);
    httpTesting.expectOne(`${API_URL}/garages/owner`).flush([
      {
        garageId: 'gar-own-1',
        ownerId: 'owner-1',
        name: 'Minha Vaga Centro',
        address: 'Rua Direita, 50',
      },
    ]);
    httpTesting.expectOne(`${API_URL}/bookings/garage/gar-own-1`).flush([
      {
        bookingId: 'bk-own-1',
        driverId: 'driver-9',
        garageId: 'gar-own-1',
        vehicleId: 'veh-9',
        bookingType: 'DAILY',
        startDateTime: '2026-12-03T00:00:00Z',
        endDateTime: '2026-12-04T00:00:00Z',
        totalAmount: 45,
        status: 'CONFIRMED',
      },
    ]);

    expect(service.ownerBookings()).toHaveLength(1);
    expect(service.ownerBookings()[0]).toMatchObject({
      id: 'bk-own-1',
      garageName: 'Minha Vaga Centro',
      bookingRole: 'owner',
      status: 'Ativo',
    });
  });

  it('maps HTTP 400, 401, 404 and 500 errors to friendly messages', () => {
    service
      .createBooking(
        {
          garageId: 'garage-123',
          vehicleId: 'vehicle-123',
          bookingType: 'HOURLY',
          startDateTime: '2026-12-03T10:00:00Z',
          endDateTime: '2026-12-03T11:00:00Z',
        },
        12,
        false,
      )
      .subscribe({ error: () => undefined });
    httpTesting
      .expectOne(`${API_URL}/bookings`)
      .flush(null, { status: 400, statusText: 'Bad Request' });

    expect(service.errorMessage()).toBe(
      'Horário indisponível ou dados da reserva inválidos',
    );

    service.loadBookingById('missing-booking');
    httpTesting
      .expectOne(`${API_URL}/bookings/missing-booking`)
      .flush(null, { status: 404, statusText: 'Not Found' });
    expect(service.errorMessage()).toBe('Reserva não encontrada');

    service.loadBookings();
    httpTesting
      .expectOne(`${API_URL}/bookings`)
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(service.errorMessage()).toBe('Sessão expirada. Faça login novamente');

    service
      .createBooking(
        {
          garageId: 'garage-123',
          vehicleId: 'vehicle-123',
          bookingType: 'HOURLY',
          startDateTime: '2026-12-03T10:00:00Z',
          endDateTime: '2026-12-03T11:00:00Z',
        },
        12,
        false,
      )
      .subscribe({ error: () => undefined });
    httpTesting
      .expectOne(`${API_URL}/bookings`)
      .flush(null, { status: 500, statusText: 'Server Error' });
    expect(service.errorMessage()).toBe(
      'Erro ao processar reserva. Tente novamente.',
    );
  });

  it('creates and cancels a local demo booking without backend requests when mock data is in use', () => {
    let responseBookingId: string | undefined;
    service
      .createBooking(
        {
          garageId: 'garage-mock',
          vehicleId: 'veh-01',
          bookingType: 'HOURLY',
          startDateTime: '2026-12-03T10:00:00Z',
          endDateTime: '2026-12-03T11:00:00Z',
        },
        8,
        true,
      )
      .subscribe((response) => {
        responseBookingId = response.bookingId;
      });

    expect(responseBookingId).toMatch(/^mock-booking-/);
    expect(service.currentBooking()?.totalAmount).toBe(8);
    httpTesting.expectNone(`${API_URL}/bookings`);

    service.cancelBooking(responseBookingId!).subscribe();
    httpTesting.expectNone(`${API_URL}/bookings/${responseBookingId}/cancel`);
    expect(service.bookings()[0].status).toBe('Cancelada');
  });
});
