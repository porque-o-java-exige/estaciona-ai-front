import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { PaymentPage } from './payment-page';
import { BookingService } from '../../services/booking.service';
import { GarageService } from '../../services/garage.service';
import { AuthService } from '../../services/auth.service';
import { PaymentService } from '../../services/payment.service';
import { VehicleService } from '../../services/vehicle.service';

describe('PaymentPage', () => {
  let component: PaymentPage;
  let fixture: ComponentFixture<PaymentPage>;
  let httpTesting: HttpTestingController;
  const baseUrl =
    'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net';

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaymentPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    TestBed.inject(PaymentService).clearCurrentPayment();
    vi.useRealTimers();
    httpTesting.verify();
    TestBed.inject(AuthService).clearSession();
  });

  it('should create and calculate payment total', () => {
    expect(component).toBeTruthy();
    expect(component.finalTotal()).toBe(26);
  });

  it('uses the created reservation amount when selecting a booking to pay', () => {
    const auth = TestBed.inject(AuthService);
    const bookings = TestBed.inject(BookingService);
    const garages = TestBed.inject(GarageService);
    const garage = garages.getGarageById('garagem-oscar-freire');
    garages.garages.set([garage]);
    auth.signInWithMockUser();

    bookings
      .createBooking(
        {
          garageId: garage.id,
          vehicleId: 'veh-01',
          bookingType: 'DAILY',
          startDateTime: '2026-12-03T03:00:00.000Z',
          endDateTime: '2026-12-04T03:00:00.000Z',
        },
        garage.dailyPrice,
        true,
      )
      .subscribe();

    expect(component.selectedBookingTotal()).toBe(garage.dailyPrice);
    expect(component.finalTotal()).toBe(garage.dailyPrice);
    expect(component.payButtonText()).toBe(`Pagar R$${component.formatCurrency(garage.dailyPrice)}`);
  });

  it('adds catalog reservations as in progress and records payment separately', () => {
    const bookings = TestBed.inject(BookingService);
    const garages = TestBed.inject(GarageService);
    const garage = garages.getGarageById('garagem-oscar-freire');

    const reservation = bookings.addBookingFromGarage(garage);

    expect(reservation.status).toBe('Em andamento');
    expect(bookings.bookings().find((item) => item.id === reservation.id)?.status).toBe(
      'Em andamento',
    );
    expect(reservation.paymentStatus).toBe('Pendente');

    expect(bookings.markSelectedBookingPaid()).toBe('paid');
    expect(bookings.bookings().find((item) => item.id === reservation.id)).toMatchObject({
      status: 'Ativo',
      paymentStatus: 'Pago',
    });
  });

  it('only offers pending bookings and removes the booking after payment', () => {
    const bookings = TestBed.inject(BookingService);
    const selectedId = bookings.selectedBookingId();

    expect(selectedId).toBeTruthy();
    expect(bookings.paymentCandidates().every((item) => item.paymentStatus === 'Pendente')).toBe(
      true,
    );
    expect(bookings.markSelectedBookingPaid()).toBe('paid');
    expect(bookings.paymentCandidates().some((item) => item.id === selectedId)).toBe(false);
  });

  it('rejects wallet payments with insufficient balance and deducts successful payments', () => {
    const bookings = TestBed.inject(BookingService);
    const initialBalance = bookings.walletBalance();

    bookings.setPaymentMethod('wallet');
    expect(bookings.markSelectedBookingPaid()).toBe('insufficient-wallet-balance');

    bookings.setBillingMode('hour');
    expect(bookings.markSelectedBookingPaid()).toBe('paid');
    expect(bookings.walletBalance()).toBe(initialBalance - bookings.finalTotal());
  });

  it('validates the date range and estimates the selected garage rate', () => {
    const garages = TestBed.inject(GarageService);
    const garage = garages.getGarageById('garagem-oscar-freire');
    garages.garages.set([garage]);
    component.bookingGarageId.set(garage.id);

    component.bookingForm.setValue({
      vehicleId: 'veh-01',
      bookingType: 'HOURLY',
      startDateTime: '2026-12-03T10:00',
      endDateTime: '2026-12-03T09:00',
    });

    expect(component.bookingForm.hasError('invalidDateRange')).toBe(true);
    expect(component.estimatedTotal()).toBe(0);

    component.bookingForm.controls.endDateTime.setValue('2026-12-03T11:00');
    expect(component.bookingForm.valid).toBe(true);
    expect(component.estimatedTotal()).toBe(garage.hourlyPrice);
  });

  it('creates a demo booking and navigates to Pix with booking id and total', () => {
    const auth = TestBed.inject(AuthService);
    const garages = TestBed.inject(GarageService);
    const vehicles = TestBed.inject(VehicleService);
    const bookings = TestBed.inject(BookingService);
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const garage = garages.getGarageById('garagem-oscar-freire');
    garages.garages.set([garage]);
    auth.signInWithMockUser();
    vehicles.loadVehicles();
    component.bookingGarageId.set(garage.id);
    component.bookingForm.setValue({
      vehicleId: 'veh-01',
      bookingType: 'HOURLY',
      startDateTime: '2026-12-03T10:00',
      endDateTime: '2026-12-03T11:00',
    });

    component.onCreateBooking();

    const createdBooking = bookings.currentBooking();
    expect(createdBooking?.bookingId).toMatch(/^mock-booking-/);
    expect(createdBooking?.garageId).toBe(garage.id);
    expect(createdBooking?.totalAmount).toBe(garage.hourlyPrice);
    expect(navigate).toHaveBeenCalledWith(
      ['/payment/pix'],
      {
        queryParams: {
          bookingId: createdBooking?.bookingId,
          totalAmount: garage.hourlyPrice,
          pix: true,
        },
      },
    );
  });

  it('creates a real API Pix payment, opens Pix stage, and confirms via simulate-approval', () => {
    const bookings = TestBed.inject(BookingService);
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    bookings.bookings.set([
      {
        id: '9b07e730-23e1-47b4-a20e-f667b0961309',
        garageId: 'a1111111-1111-4111-a111-111111111111',
        garageName: 'Garagem Real Paulista',
        address: 'Av. Paulista, 1000',
        dateTimeRange: '04/12 · 10:00–12:00',
        spotCode: 'Veículo 1234',
        status: 'Em andamento',
        paymentStatus: 'Pendente',
        totalAmount: 48,
        distanceMeters: '120m',
        billingLabel: 'Hora',
        imageUrl: 'assets/images/png/garage-interior.png',
        apiStatus: 'PENDING',
      },
    ]);
    bookings.selectBooking('9b07e730-23e1-47b4-a20e-f667b0961309');
    fixture.detectChanges();

    expect(component.isRealApiPayment()).toBe(true);
    expect(component.paymentMethod()).toBe('pix');

    component.onSubmitPayment();
    httpTesting.expectNone(`${baseUrl}/payments`);

    component.paymentForm.controls.payerCpf.setValue('191.028.300-05');
    component.onSubmitPayment();

    const createReq = httpTesting.expectOne(`${baseUrl}/payments`);
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toMatchObject({
      bookingId: '9b07e730-23e1-47b4-a20e-f667b0961309',
      paymentMethod: 'PIX',
      payerCpf: '19102830005',
    });

    createReq.flush({
      id: '1c07e730-23e1-47b4-a20e-f667b0961999',
      bookingId: '9b07e730-23e1-47b4-a20e-f667b0961309',
      paymentMethod: 'PIX',
      status: 'PENDING',
      totalAmount: 48,
      platformFee: 4.8,
      ownerNetAmount: 43.2,
      qrCode: '00020126580014BR.GOV.BCB.PIX.REAL',
      qrCodeBase64: 'iVBORw0KGgoAAAANSUhEUgAA',
    });

    expect(component.canShowPixStage()).toBe(true);
    expect(component.effectivePixCode()).toBe('00020126580014BR.GOV.BCB.PIX.REAL');
    expect(component.effectiveQrCodeBase64()).toBe('iVBORw0KGgoAAAANSUhEUgAA');

    component.onConfirmPixPayment();
    const simulateReq = httpTesting.expectOne(
      `${baseUrl}/payments/1c07e730-23e1-47b4-a20e-f667b0961999/simulate-approval`,
    );
    expect(simulateReq.request.method).toBe('POST');
    simulateReq.flush({
      id: '1c07e730-23e1-47b4-a20e-f667b0961999',
      bookingId: '9b07e730-23e1-47b4-a20e-f667b0961309',
      paymentMethod: 'PIX',
      status: 'APPROVED',
      totalAmount: 48,
      platformFee: 4.8,
      ownerNetAmount: 43.2,
      qrCode: '00020126580014BR.GOV.BCB.PIX.REAL',
      qrCodeBase64: null,
    });

    const reloadReq = httpTesting.expectOne(`${baseUrl}/bookings`);
    expect(reloadReq.request.method).toBe('GET');
    reloadReq.flush([]);

    expect(navigate).toHaveBeenCalledWith(['/booking']);
  });
});

