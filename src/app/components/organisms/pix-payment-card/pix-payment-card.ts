import {
  Component,
  computed,
  ElementRef,
  input,
  OnDestroy,
  OnInit,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { PaymentApiStatus } from '../../../interfaces/payment.interface';
import { Button } from '../../atoms/button/button';

const PIX_EXPIRATION_SECONDS = 600;

@Component({
  selector: 'app-pix-payment-card',
  standalone: true,
  imports: [Button],
  templateUrl: './pix-payment-card.html',
  styleUrl: './pix-payment-card.scss',
})
export class PixPaymentCard implements OnInit, OnDestroy {
  amount = input.required<number>();
  pixCode = input.required<string>();
  qrCodeBase64 = input<string | null>(null);
  paymentStatus = input<PaymentApiStatus | null>(null);
  isRealApiPayment = input<boolean>(false);
  isPolling = input<boolean>(false);
  isSimulating = input<boolean>(false);
  isCheckingStatus = input<boolean>(false);
  errorMessage = input<string | null>(null);

  cancelConfirmed = output<void>();
  paymentConfirmed = output<void>();
  statusRefreshRequested = output<void>();

  cancelDialogRef = viewChild<ElementRef<HTMLDialogElement>>('cancelDialog');
  toastPopoverRef = viewChild<ElementRef<HTMLElement>>('toastPopover');

  codeCopied = signal<boolean>(false);
  secondsLeft = signal<number>(PIX_EXPIRATION_SECONDS);
  private toastTimerId: ReturnType<typeof setTimeout> | null = null;
  private countdownTimerId: ReturnType<typeof setInterval> | null = null;

  formattedAmount = computed(() =>
    this.amount().toFixed(2).replace('.', ','),
  );

  qrCodeImageSrc = computed(() => {
    const raw = this.qrCodeBase64()?.trim();
    if (!raw) {
      return null;
    }
    return raw.startsWith('data:image/')
      ? raw
      : `data:image/png;base64,${raw}`;
  });

  formattedTimer = computed(() => {
    const total = Math.max(0, this.secondsLeft());
    const minutes = String(Math.floor(total / 60)).padStart(2, '0');
    const seconds = String(total % 60).padStart(2, '0');
    return `${minutes}:${seconds}`;
  });

  progressPercent = computed(() =>
    Math.max(0, Math.round((this.secondsLeft() / PIX_EXPIRATION_SECONDS) * 100)),
  );

  isExpired = computed(() => this.secondsLeft() <= 0);

  confirmButtonLabel = computed(() => {
    if (!this.isRealApiPayment()) {
      return 'Confirmar pagamento';
    }
    return this.isSimulating()
      ? 'Confirmando pagamento...'
      : 'Simular aprovação do Pix';
  });

  statusMessage = computed(() => {
    if (!this.isRealApiPayment()) {
      return null;
    }

    const status = this.paymentStatus();
    if (status === 'APPROVED' || status === 'PAID') {
      return 'Pagamento aprovado! Confirmando reserva...';
    }
    if (status === 'REJECTED' || status === 'CANCELLED') {
      return 'Pagamento não aprovado ou cancelado.';
    }
    if (this.isCheckingStatus()) {
      return 'Verificando status do pagamento...';
    }
    if (this.isPolling()) {
      return 'Aguardando confirmação automática do pagamento Pix...';
    }
    return 'Aguardando pagamento Pix.';
  });

  isTerminalFailure = computed(() => {
    const status = this.paymentStatus();
    return status === 'REJECTED' || status === 'CANCELLED';
  });

  ngOnInit(): void {
    if (typeof window === 'undefined') {
      return;
    }
    this.countdownTimerId = setInterval(() => {
      this.secondsLeft.update((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
  }

  onCopyPixCode = async (): Promise<void> => {
    const code = this.pixCode();
    if (!code) {
      return;
    }

    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      }
    } catch {
      // Clipboard API fallback handled via visual state
    }

    this.codeCopied.set(true);
    const popoverEl = this.toastPopoverRef()?.nativeElement as
      | (HTMLElement & { showPopover?: () => void; hidePopover?: () => void })
      | undefined;

    if (popoverEl && typeof popoverEl.showPopover === 'function') {
      try {
        popoverEl.showPopover();
      } catch {
        // Already open
      }
    }

    if (this.toastTimerId) {
      clearTimeout(this.toastTimerId);
    }

    this.toastTimerId = setTimeout(() => {
      this.hideToast();
    }, 3000);
  };

  hideToast = (): void => {
    this.codeCopied.set(false);
    const popoverEl = this.toastPopoverRef()?.nativeElement as
      | (HTMLElement & { hidePopover?: () => void })
      | undefined;

    if (popoverEl && typeof popoverEl.hidePopover === 'function') {
      try {
        popoverEl.hidePopover();
      } catch {
        // Already hidden
      }
    }
  };

  onOpenCancelModal = (): void => {
    const dialog = this.cancelDialogRef()?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  };

  onDialogClose = (): void => {
    const dialog = this.cancelDialogRef()?.nativeElement;
    if (!dialog) {
      return;
    }
    const action = dialog.returnValue;
    dialog.returnValue = '';

    if (action === 'confirm-cancel') {
      this.cancelConfirmed.emit();
    }
  };

  ngOnDestroy(): void {
    if (this.toastTimerId) {
      clearTimeout(this.toastTimerId);
    }
    if (this.countdownTimerId) {
      clearInterval(this.countdownTimerId);
    }
  }
}
