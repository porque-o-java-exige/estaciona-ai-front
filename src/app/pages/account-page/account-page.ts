import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { VehicleService } from '../../services/vehicle.service';

@Component({
  selector: 'app-account-page',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './account-page.html',
  styleUrl: './account-page.scss',
})
export class AccountPage {
  readonly authService = inject(AuthService);
  readonly vehicleService = inject(VehicleService);

  constructor() {
    this.vehicleService.loadVehicles();
  }

  formatBalance = (amount: number): string => amount.toFixed(2).replace('.', ',');

  hasAvatar = (avatarUrl: string | null | undefined): boolean => Boolean(avatarUrl?.trim());

  getUserInitials = (name: string): string => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) {
      return 'U';
    }
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  };
}
