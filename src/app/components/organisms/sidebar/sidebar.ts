import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { BookingService } from '../../../services/booking.service';
import { ChatService } from '../../../services/chat.service';

export interface SidebarNavItem {
  id: 'home' | 'booking' | 'payment' | 'chat' | 'profile';
  label: string;
  route: string;
  activeIcon: string;
  inactiveIcon: string;
  badgeColor?: 'yellow' | 'red';
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class Sidebar {
  private readonly bookingService = inject(BookingService);
  private readonly chatService = inject(ChatService);

  navItems: SidebarNavItem[] = [
    {
      id: 'home',
      label: 'Início',
      route: '/home',
      activeIcon: 'assets/icons/svg/home-icon-active.svg',
      inactiveIcon: 'assets/icons/svg/opacity-home-icon.svg',
    },
    {
      id: 'booking',
      label: 'Reservas',
      route: '/booking',
      activeIcon: 'assets/icons/svg/booking-icon-active.svg',
      inactiveIcon: 'assets/icons/svg/opacity-booking-icon.svg',
    },
    {
      id: 'payment',
      label: 'Pagamentos',
      route: '/payment',
      activeIcon: 'assets/icons/svg/payment-icon-active.svg',
      inactiveIcon: 'assets/icons/svg/opacity-payment-icon.svg',
      badgeColor: 'yellow',
    },
    {
      id: 'chat',
      label: 'Conversas',
      route: '/chat',
      activeIcon: 'assets/icons/svg/chat-icon-active.svg',
      inactiveIcon: 'assets/icons/svg/opacity-chat-icon.svg',
      badgeColor: 'red',
    },
    {
      id: 'profile',
      label: 'Perfil',
      route: '/profile',
      activeIcon: 'assets/icons/svg/user-icon.svg',
      inactiveIcon: 'assets/icons/svg/opacity-user-icon.svg',
    },
  ];

  shouldShowBadge = (item: SidebarNavItem): boolean => {
    if (item.id === 'payment') {
      return this.bookingService.paymentCandidates().length > 0;
    }
    return item.id === 'chat' && this.chatService.unreadMessagesCount() > 0;
  };
}
