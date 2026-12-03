export type BookingStatus = 'Ativo' | 'Em andamento' | 'Concluído' | 'Cancelada';
export type PaymentStatus = 'Pago' | 'Pendente' | 'Cancelado';

export type BookingFilter =
  | 'Todas'
  | 'Em andamento'
  | 'Concluidas'
  | 'Ativas'
  | 'Canceladas';

export type PaymentMethodType = 'pix' | 'card' | 'wallet';

export type BillingMode = 'day' | 'hour';

export type BookingType = 'HOURLY' | 'DAILY';
export type BookingApiStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'COMPLETED';

export interface BookingRequest {
  garageId: string;
  vehicleId: string;
  bookingType: BookingType;
  startDateTime: string;
  endDateTime: string;
}

export interface BookingResponse extends BookingRequest {
  bookingId: string;
  driverId?: string;
  totalAmount: number;
  status: BookingApiStatus;
  createdAt?: string;
}

export interface BookingItem {
  id: string;
  garageId: string;
  garageName: string;
  address: string;
  dateTimeRange: string;
  spotCode: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  totalAmount: number;
  distanceMeters: string;
  billingLabel: string;
  imageUrl: string;
  apiStatus?: BookingApiStatus;
  vehicleId?: string;
  startDateTime?: string;
  endDateTime?: string;
}

