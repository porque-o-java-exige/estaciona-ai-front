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
import { ChatService } from '../../services/chat.service';
import { FeedbackService } from '../../services/feedback.service';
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
        ?.textContent?.trim(),
    ).toBe(component.garage().ownerInitials);
  });

  it('links the back button to /home instead of /list', () => {
    const backLink = fixture.nativeElement.querySelector(
      '.garage-details-back-link',
    ) as HTMLAnchorElement | null;

    expect(backLink).toBeTruthy();
    expect(backLink?.getAttribute('href')).toBe('/home');
    expect(backLink?.getAttribute('aria-label')).toBe('Voltar para o início');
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

  it('creates a chat room automatically after a real API booking and navigates to payment', () => {
    const apiUrl =
      'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net';
    const auth = TestBed.inject(AuthService);
    const garages = TestBed.inject(GarageService);
    const chat = TestBed.inject(ChatService);
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    auth.login({ email: 'driver@estaciona.ai', password: 'secret' }).subscribe();
    httpTesting.expectOne(`${apiUrl}/auth/login`).flush({
      token: 'jwt-real',
      userId: 'driver-1',
      name: 'Motorista',
      email: 'driver@estaciona.ai',
    });

    const garage = {
      ...garages.getGarageById('garagem-oscar-freire'),
      id: 'real-garage-1',
    };
    garages.garages.set([garage]);
    garages.usingMockGarages.set(false);
    TestBed.inject(VehicleService).usingMockVehicles.set(false);
    component.garageId.set(garage.id);

    component.onConfirmBooking({
      vehicleId: 'real-veh-1',
      mode: 'hour',
      selectedDates: [],
      hours: 2,
    });

    const bookingReq = httpTesting.expectOne(`${apiUrl}/bookings`);
    expect(bookingReq.request.method).toBe('POST');
    bookingReq.flush({
      bookingId: 'real-booking-1',
      garageId: 'real-garage-1',
      vehicleId: 'real-veh-1',
      bookingType: 'HOURLY',
      startDateTime: '2026-12-04T12:00:00Z',
      endDateTime: '2026-12-04T14:00:00Z',
      totalAmount: 26,
      status: 'PENDING',
    });

    const chatRoomReq = httpTesting.expectOne(`${apiUrl}/chat/booking/real-booking-1`);
    expect(chatRoomReq.request.method).toBe('POST');
    chatRoomReq.flush({
      roomId: 'room-real-1',
      bookingId: 'real-booking-1',
      driverId: 'driver-1',
      ownerId: 'owner-1',
      createdAt: '2026-12-04T12:00:00Z',
    });
    httpTesting.expectOne(`${apiUrl}/users/owner-1`).flush({
      id: 'owner-1',
      name: 'Proprietário',
      email: 'owner@estaciona.ai',
    });
    httpTesting.expectOne(`${apiUrl}/chat/rooms/room-real-1/messages`).flush([]);

    expect(chat.mobileThreadOpen()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/payment']);
  });

  it('opens booking chat when user has a real booking for the garage, or shows feedback otherwise', () => {
    const apiUrl =
      'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net';
    const auth = TestBed.inject(AuthService);
    const garages = TestBed.inject(GarageService);
    const feedback = TestBed.inject(FeedbackService);
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const showError = vi.spyOn(feedback, 'showError');

    auth.login({ email: 'driver@estaciona.ai', password: 'secret' }).subscribe();
    httpTesting.expectOne(`${apiUrl}/auth/login`).flush({
      token: 'jwt-real',
      userId: 'driver-1',
      name: 'Motorista',
      email: 'driver@estaciona.ai',
    });

    const garage = {
      ...garages.getGarageById('garagem-oscar-freire'),
      id: 'real-garage-2',
    };
    garages.garages.set([garage]);
    component.garageId.set(garage.id);

    component.onOpenChat();
    httpTesting.expectOne(`${apiUrl}/bookings`).flush([]);
    expect(showError).toHaveBeenCalledWith(
      'Faça uma reserva nesta garagem para iniciar uma conversa com o proprietário.',
    );
    expect(navigate).not.toHaveBeenCalled();

    const bookings = TestBed.inject(BookingService);
    bookings.bookings.set([
      {
        id: 'booking-match-1',
        garageId: 'real-garage-2',
        garageName: garage.name,
        address: garage.address,
        dateTimeRange: '04/12 · 12:00–14:00',
        spotCode: 'Veículo 1',
        status: 'Ativo',
        paymentStatus: 'Pago',
        totalAmount: 26,
        distanceMeters: '0.6 km',
        billingLabel: 'Hora',
        imageUrl: garage.imageUrl,
        apiStatus: 'CONFIRMED',
      },
    ]);

    component.onOpenChat();
    expect(navigate).toHaveBeenCalledWith(['/chat'], {
      queryParams: { bookingId: 'booking-match-1' },
    });
  });
});

