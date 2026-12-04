import { Component, computed, inject, OnInit, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BookingCard } from '../../components/molecules/booking-card/booking-card';
import { FilterTabs } from '../../components/molecules/filter-tabs/filter-tabs';
import { BookingFilter, BookingItem, BookingScope } from '../../interfaces';
import { AuthService } from '../../services/auth.service';
import { BookingService } from '../../services/booking.service';
import { FeedbackService } from '../../services/feedback.service';

@Component({
  selector: 'app-booking-page',
  standalone: true,
  imports: [RouterLink, ReactiveFormsModule, FilterTabs, BookingCard],
  templateUrl: './booking-page.html',
  styleUrl: './booking-page.scss',
  host: {
    '(document:keydown.escape)': 'onEscapeKey()',
  },
})
export class BookingPage implements OnInit {
  private readonly bookingService = inject(BookingService);
  private readonly authService = inject(AuthService);
  private readonly feedback = inject(FeedbackService);

  readonly reviewStars = [1, 2, 3, 4, 5] as const;

  readonly reviewForm = new FormGroup({
    rating: new FormControl(5, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1), Validators.max(5)],
    }),
    comment: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(500)],
    }),
  });

  activeScope = this.bookingService.activeScope;
  bookings = this.bookingService.visibleBookings;
  filterOptions = this.bookingService.filterOptions;
  activeFilter = this.bookingService.activeFilter;
  loading = computed(() =>
    this.activeScope() === 'owner'
      ? this.bookingService.ownerBookingsLoading()
      : this.bookingService.loading(),
  );
  refreshing = this.bookingService.refreshing;
  errorMessage = computed(() =>
    this.activeScope() === 'owner'
      ? this.bookingService.ownerBookingsError()
      : this.bookingService.errorMessage(),
  );
  cancellingBookingId = this.bookingService.cancellingBookingId;
  submittingReview = this.bookingService.submittingReview;
  reviewErrorMessage = this.bookingService.reviewErrorMessage;
  isMockSession = this.authService.isMockSession;

  cancelErrorMessage = signal<string | null>(null);
  pendingCancelBooking = signal<BookingItem | null>(null);
  reviewTargetBooking = signal<BookingItem | null>(null);

  emptyStateMessage = computed(() => {
    if (this.activeScope() === 'owner') {
      return this.isMockSession()
        ? 'As reservas recebidas nas suas garagens ficam disponíveis em sessões conectadas à API.'
        : 'Nenhuma reserva encontrada para suas garagens neste filtro.';
    }
    return 'Nenhuma reserva encontrada neste filtro.';
  });

  reviewModalTitle = computed(() =>
    this.reviewTargetBooking()?.bookingRole === 'owner'
      ? 'Avaliar motorista'
      : 'Avaliar garagem',
  );

  ngOnInit(): void {
    this.bookingService.loadBookings();
  }

  onSelectScope = (scope: BookingScope): void => {
    if (this.activeScope() === scope) {
      return;
    }
    this.cancelErrorMessage.set(null);
    this.bookingService.setScope(scope);
    if (scope === 'owner') {
      this.bookingService.loadOwnerBookings();
    }
  };

  onRefresh = (): void => {
    this.cancelErrorMessage.set(null);
    if (this.activeScope() === 'owner') {
      this.bookingService.loadOwnerBookings(true);
      return;
    }
    this.bookingService.loadBookings(true);
  };

  onSelectFilter = (filter: BookingFilter): void => {
    this.bookingService.setFilter(filter);
  };

  onSelectBooking = (booking: BookingItem): void => {
    this.bookingService.selectBooking(booking.id);
  };

  onRequestCancelBooking = (bookingId: string): void => {
    const target = this.bookings().find((item) => item.id === bookingId) ?? null;
    if (!target) {
      return;
    }
    this.cancelErrorMessage.set(null);
    this.pendingCancelBooking.set(target);
  };

  onDismissCancelModal = (): void => {
    if (!this.cancellingBookingId()) {
      this.pendingCancelBooking.set(null);
    }
  };

  onConfirmCancelBooking = (): void => {
    const target = this.pendingCancelBooking();
    if (!target) {
      return;
    }
    this.cancelErrorMessage.set(null);
    this.bookingService.cancelBooking(target.id).subscribe({
      next: () => {
        this.pendingCancelBooking.set(null);
        this.feedback.showSuccess('Reserva cancelada com sucesso.');
      },
      error: () => {
        this.pendingCancelBooking.set(null);
        this.cancelErrorMessage.set(
          this.bookingService.errorMessage() ??
            'Erro ao processar reserva. Tente novamente.',
        );
      },
    });
  };

  onCancelBooking = (bookingId: string): void => {
    this.cancelErrorMessage.set(null);
    this.bookingService.cancelBooking(bookingId).subscribe({
      next: () => {
        this.feedback.showSuccess('Reserva cancelada com sucesso.');
      },
      error: () => {
        this.cancelErrorMessage.set(
          this.bookingService.errorMessage() ??
            'Erro ao processar reserva. Tente novamente.',
        );
      },
    });
  };

  onOpenReviewModal = (booking: BookingItem): void => {
    this.bookingService.clearReviewError();
    this.reviewForm.reset({ rating: 5, comment: '' });
    this.reviewTargetBooking.set(booking);
  };

  onCloseReviewModal = (): void => {
    if (!this.submittingReview()) {
      this.reviewTargetBooking.set(null);
      this.bookingService.clearReviewError();
    }
  };

  onSelectReviewRating = (rating: number): void => {
    this.reviewForm.controls.rating.setValue(rating);
  };

  onSubmitReview = (): void => {
    const target = this.reviewTargetBooking();
    if (!target) {
      return;
    }
    if (this.reviewForm.invalid) {
      this.reviewForm.markAllAsTouched();
      return;
    }

    const { rating, comment } = this.reviewForm.getRawValue();
    this.bookingService.submitReview(target, { rating, comment }).subscribe({
      next: () => {
        this.reviewTargetBooking.set(null);
        this.reviewForm.reset({ rating: 5, comment: '' });
        this.feedback.showSuccess('Avaliação enviada com sucesso!');
      },
      error: () => undefined,
    });
  };

  onEscapeKey = (): void => {
    if (this.reviewTargetBooking()) {
      this.onCloseReviewModal();
    } else if (this.pendingCancelBooking()) {
      this.onDismissCancelModal();
    }
  };
}