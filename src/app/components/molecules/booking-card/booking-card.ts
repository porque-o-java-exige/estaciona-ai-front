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

  cardSelect = output<BookingItem>();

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

  canCancel = computed(() => {
    const booking = this.booking();
    return booking.apiStatus
      ? booking.apiStatus === 'PENDING' || booking.apiStatus === 'CONFIRMED'
      : booking.status === 'Em andamento' || booking.status === 'Ativo';
  });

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

  cancelRequested = output<string>();
}
