import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Chip } from '../../atoms/chip/chip';
import { Icon } from '../../atoms/icon/icon';
import { Price } from '../../atoms/price/price';
import { BookingItem } from '../../../interfaces';

@Component({
  selector: 'app-booking-card',
  standalone: true,
  imports: [RouterLink, Chip, Icon, Price],
  templateUrl: './booking-card.html',
  styleUrl: './booking-card.scss',
})
export class BookingCard {
  booking = input.required<BookingItem>();
  cancelling = input<boolean>(false);

  cardSelect = output<BookingItem>();
  cancelRequested = output<string>();
  reviewRequested = output<BookingItem>();

  isPendingOrDone = computed(() => this.booking().status !== 'Ativo');

  headerToneClass = computed(() => {
    const status = this.booking().status;
    if (status === 'Ativo') {
      return 'header-active';
    }
    if (status === 'Em andamento') {
      return 'header-progress';
    }
    return 'header-done';
  });

  titleText = computed(
    () => this.booking().garageName || this.booking().address,
  );

  addressSubtitle = computed(() => {
    const booking = this.booking();
    if (
      !booking.address ||
      booking.address === booking.garageName ||
      booking.address === 'Endereço indisponível'
    ) {
      return '';
    }
    return booking.address;
  });

  spotLabel = computed(() =>
    this.booking().vehicleLabel ? 'Veículo' : 'Vaga reservada',
  );

  spotValue = computed(
    () => this.booking().vehicleLabel || this.booking().spotCode,
  );

  canPay = computed(
    () =>
      this.booking().paymentStatus === 'Pendente' &&
      this.booking().bookingRole !== 'owner',
  );

  canCancel = computed(() => {
    const booking = this.booking();
    return booking.apiStatus
      ? booking.apiStatus === 'PENDING' ||
        booking.apiStatus === 'CONFIRMED' ||
        booking.apiStatus === 'IN_PROGRESS' ||
        booking.apiStatus === 'ACTIVE'
      : booking.status === 'Em andamento' || booking.status === 'Ativo';
  });

  canReview = computed(() => {
    const booking = this.booking();
    return (
      (booking.apiStatus === 'COMPLETED' || booking.status === 'Concluído') &&
      !booking.reviewed
    );
  });

  reviewButtonLabel = computed(() =>
    this.booking().bookingRole === 'owner'
      ? 'Avaliar motorista'
      : 'Avaliar garagem',
  );

  totalLabel = computed(() => {
    const status = this.booking().status;
    if (status === 'Cancelada') {
      return 'Reserva cancelada';
    }
    return status === 'Em andamento' ? 'Total a ser pago' : 'Total pago';
  });

  onCardClick = (): void => {
    this.cardSelect.emit(this.booking());
  };
}
