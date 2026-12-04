import { Component, inject, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Footer } from '../../components/organisms/footer/footer';
import { PaymentResponse } from '../../interfaces/payment.interface';
import { AuthService } from '../../services/auth.service';
import { BookingService } from '../../services/booking.service';
import { PaymentService } from '../../services/payment.service';

@Component({
  selector: 'app-payment-history-page',
  standalone: true,
  imports: [RouterLink, Footer],
  templateUrl: './payment-history-page.html',
  styleUrl: './payment-history-page.scss',
})
export class PaymentHistoryPage implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly bookingService = inject(BookingService);
  private readonly paymentService = inject(PaymentService);
  private readonly router = inject(Router);

  readonly payments = this.bookingService.bookings;
  readonly loading = this.bookingService.loading;
  readonly errorMessage = this.bookingService.errorMessage;

  ngOnInit(): void {
    if (this.authService.authMode() === 'api') {
      this.bookingService.loadBookings();
    }
  }

  formatAmount = (value: number): string => value.toFixed(2).replace('.', ',');

  paymentForBooking = (bookingId: string): PaymentResponse | null =>
    this.paymentService.findPaymentByBookingId(bookingId);

  onPayPendingBooking = (bookingId: string): void => {
    this.bookingService.selectBooking(bookingId);
    void this.router.navigate(['/payment'], {
      queryParams: { bookingId },
    });
  };
}
