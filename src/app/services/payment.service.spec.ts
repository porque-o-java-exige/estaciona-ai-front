import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { PaymentResponse } from '../interfaces/payment.interface';
import { API_BASE_URL } from './api-base-url';
import { AuthService } from './auth.service';
import {
  formatCpfMask,
  PaymentService,
  sanitizeCpf,
} from './payment.service';

describe('PaymentService', () => {
  let service: PaymentService;
  let authService: AuthService;
  let httpTesting: HttpTestingController;

  const baseUrl =
    'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net';

  const pendingPayment: PaymentResponse = {
    id: '1c07e730-23e1-47b4-a20e-f667b0961999',
    bookingId: '9b07e730-23e1-47b4-a20e-f667b0961309',
    paymentMethod: 'PIX',
    status: 'PENDING',
    totalAmount: 48,
    platformFee: 4.8,
    ownerNetAmount: 43.2,
    mpPaymentId: '1234567890',
    qrCode: '00020126580014BR.GOV.BCB.PIX.TEST',
    qrCodeBase64: 'iVBORw0KGgoAAAANSUhEUgAA',
    createdAt: '2026-12-04T10:00:00Z',
    updatedAt: '2026-12-04T10:00:00Z',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PaymentService);
    authService = TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    service.stopPolling();
    vi.useRealTimers();
    httpTesting.verify();
    authService.clearSession();
  });

  it('creates a Pix payment via POST /payments with sanitized CPF and updates signals', () => {
    let created: PaymentResponse | undefined;

    service
      .createPayment({
        bookingId: pendingPayment.bookingId,
        paymentMethod: 'PIX',
        payerEmail: ' motorista@email.com ',
        payerCpf: '191.028.300-05',
      })
      .subscribe((res) => (created = res));

    const req = httpTesting.expectOne(`${baseUrl}/payments`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      bookingId: pendingPayment.bookingId,
      paymentMethod: 'PIX',
      payerEmail: 'motorista@email.com',
      payerCpf: '19102830005',
    });

    req.flush(pendingPayment, { status: 201, statusText: 'Created' });

    expect(created).toEqual(pendingPayment);
    expect(service.currentPayment()).toEqual(pendingPayment);
    expect(service.paymentHistory()).toHaveLength(1);
    expect(service.creating()).toBe(false);
    expect(service.errorMessage()).toBeNull();
  });

  it('fetches payment status via GET /payments/{id}', () => {
    const approved: PaymentResponse = { ...pendingPayment, status: 'APPROVED' };
    let fetched: PaymentResponse | undefined;

    service.getPaymentById(pendingPayment.id).subscribe((res) => (fetched = res));

    const req = httpTesting.expectOne(`${baseUrl}/payments/${pendingPayment.id}`);
    expect(req.request.method).toBe('GET');
    req.flush(approved);

    expect(fetched?.status).toBe('APPROVED');
    expect(service.currentPayment()?.status).toBe('APPROVED');
    expect(service.isCurrentPaymentApproved()).toBe(true);
    expect(service.checkingStatus()).toBe(false);
  });

  it('simulates approval via POST /payments/{id}/simulate-approval', () => {
    const approved: PaymentResponse = { ...pendingPayment, status: 'APPROVED' };
    let result: PaymentResponse | undefined;

    service.simulateApproval(pendingPayment.id).subscribe((res) => (result = res));

    const req = httpTesting.expectOne(
      `${baseUrl}/payments/${pendingPayment.id}/simulate-approval`,
    );
    expect(req.request.method).toBe('POST');
    req.flush(approved);

    expect(result?.status).toBe('APPROVED');
    expect(service.currentPayment()?.status).toBe('APPROVED');
    expect(service.simulating()).toBe(false);
  });

  it('polls GET /payments/{id} until APPROVED and then stops cleanly', () => {
    vi.useFakeTimers();
    const statuses: string[] = [];
    let completed = false;

    service.pollPaymentStatus(pendingPayment.id, 1000).subscribe({
      next: (payment) => statuses.push(payment.status),
      complete: () => (completed = true),
    });

    expect(service.polling()).toBe(true);

    vi.advanceTimersByTime(1000);
    const firstReq = httpTesting.expectOne(
      `${baseUrl}/payments/${pendingPayment.id}`,
    );
    firstReq.flush(pendingPayment);
    expect(statuses).toEqual(['PENDING']);
    expect(completed).toBe(false);

    vi.advanceTimersByTime(1000);
    const secondReq = httpTesting.expectOne(
      `${baseUrl}/payments/${pendingPayment.id}`,
    );
    secondReq.flush({ ...pendingPayment, status: 'APPROVED' });

    expect(statuses).toEqual(['PENDING', 'APPROVED']);
    expect(completed).toBe(true);
    expect(service.polling()).toBe(false);

    vi.advanceTimersByTime(3000);
    httpTesting.expectNone(`${baseUrl}/payments/${pendingPayment.id}`);
  });

  it('stops polling immediately when stopPolling() is called', () => {
    vi.useFakeTimers();
    let completed = false;

    service.pollPaymentStatus(pendingPayment.id, 1000).subscribe({
      complete: () => (completed = true),
    });

    expect(service.polling()).toBe(true);
    service.stopPolling();

    expect(completed).toBe(true);
    expect(service.polling()).toBe(false);

    vi.advanceTimersByTime(5000);
    httpTesting.expectNone(`${baseUrl}/payments/${pendingPayment.id}`);
  });

  it('never sends mock bookings or mock session payments to the backend', () => {
    let mockBookingError = false;
    service
      .createPayment({
        bookingId: 'mock-booking-123',
        paymentMethod: 'PIX',
        payerEmail: 'demo@email.com',
        payerCpf: '19102830005',
      })
      .subscribe({ error: () => (mockBookingError = true) });

    expect(mockBookingError).toBe(true);
    httpTesting.expectNone(`${baseUrl}/payments`);

    authService.signInWithMockUser();
    expect(
      service.isMockBooking({
        id: '9b07e730-23e1-47b4-a20e-f667b0961309',
        apiStatus: 'PENDING',
      }),
    ).toBe(true);

    let mockSessionError = false;
    service
      .createPayment({
        bookingId: '9b07e730-23e1-47b4-a20e-f667b0961309',
        paymentMethod: 'PIX',
        payerEmail: 'demo@email.com',
        payerCpf: '19102830005',
      })
      .subscribe({ error: () => (mockSessionError = true) });

    expect(mockSessionError).toBe(true);
    httpTesting.expectNone(`${baseUrl}/payments`);
  });

  it('identifies mock bookings accurately by session, prefix, and apiStatus', () => {
    expect(service.isMockBooking(null)).toBe(true);
    expect(service.isMockBooking({ id: 'res-frei-caneca-1' })).toBe(true);
    expect(
      service.isMockBooking({ id: 'mock-booking-1', apiStatus: 'PENDING' }),
    ).toBe(true);
    expect(
      service.isMockBooking({
        id: '9b07e730-23e1-47b4-a20e-f667b0961309',
        apiStatus: 'PENDING',
      }),
    ).toBe(false);
  });

  it('maps HTTP 400, 401, 403, 404 and 500 errors to pt-BR messages', () => {
    const requestPayload = {
      bookingId: pendingPayment.bookingId,
      paymentMethod: 'PIX' as const,
      payerEmail: 'motorista@email.com',
      payerCpf: '19102830005',
    };

    service.createPayment(requestPayload).subscribe({ error: () => undefined });
    httpTesting
      .expectOne(`${baseUrl}/payments`)
      .flush({ message: 'CPF inválido no Mercado Pago' }, { status: 400, statusText: 'Bad Request' });
    expect(service.errorMessage()).toBe('CPF inválido no Mercado Pago');

    service.getPaymentById(pendingPayment.id).subscribe({ error: () => undefined });
    httpTesting
      .expectOne(`${baseUrl}/payments/${pendingPayment.id}`)
      .flush(null, { status: 404, statusText: 'Not Found' });
    expect(service.errorMessage()).toBe('Pagamento ou reserva não encontrados.');

    service
      .simulateApproval(pendingPayment.id)
      .subscribe({ error: () => undefined });
    httpTesting
      .expectOne(`${baseUrl}/payments/${pendingPayment.id}/simulate-approval`)
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(service.errorMessage()).toBe('Sessão expirada. Faça login novamente.');

    service
      .simulateApproval(pendingPayment.id)
      .subscribe({ error: () => undefined });
    httpTesting
      .expectOne(`${baseUrl}/payments/${pendingPayment.id}/simulate-approval`)
      .flush(null, { status: 403, statusText: 'Forbidden' });
    expect(service.errorMessage()).toBe(
      'Você não tem permissão para realizar este pagamento.',
    );

    service.createPayment(requestPayload).subscribe({ error: () => undefined });
    httpTesting
      .expectOne(`${baseUrl}/payments`)
      .flush(null, { status: 500, statusText: 'Server Error' });
    expect(service.errorMessage()).toBe(
      'Erro ao processar pagamento. Tente novamente.',
    );
  });

  it('uses relative /api base URL when configured for dev proxy', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api' },
      ],
    });

    const devService = TestBed.inject(PaymentService);
    const devHttp = TestBed.inject(HttpTestingController);

    devService
      .createPayment({
        bookingId: pendingPayment.bookingId,
        paymentMethod: 'PIX',
        payerEmail: 'motorista@email.com',
        payerCpf: '19102830005',
      })
      .subscribe();

    const req = devHttp.expectOne('/api/payments');
    expect(req.request.method).toBe('POST');
    req.flush(pendingPayment, { status: 201, statusText: 'Created' });
    devHttp.verify();
  });

  it('formats and sanitizes CPF strings properly', () => {
    expect(sanitizeCpf('191.028.300-05')).toBe('19102830005');
    expect(formatCpfMask('19102830005')).toBe('191.028.300-05');
    expect(formatCpfMask('123456')).toBe('123.456');
  });
});
