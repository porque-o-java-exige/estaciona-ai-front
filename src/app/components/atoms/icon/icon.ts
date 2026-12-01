import { Component, input } from '@angular/core';

export type IconName =
  | 'accessibility'
  | 'account'
  | 'add'
  | 'back'
  | 'booking'
  | 'card'
  | 'check'
  | 'chat'
  | 'chevron'
  | 'close'
  | 'distance'
  | 'edit'
  | 'email'
  | 'eyeClosed'
  | 'eyeOpen'
  | 'filter'
  | 'garage'
  | 'google'
  | 'history'
  | 'location'
  | 'lock'
  | 'minus'
  | 'notification'
  | 'phone'
  | 'pix'
  | 'search'
  | 'shield'
  | 'star'
  | 'user'
  | 'vehicle'
  | 'wallet';

const iconFiles: Record<IconName, string> = {
  accessibility: 'assets/icons/svg/acessibility-icon.svg',
  account: 'assets/icons/svg/account-bank-icon.svg',
  add: 'assets/icons/png/add-circle-icon.png',
  back: 'assets/icons/svg/chevron-left-icon.svg',
  booking: 'assets/icons/svg/booking-icon.svg',
  card: 'assets/icons/png/bank-card-icon.png',
  check: 'assets/icons/svg/check-circle-icon.svg',
  chat: 'assets/icons/png/opacity-chat-icon.png',
  chevron: 'assets/icons/svg/chevron-left-icon.svg',
  close: 'assets/icons/png/close-circle-icon.png',
  distance: 'assets/icons/svg/distance-icon.svg',
  edit: 'assets/icons/png/edit-icon.png',
  email: 'assets/icons/svg/email-icon.svg',
  eyeClosed: 'assets/icons/png/eye-closed-icon.png',
  eyeOpen: 'assets/icons/png/eye-open-icon.png',
  filter: 'assets/icons/svg/filter-icon.svg',
  garage: 'assets/icons/png/garage-icon.png',
  google: 'assets/icons/svg/google-icon.svg',
  history: 'assets/icons/svg/history-icon.svg',
  location: 'assets/icons/png/location-pin-icon.png',
  lock: 'assets/icons/svg/lock-icon.svg',
  minus: 'assets/icons/png/minus-circle-icon.png',
  notification: 'assets/icons/svg/notification-icon.svg',
  phone: 'assets/icons/svg/phone-icon.svg',
  pix: 'assets/icons/png/pix-icon.png',
  search: 'assets/icons/svg/search-icon.svg',
  shield: 'assets/icons/svg/shield-icon.svg',
  star: 'assets/icons/png/star-yellow-icon.png',
  user: 'assets/icons/svg/user-icon.svg',
  vehicle: 'assets/icons/svg/vechile-icon.svg',
  wallet: 'assets/icons/png/wallet-icon.png',
};

@Component({
  selector: 'app-icon',
  standalone: true,
  templateUrl: './icon.html',
  styleUrl: './icon.scss',
  host: {
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
  },
})
export class Icon {
  name = input.required<IconName>();
  size = input<number>(18);
  alt = input<string>('');

  src = (): string => iconFiles[this.name()];
}
