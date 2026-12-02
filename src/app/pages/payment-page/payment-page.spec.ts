import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import { PaymentPage } from './payment-page';
import { BookingService } from '../../services/booking.service';
import { GarageService } from '../../services/garage.service';
import { AuthService } from '../../services/auth.service';
import { VehicleService } from '../../services/vehicle.service';

describe('PaymentPage', () => {
  let component: PaymentPage;
  let fixture: ComponentFixture<PaymentPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentPage],
      providers: [provideHttpClient(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(PaymentPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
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
});

