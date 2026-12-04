import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import {
  Observable,
  catchError,
  finalize,
  firstValueFrom,
  forkJoin,
  of,
  Subscription,
  tap,
  throwError,
} from 'rxjs';
import {
  Coordinates,
  GarageItem,
  GarageNearbyResponse,
  GarageRatingSummary,
  GarageRequest,
  GarageResponse,
  GarageReviewResponse,
  GarageSearchFilters,
  PageGarageNearbyResponse,
  PageGarageReviewResponse,
  UserGarage,
} from '../interfaces';
import {
  formatCanonicalAddress,
  normalizeAddressForSearch,
} from '../utils/address-normalizer';
import { API_BASE_URL } from './api-base-url';
import { AuthService } from './auth.service';
import { GeocodingService } from './geocoding.service';

export interface OwnerGarageFormPayload {
  editingGarageId?: string | null;
  name: string;
  address: string;
  description: string;
  features: string[];
  available: boolean;
  pricePerHour: number | null;
  pricePerDay: number | null;
  coverFile?: File | null;
  existingRemoteCoverUrl?: string | null;
  coverPreviewUrl?: string | null;
  galleryFiles?: File[];
  existingRemoteGalleryUrls?: string[];
  removedRemoteGalleryUrls?: string[];
  mockGalleryPreviewUrls?: string[];
}

export class GarageImageUploadError extends Error {
  constructor(
    message: string,
    readonly savedGarageId: string,
  ) {
    super(message);
    this.name = 'GarageImageUploadError';
  }
}

export const DEFAULT_MAP_COORDS: Coordinates = {
  latitude: -23.648,
  longitude: -46.7215,
};

export const DEFAULT_MAP_FILTERS: GarageSearchFilters = {
  nearMeOnly: true,
  maxPricePerHour: null,
  maxRadiusKm: 2,
};

export const FALLBACK_EXPANDED_RADIUS_KM = 10;

function calculateHaversineKm(from: Coordinates, to: Coordinates): number {
  const earthRadiusKm = 6371;
  const dLat = ((to.latitude - from.latitude) * Math.PI) / 180;
  const dLng = ((to.longitude - from.longitude) * Math.PI) / 180;
  const lat1 = (from.latitude * Math.PI) / 180;
  const lat2 = (to.latitude * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((earthRadiusKm * c).toFixed(2));
}

const INITIAL_GARAGES: GarageItem[] = [
  {
    id: 'garagem-paulista-prime',
    name: 'Garagem Paulista Prime',
    address: 'Av. Paulista, 1578 - Bela Vista, São Paulo',
    shortSummary: 'Coberta 24h',
    description:
      'Garagem residencial e executiva ampla, coberta e monitorada 24h com portão eletrônico rápido, iluminação em LED e acesso direto à Avenida Paulista.',
    hourlyPrice: 8,
    dailyPrice: 30,
    remainingSpots: 3,
    availabilityLevel: 'medium',
    rating: 4.8,
    reviewsCount: 124,
    distance: '0.2 km',
    imageUrl: 'assets/images/png/garage-tesla.png',
    characteristics: [
      'Acesso 24/7',
      'Vaga coberta',
      'Câmera CFTV',
      'Carregador EV',
      'Portão automático',
      'Iluminação LED',
      'Vaga demarcada',
      'Seguro incluso',
      'Fácil manobra',
    ],
    ownerName: 'Marcus Kim',
    ownerInitials: 'MK',
    ownerAvatarUrl: 'assets/images/png/chat-francisco-avatar.png',
    mapPin: { top: '34%', left: '44%' },
    latitude: -23.5614,
    longitude: -46.6559,
    distanceInKm: 0.2,
    available: true,
  },
  {
    id: 'estaciona-masp-center',
    name: 'Estaciona MASP Center',
    address: 'Rua Carlos Comenale, 85 - Bela Vista',
    shortSummary: 'Coberta 24h',
    description:
      'Espaço seguro a poucos metros do MASP, com controle de acesso via QR Code, vagas largas para SUVs e monitoramento contínuo.',
    hourlyPrice: 13,
    dailyPrice: 42,
    remainingSpots: 6,
    availabilityLevel: 'high',
    rating: 4.9,
    reviewsCount: 99,
    distance: '0.2 km',
    imageUrl: 'assets/images/png/garage-outdoor.png',
    characteristics: [
      'Acesso 24/7',
      'Vaga coberta',
      'Câmera CFTV',
      'Portão automático',
      'Vaga para SUV',
      'Iluminação LED',
      'Vaga demarcada',
      'Seguro incluso',
      'Saída rápida',
    ],
    ownerName: 'Camila Rocha',
    ownerInitials: 'CR',
    ownerAvatarUrl: 'assets/images/png/chat-woman-avatar.png',
    mapPin: { top: '48%', left: '53%' },
    latitude: -23.5624,
    longitude: -46.6542,
    distanceInKm: 0.2,
    available: true,
  },
  {
    id: 'vaga-jardins-residence',
    name: 'Vaga Jardins Residence',
    address: 'Alameda Santos, 1420 - Cerqueira César',
    shortSummary: 'Coberta 24h',
    description:
      'Condomínio fechado nos Jardins com portaria 24 horas, tomada para carro elétrico e vaga privativa no primeiro subsolo.',
    hourlyPrice: 8,
    dailyPrice: 30,
    remainingSpots: 1,
    availabilityLevel: 'low',
    rating: 4.8,
    reviewsCount: 99,
    distance: '0.2 km',
    imageUrl: 'assets/images/png/garage-tesla.png',
    characteristics: [
      'Acesso 24/7',
      'Vaga coberta',
      'Carregador EV',
      'Portaria 24h',
      'Câmera CFTV',
      'Iluminação LED',
      'Vaga demarcada',
      'Seguro incluso',
      'Subsolo privativo',
    ],
    ownerName: 'Marcus Kim',
    ownerInitials: 'MK',
    ownerAvatarUrl: 'assets/images/png/chat-francisco-avatar.png',
    mapPin: { top: '60%', left: '36%' },
    latitude: -23.5641,
    longitude: -46.6579,
    distanceInKm: 0.2,
    available: true,
  },
  {
    id: 'park-augusta-smart',
    name: 'Park Augusta Smart',
    address: 'Rua Augusta, 1910 - Consolação',
    shortSummary: 'Coberta 24h',
    description:
      'Garagem inteligente com check-in digital imediato, cobertura integral e excelente localização próxima ao metrô Consolação.',
    hourlyPrice: 14,
    dailyPrice: 45,
    remainingSpots: 14,
    availabilityLevel: 'high',
    rating: 4.8,
    reviewsCount: 99,
    distance: '0.3 km',
    imageUrl: 'assets/images/png/garage-outdoor.png',
    characteristics: [
      'Acesso 24/7',
      'Vaga coberta',
      'Check-in digital',
      'Câmera CFTV',
      'Portão automático',
      'Iluminação LED',
      'Vaga demarcada',
      'Seguro incluso',
      'Perto do metrô',
    ],
    ownerName: 'Rafael Mendes',
    ownerInitials: 'RM',
    ownerAvatarUrl: 'assets/images/png/chat-francisco-avatar.png',
    mapPin: { top: '26%', left: '28%' },
    latitude: -23.5582,
    longitude: -46.6601,
    distanceInKm: 0.3,
    available: true,
  },
  {
    id: 'garagem-trianon-vip',
    name: 'Garagem Trianon VIP',
    address: 'Alameda Jaú, 1190 - Jardim Paulista',
    shortSummary: 'Coberta 24h',
    description:
      'Vaga térrea coberta em edifício residencial tranquilo ao lado do Parque Trianon, sem necessidade de deixar chaves.',
    hourlyPrice: 8,
    dailyPrice: 30,
    remainingSpots: 2,
    availabilityLevel: 'medium',
    rating: 4.8,
    reviewsCount: 99,
    distance: '0.3 km',
    imageUrl: 'assets/images/png/garage-tesla.png',
    characteristics: [
      'Acesso 24/7',
      'Vaga coberta',
      'Sem deixar chave',
      'Câmera CFTV',
      'Portão automático',
      'Iluminação LED',
      'Vaga demarcada',
      'Seguro incluso',
      'Fácil manobra',
    ],
    ownerName: 'Beatriz Alves',
    ownerInitials: 'BA',
    ownerAvatarUrl: 'assets/images/png/chat-woman-avatar.png',
    mapPin: { top: '54%', left: '66%' },
    latitude: -23.5632,
    longitude: -46.6528,
    distanceInKm: 0.3,
    available: true,
  },
  {
    id: 'spot-frei-caneca',
    name: 'Spot Frei Caneca',
    address: 'Rua Frei Caneca, 558 - Consolação',
    shortSummary: 'Coberta 24h',
    description:
      'Acesso rápido a um quarteirão do Shopping Frei Caneca. Garagem monitorada com rampa larga e iluminação automatizada.',
    hourlyPrice: 13,
    dailyPrice: 38,
    remainingSpots: 5,
    availabilityLevel: 'high',
    rating: 4.8,
    reviewsCount: 99,
    distance: '0.4 km',
    imageUrl: 'assets/images/png/garage-outdoor.png',
    characteristics: [
      'Acesso 24/7',
      'Vaga coberta',
      'Câmera CFTV',
      'Portão automático',
      'Rampa larga',
      'Iluminação LED',
      'Vaga demarcada',
      'Seguro incluso',
      'Acesso por tag',
    ],
    ownerName: 'Lucas Tavares',
    ownerInitials: 'LT',
    ownerAvatarUrl: 'assets/images/png/chat-francisco-avatar.png',
    mapPin: { top: '22%', left: '60%' },
    latitude: -23.5546,
    longitude: -46.6531,
    distanceInKm: 0.4,
    available: true,
  },
  {
    id: 'garagem-itapeva-med',
    name: 'Garagem Itapeva Med',
    address: 'Rua Itapeva, 490 - Bela Vista',
    shortSummary: 'Coberta 24h',
    description:
      'Ideal para consultas médicas e compromissos na região hospitalar da Bela Vista. Vagas demarcadas e cobertas.',
    hourlyPrice: 8,
    dailyPrice: 32,
    remainingSpots: 8,
    availabilityLevel: 'medium',
    rating: 4.8,
    reviewsCount: 99,
    distance: '0.4 km',
    imageUrl: 'assets/images/png/garage-tesla.png',
    characteristics: [
      'Acesso 24/7',
      'Vaga coberta',
      'Câmera CFTV',
      'Portão automático',
      'Acessibilidade',
      'Iluminação LED',
      'Vaga demarcada',
      'Seguro incluso',
      'Fácil manobra',
    ],
    ownerName: 'Marcus Kim',
    ownerInitials: 'MK',
    ownerAvatarUrl: 'assets/images/png/chat-francisco-avatar.png',
    mapPin: { top: '41%', left: '72%' },
    latitude: -23.5608,
    longitude: -46.6502,
    distanceInKm: 0.4,
    available: true,
  },
  {
    id: 'vaga-haddock-lobo',
    name: 'Vaga Haddock Lobo',
    address: 'Rua Haddock Lobo, 860 - Cerqueira César',
    shortSummary: 'Coberta 24h',
    description:
      'Garagem privativa com carregador Wallbox 7kW incluso, piso epóxi e segurança reforçada no coração dos Jardins.',
    hourlyPrice: 14,
    dailyPrice: 48,
    remainingSpots: 4,
    availabilityLevel: 'low',
    rating: 4.9,
    reviewsCount: 99,
    distance: '0.5 km',
    imageUrl: 'assets/images/png/garage-outdoor.png',
    characteristics: [
      'Acesso 24/7',
      'Vaga coberta',
      'Carregador EV',
      'Câmera CFTV',
      'Portão automático',
      'Iluminação LED',
      'Vaga demarcada',
      'Seguro incluso',
      'Piso epóxi',
    ],
    ownerName: 'Helena Costa',
    ownerInitials: 'HC',
    ownerAvatarUrl: 'assets/images/png/chat-woman-avatar.png',
    mapPin: { top: '70%', left: '24%' },
    latitude: -23.5655,
    longitude: -46.6634,
    distanceInKm: 0.5,
    available: true,
  },
  {
    id: 'estaciona-pamplona',
    name: 'Estaciona Pamplona',
    address: 'Rua Pamplona, 720 - Jardim Paulista',
    shortSummary: 'Coberta 24h',
    description:
      'Vaga individual coberta próxima à estação Trianon-Masp, com entrada independente por controle digital no app.',
    hourlyPrice: 8,
    dailyPrice: 30,
    remainingSpots: 7,
    availabilityLevel: 'low',
    rating: 4.8,
    reviewsCount: 99,
    distance: '0.5 km',
    imageUrl: 'assets/images/png/garage-tesla.png',
    characteristics: [
      'Acesso 24/7',
      'Vaga coberta',
      'Câmera CFTV',
      'Portão automático',
      'Iluminação LED',
      'Vaga demarcada',
      'Seguro incluso',
      'Entrada direta',
      'Fácil manobra',
    ],
    ownerName: 'Marcus Kim',
    ownerInitials: 'MK',
    ownerAvatarUrl: 'assets/images/png/chat-francisco-avatar.png',
    mapPin: { top: '65%', left: '52%' },
    latitude: -23.5649,
    longitude: -46.6551,
    distanceInKm: 0.5,
    available: true,
  },
  {
    id: 'garagem-oscar-freire',
    name: 'Garagem Oscar Freire',
    address: 'Rua Oscar Freire, 1105 - Jardins',
    shortSummary: 'Coberta 24h',
    description:
      'Estacionamento residencial premium na Rua Oscar Freire com monitoramento HD, vaga extra larga e acesso 24h.',
    hourlyPrice: 13,
    dailyPrice: 44,
    remainingSpots: 6,
    availabilityLevel: 'high',
    rating: 4.9,
    reviewsCount: 99,
    distance: '0.6 km',
    imageUrl: 'assets/images/png/garage-outdoor.png',
    characteristics: [
      'Acesso 24/7',
      'Vaga coberta',
      'Carregador EV',
      'Câmera CFTV',
      'Portão automático',
      'Iluminação LED',
      'Vaga demarcada',
      'Seguro incluso',
      'Vaga extra larga',
    ],
    ownerName: 'Fernando Silva',
    ownerInitials: 'FS',
    ownerAvatarUrl: 'assets/images/png/chat-francisco-avatar.png',
    mapPin: { top: '76%', left: '41%' },
    latitude: -23.5671,
    longitude: -46.6691,
    distanceInKm: 0.6,
    available: true,
  },
  {
    id: 'park-brigadeiro-sul',
    name: 'Park Brigadeiro Sul',
    address: 'Av. Brigadeiro Luís Antônio, 2340 - Bela Vista',
    shortSummary: 'Coberta 24h',
    description:
      'Garagem prática e econômica com saída direta para a Av. Brigadeiro Luís Antônio e suporte 24/7 pelo chat.',
    hourlyPrice: 8,
    dailyPrice: 28,
    remainingSpots: 14,
    availabilityLevel: 'high',
    rating: 4.7,
    reviewsCount: 99,
    distance: '0.7 km',
    imageUrl: 'assets/images/png/garage-tesla.png',
    characteristics: [
      'Acesso 24/7',
      'Vaga coberta',
      'Câmera CFTV',
      'Portão automático',
      'Iluminação LED',
      'Vaga demarcada',
      'Seguro incluso',
      'Fácil manobra',
      'Suporte 24/7',
    ],
    ownerName: 'Marcus Kim',
    ownerInitials: 'MK',
    ownerAvatarUrl: 'assets/images/png/chat-francisco-avatar.png',
    mapPin: { top: '58%', left: '80%' },
    latitude: -23.5688,
    longitude: -46.6476,
    distanceInKm: 0.7,
    available: true,
  },
  {
    id: 'vaga-alameda-campinas',
    name: 'Vaga Alameda Campinas',
    address: 'Alameda Campinas, 640 - Jardim Paulista',
    shortSummary: 'Coberta 24h',
    description:
      'Espaço coberto silencioso e seguro a duas quadras da Av. Paulista, perfeito para diárias ou reservas por hora.',
    hourlyPrice: 14,
    dailyPrice: 40,
    remainingSpots: 2,
    availabilityLevel: 'medium',
    rating: 4.8,
    reviewsCount: 99,
    distance: '0.7 km',
    imageUrl: 'assets/images/png/garage-outdoor.png',
    characteristics: [
      'Acesso 24/7',
      'Vaga coberta',
      'Câmera CFTV',
      'Portão automático',
      'Iluminação LED',
      'Vaga demarcada',
      'Seguro incluso',
      'Sem deixar chave',
      'Fácil manobra',
    ],
    ownerName: 'Patrícia Lima',
    ownerInitials: 'PL',
    ownerAvatarUrl: 'assets/images/png/chat-woman-avatar.png',
    mapPin: { top: '38%', left: '58%' },
    latitude: -23.5662,
    longitude: -46.6512,
    distanceInKm: 0.7,
    available: true,
  },
];

@Injectable({
  providedIn: 'root',
})
export class GarageService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly apiBaseUrl = inject(API_BASE_URL).replace(/\/+$/, '');
  private readonly geocodingService = inject(GeocodingService);

  readonly garages = signal<GarageItem[]>([]);
  readonly ownerGarages = signal<UserGarage[]>([]);
  readonly ownerGaragesLoading = signal(false);
  readonly ownerGarageMutating = signal(false);
  readonly ownerGarageError = signal<string | null>(null);
  readonly usingMockOwnerGarages = signal(false);
  private hasLoadedOwnerGarages = false;
  readonly searchQuery = signal<string>('');
  readonly activeFilter = signal<string>('Todas');
  readonly selectedGarageId = signal<string | null>(null);
  readonly selectedGarage = signal<GarageItem | null>(null);
  readonly garageDetails = signal<GarageResponse | null>(null);
  readonly nearbyPage = signal<PageGarageNearbyResponse | null>(null);
  readonly ratingSummary = signal<GarageRatingSummary | null>(null);
  readonly reviewsPage = signal<PageGarageReviewResponse | null>(null);
  readonly reviews = signal<GarageReviewResponse[]>([]);
  readonly loading = signal(false);
  readonly detailLoading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly detailErrorMessage = signal<string | null>(null);
  readonly usingMockGarages = signal(false);
  readonly userLocation = signal<Coordinates | null>(null);
  readonly searchCenter = signal<Coordinates>(DEFAULT_MAP_COORDS);
  readonly searchedAddressLabel = signal<string | null>(null);
  readonly mapFilters = signal<GarageSearchFilters>(DEFAULT_MAP_FILTERS);
  readonly hasActiveMapFilters = computed(
    () =>
      this.mapFilters().maxPricePerHour !== null ||
      this.mapFilters().maxRadiusKm !== DEFAULT_MAP_FILTERS.maxRadiusKm ||
      !this.mapFilters().nearMeOnly,
  );

  private hasLoadedGarageList = false;
  private nearbyRequestSub: Subscription | null = null;

  readonly filterOptions = [
    'Todas',
    'Menor preço',
    'Acesso 24/7',
    'Carregador EV',
    'Mais vagas',
  ] as const;

  readonly filteredGarages = computed(() => {
    const query = this.searchQuery().trim();
    const filter = this.activeFilter();
    const activeMapFilters = this.mapFilters();
    const addressLabel = this.searchedAddressLabel();
    let list = [...this.garages()];

    if (activeMapFilters.maxPricePerHour !== null) {
      const maxPrice = activeMapFilters.maxPricePerHour;
      list = list.filter((garage) => garage.hourlyPrice <= maxPrice);
    }

    if (query && !addressLabel) {
      const normalizedQuery = normalizeAddressForSearch(query);
      if (normalizedQuery) {
        const tokens = normalizedQuery.split(' ').filter(Boolean);
        list = list.filter((garage) => {
          const target = normalizeAddressForSearch(
            `${garage.name} ${garage.address} ${garage.description}`,
          );
          return (
            target.includes(normalizedQuery) ||
            tokens.every((token) => target.includes(token))
          );
        });
      }
    }

    if (filter === 'Menor preço') {
      list.sort((a, b) => a.hourlyPrice - b.hourlyPrice);
    } else if (filter === 'Acesso 24/7') {
      list = list.filter((garage) => garage.characteristics.includes('Acesso 24/7'));
    } else if (filter === 'Carregador EV') {
      list = list.filter((garage) => garage.characteristics.includes('Carregador EV'));
    } else if (filter === 'Mais vagas') {
      list.sort((a, b) => b.remainingSpots - a.remainingSpots);
    } else if (activeMapFilters.nearMeOnly) {
      list.sort((a, b) => (a.distanceInKm ?? Number.MAX_SAFE_INTEGER) - (b.distanceInKm ?? Number.MAX_SAFE_INTEGER));
    }

    return list;
  });

  readonly homeGarages = computed(() => this.filteredGarages().slice(0, 12));

  setSearchQuery = (query: string): void => {
    this.searchQuery.set(query);
    const activeLabel = this.searchedAddressLabel();
    if (activeLabel && query.trim() !== activeLabel) {
      this.searchedAddressLabel.set(null);
    }
  };

  setActiveFilter = (filter: string): void => {
    this.activeFilter.set(filter);
  };

  selectGarage = (id: string | null): void => {
    this.selectedGarageId.set(id);
    this.selectedGarage.set(
      id ? this.garages().find((garage) => garage.id === id) ?? null : null,
    );
  };

  setSearchedAddress = (label: string | null, coords?: Coordinates): void => {
    this.searchedAddressLabel.set(label);
    if (label !== null) {
      this.searchQuery.set(label);
    }
    if (coords) {
      this.searchNearbyAt(coords);
    }
  };

  searchNearbyAt = (
    coords: Coordinates,
    radiusKm: number = this.mapFilters().maxRadiusKm,
  ): void => {
    this.searchCenter.set(coords);
    this.loading.set(true);
    this.errorMessage.set(null);
    this.fetchNearbyGarages(coords.latitude, coords.longitude, radiusKm, false);
  };

  async searchAddressAndCenter(rawQuery: string): Promise<boolean> {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      this.searchedAddressLabel.set(null);
      return false;
    }

    const coords = await this.geocodingService.geocodeAddress(trimmed);
    if (coords) {
      this.setSearchedAddress(trimmed, coords);
      return true;
    }

    return false;
  }

  setMapFilters = (nextFilters: GarageSearchFilters): void => {
    this.mapFilters.set(nextFilters);
    const currentUserLoc = this.userLocation();
    const targetCenter =
      nextFilters.nearMeOnly && currentUserLoc && !this.searchedAddressLabel()
        ? currentUserLoc
        : this.searchCenter();

    this.searchNearbyAt(targetCenter, nextFilters.maxRadiusKm);
  };

  resetMapFilters = (): void => {
    this.mapFilters.set(DEFAULT_MAP_FILTERS);
    this.searchNearbyAt(this.searchCenter(), DEFAULT_MAP_FILTERS.maxRadiusKm);
  };

  recenterToUser = (): void => {
    const coords = this.userLocation();
    if (!coords) {
      return;
    }

    this.searchedAddressLabel.set(null);
    this.searchQuery.set('');
    this.searchNearbyAt(coords);
  };

  getGarageById = (id?: string | null): GarageItem => {
    const targetId = id || this.selectedGarageId();
    return (
      this.garages().find((garage) => garage.id === targetId) ??
      INITIAL_GARAGES.find((garage) => garage.id === targetId) ??
      this.garages()[0] ??
      INITIAL_GARAGES[0]
    );
  };

  findGarageById = (id: string): GarageItem | null =>
    this.garages().find((garage) => garage.id === id) ?? null;

  loadNearbyGarages = (): void => {
    if (this.loading() || this.hasLoadedGarageList) {
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.loadAllGarages();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const currentCoords: Coordinates = {
          latitude: coords.latitude,
          longitude: coords.longitude,
        };
        this.userLocation.set(currentCoords);
        this.searchCenter.set(currentCoords);
        const initialRadius = this.mapFilters().maxRadiusKm;
        const autoExpandRadiusKm =
          initialRadius < FALLBACK_EXPANDED_RADIUS_KM
            ? FALLBACK_EXPANDED_RADIUS_KM
            : undefined;
        this.fetchNearbyGarages(
          currentCoords.latitude,
          currentCoords.longitude,
          initialRadius,
          false,
          autoExpandRadiusKm,
        );
      },
      () => this.loadAllGarages(),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  loadGarageDetails = (garageId: string): void => {
    this.selectGarage(garageId);
    this.detailLoading.set(true);
    this.detailErrorMessage.set(null);
    this.garageDetails.set(null);
    this.ratingSummary.set(null);
    this.reviewsPage.set(null);
    this.reviews.set([]);

    const mockGarage = INITIAL_GARAGES.find((garage) => garage.id === garageId);
    if (mockGarage) {
      this.useMockGarageDetails(mockGarage);
      return;
    }

    const pageable = new HttpParams()
      .set('page', '0')
      .set('size', '10')
      .append('sort', 'createdAt,desc');

    forkJoin({
      garage: this.http.get<GarageResponse>(
        `${this.apiBaseUrl}/garages/${encodeURIComponent(garageId)}`,
      ),
      rating: this.http.get<GarageRatingSummary>(
        `${this.apiBaseUrl}/garages/${encodeURIComponent(garageId)}/rating`,
      ),
      reviews: this.http.get<PageGarageReviewResponse>(
        `${this.apiBaseUrl}/garages/${encodeURIComponent(garageId)}/reviews`,
        { params: pageable },
      ),
    }).subscribe({
      next: ({ garage, rating, reviews }) => {
        const fallback = this.garages().find((item) => item.id === garageId)
          ?? INITIAL_GARAGES[0];
        const garageItem = this.mapGarage(garage, fallback, rating);

        this.garageDetails.set(garage);
        this.ratingSummary.set(rating);
        this.reviewsPage.set(reviews);
        this.reviews.set(reviews.content ?? []);
        this.selectedGarage.set(garageItem);
        this.garages.update((items) => {
          const index = items.findIndex((item) => item.id === garageId);
          if (index < 0) {
            return [garageItem, ...items];
          }

          return items.map((item) => item.id === garageId ? garageItem : item);
        });
        this.detailLoading.set(false);
      },
      error: (error: unknown) => {
        this.detailErrorMessage.set(this.getGarageErrorMessage(error));
        this.detailLoading.set(false);
      },
    });
  };

  private loadAllGarages(): void {
    this.http.get<GarageResponse[]>(`${this.apiBaseUrl}/garages`).subscribe({
      next: (responses) => {
        if (responses.length === 0) {
          this.useMockGarageList();
        } else {
          this.garages.set(
            responses.map((garage, index) =>
              this.mapGarage(garage, this.legacyGarageAt(index)),
            ),
          );
          this.usingMockGarages.set(false);
        }
        this.nearbyPage.set(null);
        this.hasLoadedGarageList = true;
        this.loading.set(false);
      },
      error: (error: unknown) => this.handleListError(error),
    });
  }

  private fetchNearbyGarages(
    lat: number,
    lng: number,
    radiusKm: number = this.mapFilters().maxRadiusKm,
    fallbackToMocksOnEmpty = true,
    autoExpandRadiusKm?: number,
  ): void {
    this.nearbyRequestSub?.unsubscribe();
    const params = new HttpParams()
      .set('lat', String(lat))
      .set('lng', String(lng))
      .set('radius', String(radiusKm))
      .set('page', '0')
      .set('size', '50');

    this.nearbyRequestSub = this.http
      .get<PageGarageNearbyResponse>(`${this.apiBaseUrl}/garages/nearby`, { params })
      .subscribe({
        next: (page) => {
          this.nearbyPage.set(page);
          const nearbyGarages = page.content ?? [];
          if (nearbyGarages.length === 0) {
            if (autoExpandRadiusKm !== undefined && autoExpandRadiusKm > radiusKm) {
              this.mapFilters.update((prev) => ({
                ...prev,
                maxRadiusKm: autoExpandRadiusKm,
              }));
              this.fetchNearbyGarages(lat, lng, autoExpandRadiusKm, false);
              return;
            }
            if (fallbackToMocksOnEmpty) {
              this.useMockGarageList();
            } else {
              this.garages.set([]);
              this.usingMockGarages.set(false);
            }
          } else {
            this.garages.set(
              nearbyGarages.map((garage, index) =>
                this.mapGarage(garage, this.legacyGarageAt(index)),
              ),
            );
            this.usingMockGarages.set(false);
          }
          this.hasLoadedGarageList = true;
          this.loading.set(false);
        },
        error: (error: unknown) => this.handleListError(error),
      });
  }

  private mapGarage(
    response: GarageResponse | GarageNearbyResponse,
    fallback: GarageItem,
    rating?: GarageRatingSummary,
  ): GarageItem {
    const id = 'garageId' in response ? response.garageId : response.id;
    const userLoc = this.userLocation();
    const hasCoords = response.latitude != null && response.longitude != null;
    const rawDistance = 'distanceInKm' in response ? response.distanceInKm : undefined;
    const computedDistance =
      hasCoords && userLoc
        ? calculateHaversineKm(userLoc, {
            latitude: response.latitude!,
            longitude: response.longitude!,
          })
        : rawDistance;
    const pricePerHour = response.pricePerHour;
    const pricePerDay = response.pricePerDay;
    const features = 'features' in response ? response.features : undefined;
    const images = 'images' in response ? response.images : undefined;

    return {
      ...fallback,
      id,
      name: response.name ?? fallback.name,
      address: response.address ?? fallback.address,
      description: response.description ?? fallback.description,
      hourlyPrice:
        pricePerHour ??
        ('price' in response ? response.price : undefined) ??
        fallback.hourlyPrice,
      dailyPrice: pricePerDay ?? fallback.dailyPrice,
      rating: rating?.averageRating ?? fallback.rating,
      reviewsCount: rating?.totalReviews ?? fallback.reviewsCount,
      distance:
        computedDistance === undefined ? fallback.distance : `${computedDistance} km`,
      imageUrl: response.coverImageUrl ?? images?.[0] ?? fallback.imageUrl,
      characteristics: features ?? fallback.characteristics,
      latitude: response.latitude ?? fallback.latitude,
      longitude: response.longitude ?? fallback.longitude,
      distanceInKm: computedDistance ?? fallback.distanceInKm,
      available: response.available ?? fallback.available ?? true,
    };
  }

  private legacyGarageAt(index: number): GarageItem {
    return (
      this.garages()[index] ??
      INITIAL_GARAGES[index % INITIAL_GARAGES.length]
    );
  }

  private handleListError(error: unknown): void {
    this.errorMessage.set(this.getGarageErrorMessage(error));
    this.useMockGarageList();
    this.loading.set(false);
    this.hasLoadedGarageList = false;
  }

  private useMockGarageList(): void {
    this.garages.set(INITIAL_GARAGES);
    this.usingMockGarages.set(true);
  }

  private useMockGarageDetails(garage: GarageItem): void {
    const details: GarageResponse = {
      garageId: garage.id,
      name: garage.name,
      address: garage.address,
      description: garage.description,
      features: garage.characteristics,
      pricePerHour: garage.hourlyPrice,
      pricePerDay: garage.dailyPrice,
      available: garage.availabilityLevel !== 'low',
      coverImageUrl: garage.imageUrl,
      images: [garage.imageUrl],
    };
    const rating: GarageRatingSummary = {
      garageId: garage.id,
      averageRating: garage.rating,
      totalReviews: garage.reviewsCount,
    };

    this.garageDetails.set(details);
    this.ratingSummary.set(rating);
    this.reviewsPage.set({
      totalElements: 0,
      totalPages: 0,
      size: 10,
      content: [],
      number: 0,
      first: true,
      last: true,
      numberOfElements: 0,
      empty: true,
    });
    this.reviews.set([]);
    this.selectedGarage.set(garage);
    this.garages.update((garages) =>
      garages.some((item) => item.id === garage.id)
        ? garages
        : [garage, ...garages],
    );
    this.usingMockGarages.set(true);
    this.detailLoading.set(false);
  }

  loadOwnerGarages = (force = false): void => {
    this.ownerGarageError.set(null);

    if (this.authService.isMockSession()) {
      this.ownerGarages.set(this.authService.ownedGarages());
      this.usingMockOwnerGarages.set(true);
      this.hasLoadedOwnerGarages = true;
      return;
    }

    if (!force && (this.ownerGaragesLoading() || this.hasLoadedOwnerGarages)) {
      return;
    }

    this.ownerGaragesLoading.set(true);
    this.http
      .get<GarageResponse[]>(`${this.apiBaseUrl}/garages/owner`)
      .pipe(finalize(() => this.ownerGaragesLoading.set(false)))
      .subscribe({
        next: (garages) => {
          const list = Array.isArray(garages) ? garages : [];
          this.ownerGarages.set(list.map((garage) => this.toUserGarage(garage)));
          this.usingMockOwnerGarages.set(false);
          this.hasLoadedOwnerGarages = true;
        },
        error: (error: unknown) => {
          this.ownerGarageError.set(this.getOwnerGarageErrorMessage(error));
          this.hasLoadedOwnerGarages = false;
        },
      });
  };

  createGarage = (payload: GarageRequest): Observable<GarageResponse> =>
    this.http.post<GarageResponse>(`${this.apiBaseUrl}/garages`, payload);

  updateGarage = (garageId: string, payload: GarageRequest): Observable<GarageResponse> =>
    this.http.put<GarageResponse>(
      `${this.apiBaseUrl}/garages/${encodeURIComponent(garageId)}`,
      payload,
    );

  deleteGarage = (garageId: string): Observable<void> =>
    this.http.delete<void>(`${this.apiBaseUrl}/garages/${encodeURIComponent(garageId)}`);

  uploadGarageCoverImage = (garageId: string, file: File): Observable<GarageResponse> => {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.patch<GarageResponse>(
      `${this.apiBaseUrl}/garages/${encodeURIComponent(garageId)}/cover-image/upload`,
      formData,
    );
  };

  uploadGarageGalleryImages = (garageId: string, files: File[]): Observable<GarageResponse> => {
    const formData = new FormData();
    files.forEach((file) => {
      formData.append('files', file, file.name);
    });
    return this.http.post<GarageResponse>(
      `${this.apiBaseUrl}/garages/${encodeURIComponent(garageId)}/images/upload`,
      formData,
    );
  };

  removeGarageGalleryImage = (garageId: string, imageUrl: string): Observable<GarageResponse> =>
    this.http.delete<GarageResponse>(
      `${this.apiBaseUrl}/garages/${encodeURIComponent(garageId)}/images`,
      {
        params: new HttpParams().set('imageUrl', imageUrl),
      },
    );

  saveOwnerGarageFlow = async (input: OwnerGarageFormPayload): Promise<UserGarage> => {
    this.ownerGarageError.set(null);

    if (this.authService.isMockSession()) {
      const coverUrl = input.coverPreviewUrl ?? input.existingRemoteCoverUrl ?? null;
      const galleryUrls = [
        ...(input.existingRemoteGalleryUrls ?? []),
        ...(input.mockGalleryPreviewUrls ?? []),
      ].filter((url) => url.trim().length > 0);
      const imageUrls = [
        ...(coverUrl ? [coverUrl] : []),
        ...galleryUrls.filter((url) => url !== coverUrl),
      ];
      const pricePerHour = input.pricePerHour ?? input.pricePerDay ?? 10;
      const saved = input.editingGarageId
        ? this.authService.updateOwnedGarage(input.editingGarageId, {
            name: input.name,
            address: formatCanonicalAddress(input.address) || input.address.trim(),
            pricePerHour,
            pricePerDay: input.pricePerDay,
            description: input.description,
            features: input.features,
            imageUrls,
            coverImageUrl: coverUrl,
            galleryImages: galleryUrls,
          })
        : this.authService.addOwnedGarage({
            name: input.name,
            address: formatCanonicalAddress(input.address) || input.address.trim(),
            pricePerHour,
            pricePerDay: input.pricePerDay,
            description: input.description,
            features: input.features,
            imageUrls,
            coverImageUrl: coverUrl,
            galleryImages: galleryUrls,
          });
      if (!saved) {
        const message = 'Não foi possível salvar a garagem.';
        this.ownerGarageError.set(message);
        throw new Error(message);
      }
      this.ownerGarages.set(this.authService.ownedGarages());
      this.usingMockOwnerGarages.set(true);
      return saved;
    }

    this.ownerGarageMutating.set(true);
    let savedGarage: GarageResponse | null = null;

    try {
      const coords = await this.geocodingService.geocodeAddress(input.address.trim());
      if (!coords) {
        const message =
          'Não foi possível encontrar esse endereço no mapa. Informe rua, número e bairro/cidade.';
        this.ownerGarageError.set(message);
        throw new Error(message);
      }

      const formattedAddress = formatCanonicalAddress(input.address) || input.address.trim();
      const requestPayload: GarageRequest = {
        name: input.name.trim(),
        address: formattedAddress,
        latitude: coords.latitude,
        longitude: coords.longitude,
        description: input.description.trim(),
        features: input.features,
        available: input.available,
        pricePerHour: input.pricePerHour,
        pricePerDay: input.pricePerDay,
        coverImageUrl: input.coverFile ? null : (input.existingRemoteCoverUrl ?? null),
        images: input.existingRemoteGalleryUrls ?? [],
      };

      savedGarage = input.editingGarageId
        ? await firstValueFrom(this.updateGarage(input.editingGarageId, requestPayload))
        : await firstValueFrom(this.createGarage(requestPayload));

      let latestGarage = savedGarage;
      this.upsertOwnerGarage(latestGarage);

      try {
        if (input.coverFile) {
          latestGarage = await firstValueFrom(
            this.uploadGarageCoverImage(savedGarage.garageId, input.coverFile),
          );
          this.upsertOwnerGarage(latestGarage);
        }

        for (const removedUrl of input.removedRemoteGalleryUrls ?? []) {
          try {
            latestGarage = await firstValueFrom(
              this.removeGarageGalleryImage(savedGarage.garageId, removedUrl),
            );
            this.upsertOwnerGarage(latestGarage);
          } catch {
            // Ignora se a imagem já tiver sido removida no servidor
          }
        }

        if (input.galleryFiles && input.galleryFiles.length > 0) {
          latestGarage = await firstValueFrom(
            this.uploadGarageGalleryImages(savedGarage.garageId, input.galleryFiles),
          );
          this.upsertOwnerGarage(latestGarage);
        }
      } catch (uploadError: unknown) {
        const message = `Garagem salva, mas houve falha ao enviar uma das imagens: ${this.getOwnerGarageErrorMessage(uploadError)}`;
        this.ownerGarageError.set(message);
        this.loadOwnerGarages(true);
        throw new GarageImageUploadError(message, savedGarage.garageId);
      }

      this.loadOwnerGarages(true);
      this.hasLoadedGarageList = false;
      this.loadAllGarages();
      return this.toUserGarage(latestGarage);
    } catch (error: unknown) {
      if (error instanceof GarageImageUploadError) {
        throw error;
      }
      const message =
        error instanceof Error && !(error instanceof HttpErrorResponse) && error.message
          ? error.message
          : this.getOwnerGarageErrorMessage(error);
      this.ownerGarageError.set(message);
      throw error;
    } finally {
      this.ownerGarageMutating.set(false);
    }
  };

  deleteOwnerGarage = (garageId: string): Observable<void> => {
    this.ownerGarageError.set(null);

    if (this.authService.isMockSession()) {
      this.authService.removeOwnedGarage(garageId);
      this.ownerGarages.set(this.authService.ownedGarages());
      this.usingMockOwnerGarages.set(true);
      return of(void 0);
    }

    this.ownerGarageMutating.set(true);
    return this.deleteGarage(garageId).pipe(
      tap(() => {
        this.ownerGarages.update((list) => list.filter((garage) => garage.id !== garageId));
        this.hasLoadedGarageList = false;
        this.loadAllGarages();
      }),
      catchError((error: unknown) => {
        this.ownerGarageError.set(this.getOwnerGarageErrorMessage(error));
        return throwError(() => error);
      }),
      finalize(() => this.ownerGarageMutating.set(false)),
    );
  };

  private upsertOwnerGarage(response: GarageResponse): void {
    const mapped = this.toUserGarage(response);
    this.ownerGarages.update((list) =>
      list.some((item) => item.id === mapped.id)
        ? list.map((item) => (item.id === mapped.id ? mapped : item))
        : [mapped, ...list],
    );
    this.usingMockOwnerGarages.set(false);
    this.hasLoadedOwnerGarages = true;
  }

  private toUserGarage(response: GarageResponse): UserGarage {
    const coverImageUrl =
      response.coverImageUrl && response.coverImageUrl !== 'string'
        ? response.coverImageUrl
        : null;
    const galleryImages = Array.isArray(response.images)
      ? response.images.filter((url) => Boolean(url) && url !== 'string')
      : [];
    const mergedImages = [
      ...(coverImageUrl ? [coverImageUrl] : []),
      ...galleryImages.filter((url) => url !== coverImageUrl),
    ];
    const primaryImage = mergedImages[0] ?? 'assets/images/png/garage-outdoor.png';

    return {
      id: response.garageId,
      name: response.name ?? 'Garagem sem nome',
      address: response.address ?? '',
      pricePerHour: response.pricePerHour ?? response.price ?? 0,
      pricePerDay: response.pricePerDay ?? null,
      description: response.description ?? '',
      features: Array.isArray(response.features) ? response.features : [],
      latitude: response.latitude,
      longitude: response.longitude,
      monthlyEarnings: 0,
      totalBookings: 0,
      isActive: response.available ?? true,
      imageUrl: primaryImage,
      imageUrls: mergedImages.length > 0 ? mergedImages : [primaryImage],
      coverImageUrl,
      galleryImages,
      isMock: false,
    };
  }

  private getOwnerGarageErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const apiMessage =
        typeof error.error === 'object' &&
        error.error !== null &&
        'message' in error.error &&
        typeof error.error.message === 'string'
          ? error.error.message.trim()
          : '';
      if (apiMessage) {
        return apiMessage;
      }

      switch (error.status) {
        case 400:
          return 'Dados ou imagem da garagem inválidos. Verifique os campos informados.';
        case 401:
          return 'Sessão expirada. Faça login novamente.';
        case 403:
          return 'Você não tem permissão para gerenciar esta garagem.';
        case 404:
          return 'Garagem não encontrada.';
        case 409:
          return 'Esta garagem possui vínculos ativos e não pode ser removida.';
        case 0:
          return 'Não foi possível conectar à API. Verifique sua conexão ou proxy local.';
      }
    }

    return 'Não foi possível concluir a operação da garagem. Tente novamente.';
  }

  private getGarageErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      switch (error.status) {
        case 404:
          return 'Garagem não encontrada';
        case 400:
          return 'Parâmetros de busca inválidos';
        case 0:
        case 500:
          return 'Erro ao carregar garagens. Tente novamente.';
      }
    }

    return 'Erro ao carregar garagens. Tente novamente.';
  }
}
