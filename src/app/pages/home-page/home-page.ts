import { Component, computed, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Input } from '../../components/atoms/input/input';
import { GarageCard } from '../../components/molecules/garage-card/garage-card';
import { GarageMap } from '../../components/organisms/garage-map/garage-map';
import { Footer } from '../../components/organisms/footer/footer';
import { AuthService } from '../../services/auth.service';
import { GarageService } from '../../services/garage.service';
import { UserService } from '../../services/user-service';
import { GarageItem } from '../../interfaces/garage.interface';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [RouterLink, FormsModule, Input, GarageCard, GarageMap, Footer],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
})
export class HomePage implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly garageService = inject(GarageService);
  private readonly userService = inject(UserService);

  user = this.authService.currentUser;
  searchQuery = this.garageService.searchQuery;
  nearbyGarages = this.garageService.homeGarages;
  garages = this.nearbyGarages;
  loadingGarages = this.garageService.loading;
  garagesErrorMessage = this.garageService.errorMessage;
  usingMockGarages = this.garageService.usingMockGarages;

  firstName = computed(() => {
    const fullName = this.user().name.trim();
    return fullName.split(' ')[0] || 'Motorista';
  });

  onSearch = (query: string): void => {
    this.garageService.setSearchQuery(query);
  };

  onSearchSubmit = (): void => {
    void this.garageService.searchAddressAndCenter(this.searchQuery());
  };

  spotsLabel = (garage: GarageItem): string => {
    const count = garage.remainingSpots;
    return `${count} ${count === 1 ? 'vaga' : 'vagas'}`;
  };

  ngOnInit(): void {
    this.userService.loadCurrentUserProfile();
    this.garageService.loadNearbyGarages();
  }
}