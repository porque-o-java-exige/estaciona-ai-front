import { ViewportScroller } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { GarageDetailsPage } from './garage-details-page';
import { AuthService } from '../../services/auth.service';
import { BookingService } from '../../services/booking.service';
import { GarageService } from '../../services/garage.service';
import { VehicleService } from '../../services/vehicle.service';

describe('GarageDetailsPage', () => {
  let component: GarageDetailsPage;
  let fixture: ComponentFixture<GarageDetailsPage>;
  let scrollToPosition: ReturnType<typeof vi.fn>;
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    scrollToPosition = vi.fn();
    await TestBed.configureTestingModule({
      imports: [GarageDetailsPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ViewportScroller,
          useValue: {
            getScrollPosition: () => [0, 0],
            scrollToPosition,
            scrollToAnchor: vi.fn(),
            setHistoryScrollRestoration: vi.fn(),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GarageDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    TestBed.inject(AuthService).clearSession();
  });

  it('should create and display garage details', () => {
    expect(component).toBeTruthy();
    expect(component.garage().name).toBeTruthy();
    expect(component.garage().characteristics.length).toBe(9);
    expect(
      fixture.nativeElement
        .querySelector('.garage-details-owner-avatar')
        ?.getAttribute('src')
    ).toBe(component.garage().ownerAvatarUrl);
  });

  it('should scroll to the top when opening garage details', () => {
    expect(scrollToPosition).toHaveBeenCalledWith([0, 0]);
  });

  it('opens the confirmation modal and loads available vehicles', () => {
    const auth = TestBed.inject(AuthService);
    const vehicles = TestBed.inject(VehicleService);
    auth.signInWithMockUser();

    component.onAddToBooking();

    expect(component.showBookingConfirmation()).toBe(true);
    expect(vehicles.vehicles().length).toBeGreaterThan(0);
  });

  it('creates an hourly booking for the selected duration', () => {
    const auth = TestBed.inject(AuthService);
    const bookings = TestBed.inject(BookingService);
    const garages = TestBed.inject(GarageService);
    const vehicles = TestBed.inject(VehicleService);
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const garage = garages.getGarageById('garagem-oscar-freire');

    auth.signInWithMockUser();
    vehicles.loadVehicles();
    garages.garages.set([garage]);
    component.garageId.set(garage.id);
    component.onConfirmBooking({
      vehicleId: 'veh-01',
      mode: 'hour',
      selectedDates: [],
      hours: 3,
    });

    const createdBooking = bookings
      .bookings()
      .find(
        (booking) =>
          booking.garageId === garage.id &&
          booking.id.startsWith('mock-booking-'),
      );

    expect(createdBooking?.billingLabel).toBe('Hora');
    expect(createdBooking?.totalAmount).toBe(garage.hourlyPrice * 3);
    expect(
      Date.parse(createdBooking?.endDateTime ?? '') -
        Date.parse(createdBooking?.startDateTime ?? ''),
    ).toBe(3 * 60 * 60 * 1000);
    expect(navigate).toHaveBeenCalledWith(['/payment']);
  });

  it('creates one daily booking per selected date and navigates to payment selection', () => {
    const auth = TestBed.inject(AuthService);
    const bookings = TestBed.inject(BookingService);
    const garages = TestBed.inject(GarageService);
    const vehicles = TestBed.inject(VehicleService);
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const garage = garages.getGarageById('garagem-oscar-freire');

    auth.signInWithMockUser();
    vehicles.loadVehicles();
    garages.garages.set([garage]);
    component.garageId.set(garage.id);
    component.onConfirmBooking({
      vehicleId: 'veh-01',
      mode: 'day',
      selectedDates: ['2026-12-03', '2026-12-05'],
      hours: 2,
    });

    const createdBookings = bookings
      .bookings()
      .filter(
        (booking) =>
          booking.garageId === garage.id &&
          booking.id.startsWith('mock-booking-'),
      );

    expect(createdBookings).toHaveLength(2);
    expect(new Set(createdBookings.map((booking) => booking.id)).size).toBe(2);
    expect(
      createdBookings
        .map((booking) => booking.startDateTime?.slice(0, 10))
        .sort(),
    ).toEqual(['2026-12-03', '2026-12-05']);
    expect(
      createdBookings.every(
        (booking) =>
          Date.parse(booking.endDateTime ?? '') -
            Date.parse(booking.startDateTime ?? '') ===
          24 * 60 * 60 * 1000,
      ),
    ).toBe(true);
    expect(createdBookings.map((booking) => booking.totalAmount)).toEqual([
      garage.dailyPrice,
      garage.dailyPrice,
    ]);
    expect(navigate).toHaveBeenCalledWith(['/payment']);
  });
});

