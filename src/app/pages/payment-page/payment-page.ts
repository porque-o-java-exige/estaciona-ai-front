import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PaymentGarageCard } from '../../components/molecules/payment-garage-card/payment-garage-card';
import { PaymentCheckout } from '../../components/organisms/payment-checkout/payment-checkout';
import { PixPaymentCard } from '../../components/organisms/pix-payment-card/pix-payment-card';
import {
  BillingMode,
  BookingRequest,
  BookingType,
  PaymentMethodType,
  VehicleResponse,
} from '../../interfaces';
import { BookingService } from '../../services/booking.service';
import { FeedbackService } from '../../services/feedback.service';
import { GarageService } from '../../services/garage.service';
import { VehicleService } from '../../services/vehicle.service';

const bookingDateRangeValidator: ValidatorFn = (control): ValidationErrors | null => {
  const start = control.get('startDateTime')?.value as string | undefined;
  const end = control.get('endDateTime')?.value as string | undefined;
  if (!start || !end) {
    return null;
  }

  const startTime = Date.parse(start);
  const endTime = Date.parse(end);
  return Number.isFinite(startTime) && Number.isFinite(endTime) && endTime > startTime
    ? null
    : { invalidDateRange: true };
};

@Component({
  selector: 'app-payment-page',
  standalone: true,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    PaymentGarageCard,
    PaymentCheckout,
    PixPaymentCard,
  ],
  templateUrl: './payment-page.html',
  styleUrl: './payment-page.scss',
})
export class PaymentPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly bookingService = inject(BookingService);
  private readonly feedback = inject(FeedbackService);
  private readonly garageService = inject(GarageService);
  private readonly vehicleService = inject(VehicleService);
  private readonly destroyRef = inject(DestroyRef);

  readonly bookingForm = new FormGroup({
    vehicleId: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    bookingType: new FormControl<BookingType>('HOURLY', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    startDateTime: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    endDateTime: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  }, { validators: bookingDateRangeValidator });

  candidates = this.bookingService.paymentCandidates;
  selectedBookingId = this.bookingService.selectedBookingId;
  selectedBookingTotal = this.bookingService.selectedBookingTotal;
  billingMode = this.bookingService.billingMode;
  selectedDays = this.bookingService.selectedDays;
  selectedHours = this.bookingService.selectedHours;
  paymentMethod = this.bookingService.paymentMethod;
  walletBalance = this.bookingService.walletBalance;
  pixCode = this.bookingService.pixCode;

  baseSubtotal = this.bookingService.baseSubtotal;
  serviceFee = this.bookingService.serviceFee;
  discountAmount = this.bookingService.discountAmount;
  finalTotal = this.bookingService.finalTotal;
  vehicles = this.vehicleService.vehicles;
  vehiclesLoading = this.vehicleService.loading;
  vehiclesErrorMessage = this.vehicleService.errorMessage;
  isSubmittingBooking = this.bookingService.creating;
  bookingErrorMessage = this.bookingService.errorMessage;
  usingMockVehicles = this.vehicleService.usingMockVehicles;

  showPixStage = signal<boolean>(false);
  isBookingCreation = signal(false);
  bookingGarageId = signal<string | null>(null);
  createdBookingTotal = signal<number | null>(null);
  formErrorMessage = signal<string | null>(null);
  estimatedTotal = signal(0);

  selectedGarage = computed(() => {
    const garageId = this.bookingGarageId();
    return garageId ? this.garageService.findGarageById(garageId) : null;
  });
  paymentAmount = computed(
    () =>
      this.createdBookingTotal() ??
      this.selectedBookingTotal() ??
      this.finalTotal(),
  );

  readonly weekDays = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
  readonly calendarDays = Array.from({ length: 31 }, (_, idx) => idx + 1);
  private readonly defaultVehicleEffect = effect(() => {
    const vehicle = this.vehicleService.vehicles()[0];
    if (vehicle && !this.bookingForm.controls.vehicleId.value) {
      this.bookingForm.controls.vehicleId.setValue(vehicle.id, {
        emitEvent: false,
      });
      this.updateEstimatedTotal();
    }
  });

  payButtonVariant = computed(() =>
    this.paymentMethod() === 'pix' ? 'payment' : 'card'
  );

  payButtonText = computed(
    () => `Pagar R$${this.formatCurrency(this.paymentAmount())}`
  );

  ngOnInit(): void {
    if (this.router.url.includes('/payment/pix')) {
      this.bookingService.setPaymentMethod('pix');
      this.showPixStage.set(true);
    }

    this.bookingForm.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.updateEstimatedTotal());

    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const garageId = params.get('garageId');
        this.bookingGarageId.set(garageId);
        this.isBookingCreation.set(garageId !== null);
        if (garageId) {
          this.formErrorMessage.set(null);
          this.bookingService.clearErrorMessage();
          this.vehicleService.loadVehicles();
          this.updateEstimatedTotal();
        }

        const bookingId = params.get('bookingId');
        const totalAmountValue = params.get('totalAmount');
        if (bookingId) {
          this.bookingService.loadBookingById(bookingId);
          const totalAmount = Number(totalAmountValue);
          if (
            totalAmountValue !== null &&
            Number.isFinite(totalAmount) &&
            totalAmount >= 0
          ) {
            this.createdBookingTotal.set(totalAmount);
          }
        }

        if (params.get('pix') === 'true') {
          this.bookingService.setPaymentMethod('pix');
          this.showPixStage.set(true);
        }
      });
  }

  formatCurrency = (value: number): string =>
    value.toFixed(2).replace('.', ',');

  onSelectCandidate = (id: string): void => {
    this.bookingService.selectBooking(id);
  };

  onSetBillingMode = (mode: BillingMode): void => {
    this.bookingService.setBillingMode(mode);
  };

  onToggleDay = (day: number): void => {
    this.bookingService.toggleCalendarDay(day);
  };

  onDecrementHours = (): void => {
    this.bookingService.decrementHours();
  };

  onIncrementHours = (): void => {
    this.bookingService.incrementHours();
  };

  onSelectPaymentMethod = (method: PaymentMethodType): void => {
    this.bookingService.setPaymentMethod(method);
  };

  onReserveSpot = (): void => {
    this.recordPayment();
  };

  onSubmitPayment = (): void => {
    if (this.paymentMethod() === 'pix') {
      if (!this.bookingService.selectedBooking()) {
        this.feedback.showError('Selecione uma reserva pendente para pagar.');
        return;
      }
      this.showPixStage.set(true);
      return;
    }

    if (!this.recordPayment()) {
      return;
    }
    this.router.navigate(['/booking']);
  };

  onConfirmPixPayment = (): void => {
    if (this.recordPayment()) {
      this.router.navigate(['/booking']);
    }
  };

  onCancelPix = (): void => {
    this.showPixStage.set(false);
    if (this.router.url.includes('/payment/pix')) {
      this.router.navigate(['/payment']);
    }
  };

  private recordPayment = (): boolean => {
    const result = this.bookingService.markSelectedBookingPaid();
    if (result === 'paid') {
      this.feedback.showSuccess('Pagamento confirmado com sucesso.');
      return true;
    }
    if (result === 'insufficient-wallet-balance') {
      this.feedback.showError('Saldo insuficiente na carteira para este pagamento.');
      return false;
    }

    this.feedback.showError('Selecione uma reserva pendente para pagar.');
    return false;
  };

  vehicleLabel = (vehicle: VehicleResponse): string => {
    const vehicleName = [vehicle.year, vehicle.brand, vehicle.model]
      .filter((part) => part !== undefined && part !== '')
      .join(' ');
    return vehicle.licensePlate
      ? `${vehicleName} · ${vehicle.licensePlate}`
      : vehicleName || vehicle.id;
  };

  onCreateBooking = (): void => {
    if (this.bookingForm.invalid) {
      this.bookingForm.markAllAsTouched();
      return;
    }

    const garage = this.selectedGarage();
    const garageId = this.bookingGarageId();
    if (!garage || !garageId) {
      this.formErrorMessage.set('Garagem não encontrada');
      return;
    }

    const formValue = this.bookingForm.getRawValue();
    const estimatedTotal = this.bookingService.estimateBookingTotal(
      garage,
      formValue.bookingType,
      formValue.startDateTime,
      formValue.endDateTime,
    );
    if (estimatedTotal <= 0) {
      this.formErrorMessage.set('Informe um período de reserva válido.');
      return;
    }

    const request: BookingRequest = {
      garageId,
      vehicleId: formValue.vehicleId,
      bookingType: formValue.bookingType,
      startDateTime: new Date(formValue.startDateTime).toISOString(),
      endDateTime: new Date(formValue.endDateTime).toISOString(),
    };

    this.formErrorMessage.set(null);
    this.bookingService
      .createBooking(
        request,
        estimatedTotal,
        this.vehicleService.usingMockVehicles() ||
          this.garageService.usingMockGarages(),
      )
      .subscribe({
        next: (booking) => {
          this.createdBookingTotal.set(booking.totalAmount);
          void this.router.navigate(['/payment/pix'], {
            queryParams: {
              bookingId: booking.bookingId,
              totalAmount: booking.totalAmount,
              pix: true,
            },
          });
        },
        error: () => {
          this.formErrorMessage.set(
            this.bookingService.errorMessage() ??
              'Erro ao processar reserva. Tente novamente.',
          );
        },
      });
  };

  private updateEstimatedTotal(): void {
    const garage = this.selectedGarage();
    if (!garage) {
      this.estimatedTotal.set(0);
      return;
    }

    const formValue = this.bookingForm.getRawValue();
    this.estimatedTotal.set(
      this.bookingService.estimateBookingTotal(
        garage,
        formValue.bookingType,
        formValue.startDateTime,
        formValue.endDateTime,
      ),
    );
  }
}