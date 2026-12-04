import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PixPaymentCard } from './pix-payment-card';

describe('PixPaymentCard', () => {
  let component: PixPaymentCard;
  let fixture: ComponentFixture<PixPaymentCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PixPaymentCard],
    }).compileComponents();

    fixture = TestBed.createComponent(PixPaymentCard);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('amount', 12.5);
    fixture.componentRef.setInput(
      'pixCode',
      '06465a4s654d32a13654r68a4s5d.pix.a3s21d68w4as54f23r1bv'
    );
    fixture.detectChanges();
  });

  it('should create and format amount', () => {
    expect(component).toBeTruthy();
    expect(component.formattedAmount()).toBe('12,50');
  });

  it('emits payment confirmation when the user confirms the Pix payment', () => {
    let confirmed = false;
    component.paymentConfirmed.subscribe(() => {
      confirmed = true;
    });

    fixture.nativeElement.querySelector('button.pix-simulate-confirm').click();

    expect(confirmed).toBe(true);
  });

  it('renders QR code image when qrCodeBase64 is provided', () => {
    expect(fixture.nativeElement.querySelector('.pix-qr-image')).toBeNull();

    fixture.componentRef.setInput('qrCodeBase64', 'iVBORw0KGgoAAAANSUhEUgAA');
    fixture.detectChanges();

    const qrImg = fixture.nativeElement.querySelector(
      '.pix-qr-image',
    ) as HTMLImageElement | null;
    expect(qrImg).not.toBeNull();
    expect(qrImg?.getAttribute('src')).toBe(
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA',
    );
  });

  it('shows polling status, refresh button, error alert, and simulate label in real API mode', () => {
    let refreshed = false;
    component.statusRefreshRequested.subscribe(() => (refreshed = true));

    fixture.componentRef.setInput('isRealApiPayment', true);
    fixture.componentRef.setInput('isPolling', true);
    fixture.componentRef.setInput('paymentStatus', 'PENDING');
    fixture.componentRef.setInput('errorMessage', 'Erro temporário');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain(
      'Aguardando confirmação automática do pagamento Pix...',
    );
    expect(fixture.nativeElement.textContent).toContain('Simular aprovação do Pix');
    expect(fixture.nativeElement.textContent).toContain('Erro temporário');

    const refreshBtn = fixture.nativeElement.querySelector(
      '.pix-refresh-btn',
    ) as HTMLButtonElement | null;
    refreshBtn?.click();
    expect(refreshed).toBe(true);
  });
});

