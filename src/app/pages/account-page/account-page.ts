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
}
