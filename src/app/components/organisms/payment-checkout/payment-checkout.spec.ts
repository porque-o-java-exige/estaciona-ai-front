import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, Validators } from '@angular/forms';
import { PaymentCheckout } from './payment-checkout';

describe('PaymentCheckout', () => {
  let fixture: ComponentFixture<PaymentCheckout>;
  let component: PaymentCheckout;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PaymentCheckout],
    }).compileComponents();

    fixture = TestBed.createComponent(PaymentCheckout);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('billingMode', 'hour');
    fixture.componentRef.setInput('selectedDays', []);
    fixture.componentRef.setInput('selectedHours', 2);
    fixture.componentRef.setInput('calendarDays', []);
    fixture.componentRef.setInput('weekDays', []);
    fixture.componentRef.setInput('paymentMethod', 'card');
    fixture.componentRef.setInput('walletBalance', 23.5);
    fixture.componentRef.setInput('baseSubtotal', 16);
    fixture.componentRef.setInput('serviceFee', 2);
    fixture.componentRef.setInput('discountAmount', 0);
    fixture.componentRef.setInput('finalTotal', 18);
    fixture.componentRef.setInput('payButtonVariant', 'card');
    fixture.componentRef.setInput('payButtonText', 'Pagar R$18,00');
    fixture.detectChanges();
  });

  it('should change the pay button icon with the selected payment method', () => {
    const buttonIcon = (): string | null =>
      fixture.nativeElement.querySelector('.button-card img')?.getAttribute('src') ?? null;

    expect(buttonIcon()).toBe('assets/icons/svg/card-icon.svg');

    fixture.componentRef.setInput('paymentMethod', 'pix');
    fixture.detectChanges();
    expect(buttonIcon()).toBe('assets/icons/png/pix-icon.png');

    fixture.componentRef.setInput('paymentMethod', 'wallet');
    fixture.detectChanges();
    expect(buttonIcon()).toBe('assets/icons/png/wallet-icon.png');
  });

  it('should show and emit the hour increment action', () => {
    let incrementCount = 0;
    component.hoursIncrement.subscribe(() => incrementCount++);

    const incrementButton = fixture.nativeElement.querySelector(
      '.payment-step-btn.is-plus',
    ) as HTMLButtonElement | null;
    expect(incrementButton).not.toBeNull();
    incrementButton?.click();
    expect(incrementCount).toBe(1);
  });

  it('renders CPF input with mask and simulate button in real API payment mode', () => {
    const cpfControl = new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    });
    let simulated = false;
    component.simulatePaymentSubmitted.subscribe(() => (simulated = true));

    fixture.componentRef.setInput('isRealApiPayment', true);
    fixture.componentRef.setInput('paymentMethod', 'pix');
    fixture.componentRef.setInput('payButtonVariant', 'payment');
    fixture.componentRef.setInput('cpfControl', cpfControl);
    fixture.detectChanges();

    const cpfInput = fixture.nativeElement.querySelector(
      '#payer-cpf',
    ) as HTMLInputElement | null;
    expect(cpfInput).not.toBeNull();

    if (cpfInput) {
      cpfInput.value = '19102830005';
      cpfInput.dispatchEvent(new Event('input'));
    }
    expect(cpfControl.value).toBe('191.028.300-05');

    const simulateBtn = fixture.nativeElement.querySelector(
      '.payment-simulate-btn',
    ) as HTMLButtonElement | null;
    expect(simulateBtn).not.toBeNull();
    simulateBtn?.click();
    expect(simulated).toBe(true);
  });
});
