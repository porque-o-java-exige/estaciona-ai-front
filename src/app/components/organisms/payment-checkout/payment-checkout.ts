import { Component, computed, input, output } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Button, buttonVariant } from '../../atoms/button/button';
import { Icon } from '../../atoms/icon/icon';
import { BillingMode, PaymentMethodType } from '../../../interfaces';
import { formatCpfMask } from '../../../services/payment.service';

@Component({
  selector: 'app-payment-checkout',
  standalone: true,
  imports: [Button, Icon, ReactiveFormsModule],
  templateUrl: './payment-checkout.html',
  styleUrl: './payment-checkout.scss',
})
export class PaymentCheckout {
  billingMode = input.required<BillingMode>();
  selectedDays = input.required<readonly number[]>();
  selectedHours = input.required<number>();
  calendarDays = input.required<readonly number[]>();
  weekDays = input.required<readonly string[]>();
  paymentMethod = input.required<PaymentMethodType>();
  walletBalance = input.required<number>();
  baseSubtotal = input.required<number>();
  serviceFee = input.required<number>();
  discountAmount = input.required<number>();
  finalTotal = input.required<number>();
  bookingTotal = input<number | null>(null);
  payButtonVariant = input.required<buttonVariant>();
  payButtonText = input.required<string>();
  isRealApiPayment = input<boolean>(false);
  isSubmitting = input<boolean>(false);
  isSimulating = input<boolean>(false);
  errorMessage = input<string | null>(null);
  cpfControl = input<FormControl<string> | null>(null);

  private readonly fallbackCpfControl = new FormControl('', { nonNullable: true });

  activeCpfControl = computed(() => this.cpfControl() ?? this.fallbackCpfControl);
  isBusy = computed(() => this.isSubmitting() || this.isSimulating());
  walletInsufficient = computed(
    () =>
      !this.isRealApiPayment() &&
      this.paymentMethod() === 'wallet' &&
      this.walletBalance() < this.finalTotal(),
  );
  isSubmitDisabled = computed(
    () => this.walletInsufficient() || this.isBusy(),
  );
  submitButtonLabel = computed(() =>
    this.isSubmitting() ? 'Gerando Pix...' : this.payButtonText(),
  );
  payButtonIcon = computed(() => {
    switch (this.paymentMethod()) {
      case 'pix':
        return 'assets/icons/png/pix-icon.png';
      case 'card':
        return 'assets/icons/svg/card-icon.svg';
      case 'wallet':
        return 'assets/icons/png/wallet-icon.png';
    }
  });

  billingModeChange = output<BillingMode>();
  calendarDayToggled = output<number>();
  reserveSpot = output<void>();
  hoursDecrement = output<void>();
  hoursIncrement = output<void>();
  paymentMethodChange = output<PaymentMethodType>();
  paymentSubmitted = output<void>();
  simulatePaymentSubmitted = output<void>();

  isDaySelected = (day: number): boolean => this.selectedDays().includes(day);

  formatCurrency = (value: number): string => value.toFixed(2).replace('.', ',');

  onCpfInput = (event: Event): void => {
    const inputEl = event.target as HTMLInputElement | null;
    if (!inputEl) {
      return;
    }
    const masked = formatCpfMask(inputEl.value);
    if (inputEl.value !== masked) {
      inputEl.value = masked;
    }
    this.activeCpfControl().setValue(masked);
  };

  onSubmitClick = (): void => {
    if (this.isSubmitDisabled()) {
      return;
    }
    this.paymentSubmitted.emit();
  };
}
