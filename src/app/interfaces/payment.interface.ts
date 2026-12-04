export type PaymentApiMethod = 'PIX' | 'CREDIT_CARD' | 'DEBIT_CARD';

export type PaymentApiStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'PAID';

export interface PaymentRequest {
  bookingId: string;
  paymentMethod: PaymentApiMethod;
  payerEmail: string;
  payerCpf: string;
  cardToken?: string;
}

export interface PaymentResponse {
  id: string;
  bookingId: string;
  paymentMethod: PaymentApiMethod;
  status: PaymentApiStatus;
  totalAmount: number;
  platformFee: number;
  ownerNetAmount: number;
  mpPaymentId?: string | null;
  qrCode?: string | null;
  qrCodeBase64?: string | null;
  createdAt?: string;
  updatedAt?: string;
}
