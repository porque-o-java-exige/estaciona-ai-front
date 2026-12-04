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
import { switchMap } from 'rxjs';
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
import { PaymentResponse } from '../../interfaces/payment.interface';
import { AuthService } from '../../services/auth.service';
import { BookingService } from '../../services/booking.service';
import { FeedbackService } from '../../services/feedback.service';
import { GarageService } from '../../services/garage.service';
import { PaymentService, sanitizeCpf } from '../../services/payment.service';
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

const cpfDigitsValidator: ValidatorFn = (control): ValidationErrors | null => {
  const digits = sanitizeCpf(String(control.value ?? ''));
  return digits.length === 11 ? null : { invalidCpf: true };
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
  private readonly authService = inject(AuthService);
  private readonly bookingService = inject(BookingService);
  private readonly feedback = inject(FeedbackService);
  private readonly garageService = inject(GarageService);
  private readonly paymentService = inject(PaymentService);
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

  readonly paymentForm = new FormGroup({
    payerCpf: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, cpfDigitsValidator],
    }),
  });

  candidates = this.bookingService.paymentCandidates;
  selectedBooking = this.bookingService.selectedBooking;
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
  bookingsLoading = this.bookingService.loading;
  usingMockVehicles = this.vehicleService.usingMockVehicles;

  currentPayment = this.paymentService.currentPayment;
  isCreatingPayment = this.paymentService.creating;
  isSimulatingPayment = this.paymentService.simulating;
  isCheckingPaymentStatus = this.paymentService.checkingStatus;
  isPollingPayment = this.paymentService.polling;
  paymentErrorMessage = this.paymentService.errorMessage;

  showPixStage = signal<boolean>(false);
  isBookingCreation = signal(false);
  bookingGarageId = signal<string | null>(null);
  createdBookingTotal = signal<number | null>(null);
  formErrorMessage = signal<string | null>(null);
  estimatedTotal = signal(0);

  isRealApiPayment = computed(
    () => !this.paymentService.isMockBooking(this.selectedBooking()),
  );

  activePixPayment = computed(() => {
    const payment = this.currentPayment();
    const bookingId = this.selectedBookingId();
    if (!payment || !bookingId) {
      return null;
    }
    return payment.bookingId === bookingId ? payment : null;
  });

  effectivePixCode = computed(() => {
    const payment = this.activePixPayment();
    if (payment?.qrCode) {
      return payment.qrCode;
    }
    return this.isRealApiPayment() ? '' : this.pixCode();
  });

  effectiveQrCodeBase64 = computed(
    () => this.activePixPayment()?.qrCodeBase64 ?? null,
  );

  canShowPixStage = computed(() => {
    if (!this.showPixStage() || !this.selectedBookingId()) {
      return false;
    }
    if (!this.isRealApiPayment()) {
      return true;
    }
    return this.activePixPayment() !== null;
  });

  selectedGarage = computed(() => {
    const garageId = this.bookingGarageId();
    return garageId ? this.garageService.findGarageById(garageId) : null;
  });

  paymentAmount = computed(
    () =>
      this.activePixPayment()?.totalAmount ??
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

  private readonly syncRealPaymentMethodEffect = effect(() => {
    if (this.isRealApiPayment() && this.paymentMethod() !== 'pix') {
      this.bookingService.setPaymentMethod('pix');
    }
  });

  payButtonVariant = computed(() =>
    this.paymentMethod() === 'pix' ? 'payment' : 'card',
  );

  payButtonText = computed(
    () => `Pagar R$${this.formatCurrency(this.paymentAmount())}`,
  );

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      this.paymentService.stopPolling();
    });

    if (this.authService.authMode() === 'api') {
      this.bookingService.loadBookings();
    }

    if (this.router.url.includes('/payment/pix')) {
      this.bookingService.setPaymentMethod('pix');
      if (!this.isRealApiPayment() || this.activePixPayment() !== null) {
        this.showPixStage.set(true);
      }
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

        const paymentId = params.get('paymentId');
        if (
          paymentId &&
          !this.authService.isMockSession() &&
          !paymentId.startsWith('mock-')
        ) {
          this.loadExistingPayment(paymentId);
        }

        if (params.get('pix') === 'true') {
          this.bookingService.setPaymentMethod('pix');
          if (!this.isRealApiPayment() || this.activePixPayment() !== null) {
            this.showPixStage.set(true);
          }
        }
      });
  }

  formatCurrency = (value: number): string =>
    value.toFixed(2).replace('.', ',');

  onSelectCandidate = (id: string): void => {
    this.paymentService.clearError();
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
    if (this.isRealApiPayment() && method !== 'pix') {
      return;
    }
    this.bookingService.setPaymentMethod(method);
  };

  onReserveSpot = (): void => {
    this.recordPayment();
  };

  onSubmitPayment = (): void => {
    const selectedBooking = this.bookingService.selectedBooking();
    if (!selectedBooking) {
      this.feedback.showError('Selecione uma reserva pendente para pagar.');
      return;
    }

    if (!this.isRealApiPayment()) {
      if (this.paymentMethod() === 'pix') {
        this.showPixStage.set(true);
        return;
      }

      if (!this.recordPayment()) {
        return;
      }
      void this.router.navigate(['/booking']);
      return;
    }

    const request = this.buildRealPaymentRequest(selectedBooking.id);
    if (!request) {
      return;
    }

    this.paymentService
      .createPayment(request)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (payment) => {
          if (this.paymentService.isApprovedStatus(payment.status)) {
            this.handleRealPaymentApproved(payment);
            return;
          }
          this.showPixStage.set(true);
          this.startPaymentPolling(payment.id);
        },
        error: () => {
          this.feedback.showError(
            this.paymentService.errorMessage() ??
              'Não foi possível gerar o pagamento Pix.',
          );
        },
      });
  };

  onSimulateDirectPayment = (): void => {
    const selectedBooking = this.bookingService.selectedBooking();
    if (!selectedBooking) {
      this.feedback.showError('Selecione uma reserva pendente para pagar.');
      return;
    }

    if (!this.isRealApiPayment()) {
      if (this.recordPayment()) {
        void this.router.navigate(['/booking']);
      }
      return;
    }

    const request = this.buildRealPaymentRequest(selectedBooking.id);
    if (!request) {
      return;
    }

    this.paymentService
      .createPayment(request)
      .pipe(
        switchMap((payment) =>
          this.paymentService.isApprovedStatus(payment.status)
            ? [payment]
            : this.paymentService.simulateApproval(payment.id),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (payment) => {
          this.handleRealPaymentApproved(payment);
        },
        error: () => {
          this.feedback.showError(
            this.paymentService.errorMessage() ??
              'Não foi possível simular a aprovação do pagamento.',
          );
        },
      });
  };

  onConfirmPixPayment = (): void => {
    if (!this.isRealApiPayment()) {
      if (this.recordPayment()) {
        void this.router.navigate(['/booking']);
      }
      return;
    }

    const payment = this.activePixPayment();
    if (!payment) {
      this.feedback.showError('Nenhum pagamento Pix ativo para confirmar.');
      return;
    }

    this.paymentService
      .simulateApproval(payment.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (approvedPayment) => {
          this.handleRealPaymentApproved(approvedPayment);
        },
        error: () => {
          this.feedback.showError(
            this.paymentService.errorMessage() ??
              'Não foi possível simular a aprovação deste Pix.',
          );
        },
      });
  };

  onRefreshPixStatus = (): void => {
    if (!this.isRealApiPayment()) {
      return;
    }

    const payment = this.activePixPayment();
    if (!payment) {
      return;
    }

    this.paymentService
      .getPaymentById(payment.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          if (this.paymentService.isApprovedStatus(updated.status)) {
            this.handleRealPaymentApproved(updated);
          } else if (
            updated.status === 'REJECTED' ||
            updated.status === 'CANCELLED'
          ) {
            this.paymentService.stopPolling();
            this.feedback.showError(
              'Pagamento não aprovado ou cancelado. Tente novamente.',
            );
          }
        },
        error: () => {
          this.feedback.showError(
            this.paymentService.errorMessage() ??
              'Não foi possível consultar o status do pagamento.',
          );
        },
      });
  };

  onCancelPix = (): void => {
    this.paymentService.clearCurrentPayment();
    this.showPixStage.set(false);
    if (this.router.url.includes('/payment/pix')) {
      void this.router.navigate(['/payment']);
    }
  };

  private buildRealPaymentRequest(bookingId: string) {
    if (this.paymentForm.invalid) {
      this.paymentForm.markAllAsTouched();
      this.feedback.showError('Informe um CPF válido com 11 dígitos.');
      return null;
    }

    const payerEmail =
      this.authService.authenticatedUser()?.email ||
      this.authService.currentUser().email;

    return {
      bookingId,
      paymentMethod: 'PIX' as const,
      payerEmail,
      payerCpf: sanitizeCpf(this.paymentForm.controls.payerCpf.value),
    };
  }

  private loadExistingPayment(paymentId: string): void {
    this.paymentService
      .getPaymentById(paymentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (payment) => {
          if (this.paymentService.isApprovedStatus(payment.status)) {
            this.handleRealPaymentApproved(payment);
            return;
          }
          this.bookingService.setPaymentMethod('pix');
          this.showPixStage.set(true);
          if (!this.paymentService.isTerminalStatus(payment.status)) {
            this.startPaymentPolling(payment.id);
          }
        },
        error: () => {
          this.feedback.showError(
            this.paymentService.errorMessage() ??
              'Não foi possível carregar o pagamento Pix.',
          );
        },
      });
  }

  private startPaymentPolling(paymentId: string): void {
    this.paymentService
      .pollPaymentStatus(paymentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (payment) => {
          if (this.paymentService.isApprovedStatus(payment.status)) {
            this.handleRealPaymentApproved(payment);
          } else if (
            payment.status === 'REJECTED' ||
            payment.status === 'CANCELLED'
          ) {
            this.feedback.showError(
              'Pagamento não aprovado ou cancelado. Tente novamente.',
            );
          }
        },
        error: () => {
          this.feedback.showError(
            this.paymentService.errorMessage() ??
              'Erro ao verificar o status do pagamento Pix.',
          );
        },
      });
  }

  private handleRealPaymentApproved(payment: PaymentResponse): void {
    this.paymentService.stopPolling();
    if (
      payment.bookingId &&
      this.bookingService.selectedBookingId() !== payment.bookingId
    ) {
      this.bookingService.selectBooking(payment.bookingId);
    }
    this.bookingService.markSelectedBookingPaid();
    this.bookingService.loadBookings();
    this.showPixStage.set(false);
    this.paymentService.clearCurrentPayment();
    this.feedback.showSuccess(
      'Pagamento confirmado! Sua reserva foi aprovada.',
    );
    void this.router.navigate(['/booking']);
  }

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
