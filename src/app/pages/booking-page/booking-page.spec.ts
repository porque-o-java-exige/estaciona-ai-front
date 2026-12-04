import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { BookingPage } from './booking-page';

const API_URL =
  'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net';

describe('BookingPage', () => {
  let component: BookingPage;
  let fixture: ComponentFixture<BookingPage>;
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BookingPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    TestBed.inject(AuthService).clearSession();
  });

  it('lists mock bookings in mock session without calling backend', () => {
    TestBed.inject(AuthService).signInWithMockUser();
    fixture = TestBed.createComponent(BookingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component).toBeTruthy();
    expect(component.bookings().length).toBeGreaterThan(0);
    httpTesting.expectNone(`${API_URL}/bookings`);
  });

  it('loads real API bookings without leaking mock bookings and supports cancel confirmation and review modal', () => {
    const auth = TestBed.inject(AuthService);
    auth.login({ email: 'driver@estaciona.ai', password: 'secret' }).subscribe();
    httpTesting.expectOne(`${API_URL}/auth/login`).flush({
      token: 'jwt-real',
      userId: 'driver-1',
      name: 'Motorista',
      email: 'driver@estaciona.ai',
    });

    fixture = TestBed.createComponent(BookingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();

    // No mock bookings should leak while API request is in flight
    expect(component.bookings()).toEqual([]);

    httpTesting.expectOne(`${API_URL}/bookings`).flush([
      {
        bookingId: 'bk-pending',
        driverId: 'driver-1',
        garageId: 'gar-1',
        vehicleId: 'veh-1',
        bookingType: 'HOURLY',
        startDateTime: '2026-12-04T12:00:00Z',
        endDateTime: '2026-12-04T14:00:00Z',
        totalAmount: 24,
        status: 'PENDING',
        createdAt: '2026-12-04T11:00:00Z',
      },
      {
        bookingId: 'bk-done',
        driverId: 'driver-1',
        garageId: 'gar-1',
        vehicleId: 'veh-1',
        bookingType: 'DAILY',
        startDateTime: '2026-12-01T00:00:00Z',
        endDateTime: '2026-12-02T00:00:00Z',
        totalAmount: 60,
        status: 'COMPLETED',
        createdAt: '2026-12-01T00:00:00Z',
      },
    ]);

    httpTesting.expectOne(`${API_URL}/garages/gar-1`).flush({
      garageId: 'gar-1',
      ownerId: 'owner-1',
      name: 'Garagem Central',
      address: 'Av. Paulista, 1000',
    });
    httpTesting.expectOne(`${API_URL}/vehicles`).flush([
      {
        id: 'veh-1',
        brand: 'TOYOTA',
        model: 'COROLLA',
        licensePlate: 'ABC1D23',
      },
    ]);
    fixture.detectChanges();

    expect(component.bookings()).toHaveLength(2);
    expect(component.bookings()[0].garageName).toBe('Garagem Central');
    expect(component.bookings()[0].vehicleLabel).toBe('TOYOTA COROLLA · ABC1D23');

    // Open cancel confirmation modal and confirm
    component.onRequestCancelBooking('bk-pending');
    expect(component.pendingCancelBooking()?.id).toBe('bk-pending');
    component.onConfirmCancelBooking();

    const cancelReq = httpTesting.expectOne(`${API_URL}/bookings/bk-pending/cancel`);
    expect(cancelReq.request.method).toBe('PATCH');
    cancelReq.flush({
      bookingId: 'bk-pending',
      driverId: 'driver-1',
      garageId: 'gar-1',
      vehicleId: 'veh-1',
      bookingType: 'HOURLY',
      startDateTime: '2026-12-04T12:00:00Z',
      endDateTime: '2026-12-04T14:00:00Z',
      totalAmount: 24,
      status: 'CANCELLED',
    });
    expect(component.pendingCancelBooking()).toBeNull();

    // Open review modal for completed booking and submit
    const completedBooking = component.bookings().find((item) => item.id === 'bk-done')!;
    component.onOpenReviewModal(completedBooking);
    component.onSelectReviewRating(5);
    component.reviewForm.controls.comment.setValue('Excelente vaga');
    component.onSubmitReview();

    const reviewReq = httpTesting.expectOne(`${API_URL}/garages/reviews`);
    expect(reviewReq.request.method).toBe('POST');
    expect(reviewReq.request.body).toEqual({
      bookingId: 'bk-done',
      rating: 5,
      comment: 'Excelente vaga',
    });
    reviewReq.flush({
      id: 'rev-1',
      bookingId: 'bk-done',
      garageId: 'gar-1',
      rating: 5,
      comment: 'Excelente vaga',
    });
    expect(component.reviewTargetBooking()).toBeNull();
    expect(component.bookings().find((item) => item.id === 'bk-done')?.reviewed).toBe(true);
  });

  it('switches to owner bookings tab and loads garage bookings from API', () => {
    const auth = TestBed.inject(AuthService);
    auth.login({ email: 'owner@estaciona.ai', password: 'secret' }).subscribe();
    httpTesting.expectOne(`${API_URL}/auth/login`).flush({
      token: 'jwt-owner',
      userId: 'owner-1',
      name: 'Dono',
      email: 'owner@estaciona.ai',
    });

    fixture = TestBed.createComponent(BookingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    httpTesting.expectOne(`${API_URL}/bookings`).flush([]);

    component.onSelectScope('owner');
    httpTesting.expectOne(`${API_URL}/garages/owner`).flush([
      {
        garageId: 'gar-own-1',
        ownerId: 'owner-1',
        name: 'Garagem do Dono',
        address: 'Rua A, 123',
      },
    ]);
    httpTesting.expectOne(`${API_URL}/bookings/garage/gar-own-1`).flush([
      {
        bookingId: 'bk-owner-1',
        driverId: 'driver-2',
        garageId: 'gar-own-1',
        vehicleId: 'veh-2',
        bookingType: 'HOURLY',
        startDateTime: '2026-12-03T10:00:00Z',
        endDateTime: '2026-12-03T12:00:00Z',
        totalAmount: 20,
        status: 'COMPLETED',
      },
    ]);

    expect(component.bookings()).toHaveLength(1);
    expect(component.bookings()[0].garageName).toBe('Garagem do Dono');
    expect(component.bookings()[0].bookingRole).toBe('owner');
  });
});

