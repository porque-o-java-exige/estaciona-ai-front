import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ViewportScroller } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  catchError,
  combineLatest,
  concatMap,
  finalize,
  from,
  map,
  of,
  switchMap,
  toArray,
} from 'rxjs';
import { Button } from '../../components/atoms/button/button';
import {
  BookingConfirmationModal,
  BookingConfirmationSelection,
} from '../../components/organisms/booking-confirmation-modal/booking-confirmation-modal';
import { GarageDetails } from '../../components/organisms/garage-details/garage-details';
import { Footer } from '../../components/organisms/footer/footer';
import { BillingMode, BookingRequest, BookingType } from '../../interfaces';
import { AuthService } from '../../services/auth.service';
import { BookingService } from '../../services/booking.service';
import { ChatService } from '../../services/chat.service';
import { FeedbackService } from '../../services/feedback.service';
import { GarageService } from '../../services/garage.service';
import { VehicleService } from '../../services/vehicle.service';

type BookingCreationResult =
  | { success: true }
  | { success: false; message: string };

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

@Component({
  selector: 'app-garage-details-page',
  standalone: true,
  imports: [RouterLink, Button, BookingConfirmationModal, GarageDetails, Footer],
  templateUrl: './garage-details-page.html',
  styleUrl: './garage-details-page.scss',
})
export class GarageDetailsPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly viewportScroller = inject(ViewportScroller);
  private readonly authService = inject(AuthService);
  private readonly garageService = inject(GarageService);
  private readonly bookingService = inject(BookingService);
  private readonly chatService = inject(ChatService);
  private readonly vehicleService = inject(VehicleService);
  private readonly feedback = inject(FeedbackService);

  garageId = signal<string | null>(null);
  loadingGarageDetails = this.garageService.detailLoading;
  garageDetailsErrorMessage = this.garageService.detailErrorMessage;
  garageDetails = this.garageService.garageDetails;
  garageRating = this.garageService.ratingSummary;
  garageReviews = this.garageService.reviews;
  usingMockGarages = this.garageService.usingMockGarages;
  vehicles = this.vehicleService.vehicles;
  vehiclesLoading = this.vehicleService.loading;
  vehiclesErrorMessage = this.vehicleService.errorMessage;
  usingMockVehicles = this.vehicleService.usingMockVehicles;
  billingMode = this.bookingService.billingMode;
  showBookingConfirmation = signal(false);
  isSubmittingBooking = signal(false);
  bookingConfirmationError = signal<string | null>(null);

  garage = computed(() => this.garageService.getGarageById(this.garageId()));

  spotsRemainingText = computed(() => {
    const spots = this.garage().remainingSpots;
    return `${spots} ${spots === 1 ? 'vaga restante' : 'vagas restantes'}`;
  });

  reviewsSubtext = computed(() => `(${this.garage().reviewsCount})`);

  priceAmount = computed(() =>
    this.bookingService.billingMode() === 'hour'
      ? this.garage().hourlyPrice
      : this.garage().dailyPrice,
  );

  pricePeriod = computed(() =>
    this.bookingService.billingMode() === 'hour' ? 'Hora' : 'Dia',
  );

  ngOnInit(): void {
    this.viewportScroller.scrollToPosition([0, 0]);
    combineLatest([this.route.paramMap, this.route.queryParamMap]).subscribe(
      ([pathParams, queryParams]) => {
        const id =
          queryParams.get('id') ??
          pathParams.get('id') ??
          this.garageService.selectedGarageId();
        if (id) {
          if (this.garageId() === id) {
            return;
          }
          this.garageId.set(id);
          this.garageService.selectGarage(id);
          this.garageService.loadGarageDetails(id);
        }
      },
    );
  }

  onOpenChat = (): void => {
    const garageId = this.garage().id;
    if (this.authService.isMockSession()) {
      void this.router.navigate(['/chat'], {
        queryParams: { garageId },
      });
      return;
    }

    this.bookingService.findBookingForGarage(garageId).subscribe((booking) => {
      if (booking) {
        void this.router.navigate(['/chat'], {
          queryParams: { bookingId: booking.id },
        });
        return;
      }

      this.feedback.showError(
        'Faça uma reserva nesta garagem para iniciar uma conversa com o proprietário.',
      );
    });
  };

  onAddToBooking = (): void => {
    this.bookingConfirmationError.set(null);
    this.vehicleService.loadVehicles();
    this.showBookingConfirmation.set(true);
  };

  onSetBillingMode = (mode: BillingMode): void => {
    this.bookingService.setBillingMode(mode);
  };

  onCloseBookingConfirmation = (): void => {
    if (!this.isSubmittingBooking()) {
      this.showBookingConfirmation.set(false);
      this.bookingConfirmationError.set(null);
    }
  };

  onConfirmBooking = (selection: BookingConfirmationSelection): void => {
    const garage = this.garage();
    const requests = this.createBookingRequests(garage.id, selection);
    if (requests.length === 0) {
      this.bookingConfirmationError.set('Selecione pelo menos um dia para reservar.');
      return;
    }

    this.bookingConfirmationError.set(null);
    this.isSubmittingBooking.set(true);
    const useMockData =
      this.vehicleService.usingMockVehicles() ||
      this.garageService.usingMockGarages();

    from(requests)
      .pipe(
        concatMap(({ request, total }) =>
          this.bookingService.createBooking(request, total, useMockData).pipe(
            switchMap((createdBooking) => {
              if (
                useMockData ||
                this.authService.isMockSession() ||
                createdBooking.bookingId.startsWith('mock-booking-')
              ) {
                return of(createdBooking);
              }

              return this.chatService
                .openRoomForBooking(createdBooking.bookingId, { selectRoom: false })
                .pipe(
                  catchError(() => of(null)),
                  map(() => createdBooking),
                );
            }),
            map((): BookingCreationResult => ({ success: true })),
            catchError(() =>
              of<BookingCreationResult>({
                success: false,
                message:
                  this.bookingService.errorMessage() ??
                  'Não foi possível criar uma das reservas.',
              }),
            ),
          ),
        ),
        toArray(),
        finalize(() => this.isSubmittingBooking.set(false)),
      )
      .subscribe((results) => {
        const successfulCount = results.filter((result) => result.success).length;
        const failedCount = results.length - successfulCount;

        if (successfulCount === 0) {
          this.bookingConfirmationError.set(
            results.find(
              (result): result is { success: false; message: string } =>
                !result.success,
            )?.message ??
              'Não foi possível criar a reserva.',
          );
          return;
        }

        this.showBookingConfirmation.set(false);
        if (failedCount > 0) {
          this.feedback.showError(
            `${successfulCount} de ${results.length} reservas foram criadas. As demais não puderam ser processadas.`,
          );
        } else {
          this.feedback.showSuccess(
            `${successfulCount === 1 ? 'Reserva adicionada' : 'Reservas adicionadas'}. Escolha qual deseja pagar.`,
          );
        }
        void this.router.navigate(['/payment']);
      });
  };

  private createBookingRequests(
    garageId: string,
    selection: BookingConfirmationSelection,
  ): Array<{ request: BookingRequest; total: number }> {
    const bookingType: BookingType = selection.mode === 'hour' ? 'HOURLY' : 'DAILY';
    const vehicleId = selection.vehicleId;

    if (selection.mode === 'hour') {
      const start = new Date();
      const end = new Date(start.getTime() + selection.hours * 60 * 60 * 1000);
      return [
        {
          request: {
            garageId,
            vehicleId,
            bookingType,
            startDateTime: start.toISOString(),
            endDateTime: end.toISOString(),
          },
          total: selection.hours * this.garage().hourlyPrice,
        },
      ];
    }

    return selection.selectedDates.map((dateKey) => {
      const [year, month, day] = dateKey.split('-').map(Number);
      const start = new Date(year, month - 1, day);
      const end = new Date(year, month - 1, day + 1);
      return {
        request: {
          garageId,
          vehicleId,
          bookingType,
          startDateTime: start.toISOString(),
          endDateTime: end.toISOString(),
        },
        total: this.garage().dailyPrice,
      };
    });
  };
}
