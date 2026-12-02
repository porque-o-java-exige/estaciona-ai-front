import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BookingService } from './booking.service';

describe('BookingService', () => {
  let service: BookingService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(BookingService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('loads bookings and maps API status and identifiers into the history model', () => {
    service.loadBookings();
    const request = httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/bookings');
    expect(request.request.method).toBe('GET');
    request.flush([
      {
        bookingId: 'booking-123',
        garageId: 'garage-123',
        vehicleId: 'vehicle-123',
        bookingType: 'HOURLY',
        startDateTime: '2026-12-03T10:00:00Z',
        endDateTime: '2026-12-03T11:00:00Z',
        totalAmount: 12,
        status: 'PENDING',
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
    const request = httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/bookings');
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

  it('loads one booking by id for the payment/details flow', () => {
    service.loadBookingById('booking-details');
    const request = httpTesting.expectOne(
      'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/bookings/booking-details',
    );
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

    expect(service.currentBooking()?.bookingId).toBe('booking-details');
    expect(service.bookings()[0].status).toBe('Ativo');
    expect(service.bookings()[0].totalAmount).toBe(48);
  });

  it('cancels a pending booking and updates its status reactively', () => {
    service.loadBookings();
    httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/bookings').flush([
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

    service.cancelBooking('booking-to-cancel').subscribe();
    const request = httpTesting.expectOne(
      'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/bookings/booking-to-cancel/cancel',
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

  it('maps HTTP 400, 401, 404 and 500 errors to friendly messages', () => {
    service.createBooking(
      {
        garageId: 'garage-123',
        vehicleId: 'vehicle-123',
        bookingType: 'HOURLY',
        startDateTime: '2026-12-03T10:00:00Z',
        endDateTime: '2026-12-03T11:00:00Z',
      },
      12,
      false,
    ).subscribe({ error: () => undefined });
    httpTesting
      .expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/bookings')
      .flush(null, { status: 400, statusText: 'Bad Request' });

    expect(service.errorMessage()).toBe(
      'Horário indisponível ou dados da reserva inválidos',
    );

    service.loadBookingById('missing-booking');
    httpTesting
      .expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/bookings/missing-booking')
      .flush(null, { status: 404, statusText: 'Not Found' });
    expect(service.errorMessage()).toBe('Reserva não encontrada');

    service.loadBookings();
    httpTesting
      .expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/bookings')
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(service.errorMessage()).toBe('Sessão expirada. Faça login novamente');

    service.createBooking(
      {
        garageId: 'garage-123',
        vehicleId: 'vehicle-123',
        bookingType: 'HOURLY',
        startDateTime: '2026-12-03T10:00:00Z',
        endDateTime: '2026-12-03T11:00:00Z',
      },
      12,
      false,
    ).subscribe({ error: () => undefined });
    httpTesting
      .expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/bookings')
      .flush(null, { status: 500, statusText: 'Server Error' });
    expect(service.errorMessage()).toBe(
      'Erro ao processar reserva. Tente novamente.',
    );
  });

  it('creates a local demo booking when mock data is in use', () => {
    let responseBookingId: string | undefined;
    service.createBooking(
      {
        garageId: 'garage-mock',
        vehicleId: 'veh-01',
        bookingType: 'HOURLY',
        startDateTime: '2026-12-03T10:00:00Z',
        endDateTime: '2026-12-03T11:00:00Z',
      },
      8,
      true,
    ).subscribe((response) => {
      responseBookingId = response.bookingId;
    });

    expect(responseBookingId).toMatch(/^mock-booking-/);
    expect(service.currentBooking()?.totalAmount).toBe(8);
    httpTesting.expectNone('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/bookings');
  });
});
