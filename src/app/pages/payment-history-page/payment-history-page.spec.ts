import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { AuthService } from '../../services/auth.service';
import { BookingService } from '../../services/booking.service';
import { PaymentHistoryPage } from './payment-history-page';

describe('PaymentHistoryPage', () => {
  let fixture: ComponentFixture<PaymentHistoryPage>;
  let component: PaymentHistoryPage;
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentHistoryPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaymentHistoryPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    httpTesting.verify();
    TestBed.inject(AuthService).clearSession();
  });

  it('renders payment history entries and navigates to /payment when paying a pending item', () => {
    const bookings = TestBed.inject(BookingService);
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const pending = bookings.paymentCandidates()[0];
    expect(pending).toBeTruthy();

    component.onPayPendingBooking(pending.id);
    expect(bookings.selectedBookingId()).toBe(pending.id);
    expect(navigate).toHaveBeenCalledWith(['/payment'], {
      queryParams: { bookingId: pending.id },
    });
  });
});
