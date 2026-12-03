import {
  AfterViewInit,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  NgZone,
  OnDestroy,
  signal,
  ViewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  Coordinates,
  GarageItem,
  GarageSearchFilters,
} from '../../../interfaces';
import { DEFAULT_MAP_FILTERS, GarageService } from '../../../services/garage.service';
import {
  GoogleMapsApi,
  GoogleMapsCircle,
  GoogleMapsMap,
  GoogleMapsMarker,
  GoogleMapsLoaderService,
} from '../../../services/google-maps-loader.service';
import { Image } from '../../atoms/image/image';

const PRICE_OPTIONS: ReadonlyArray<{ label: string; value: number | null }> = [
  { label: 'Qualquer valor', value: null },
  { label: 'Até R$ 10/h', value: 10 },
  { label: 'Até R$ 15/h', value: 15 },
  { label: 'Até R$ 25/h', value: 25 },
  { label: 'Até R$ 40/h', value: 40 },
];

const RADIUS_OPTIONS: readonly number[] = [0.5, 1, 2, 5, 10];
const MAP_IDLE_DEBOUNCE_MS = 2000;

function getZoomForRadiusKm(radiusKm: number): number {
  if (radiusKm <= 0.5) return 16;
  if (radiusKm <= 1) return 15;
  if (radiusKm <= 2) return 14;
  if (radiusKm <= 5) return 13;
  return 12;
}

@Component({
  selector: 'app-garage-map',
  standalone: true,
  imports: [RouterLink, Image],
  templateUrl: './garage-map.html',
  styleUrl: './garage-map.scss',
})
export class GarageMap implements AfterViewInit, OnDestroy {
  private readonly garageService = inject(GarageService);
  private readonly googleMapsLoader = inject(GoogleMapsLoaderService);
  private readonly ngZone = inject(NgZone);

  @ViewChild('mapCanvas') private mapCanvasRef?: ElementRef<HTMLDivElement>;

  readonly garages = this.garageService.homeGarages;
  readonly selectedGarageId = this.garageService.selectedGarageId;
  readonly userLocation = this.garageService.userLocation;
  readonly searchCenter = this.garageService.searchCenter;
  readonly mapFilters = this.garageService.mapFilters;
  readonly hasActiveCustomFilter = this.garageService.hasActiveMapFilters;
  readonly loadingGarages = this.garageService.loading;

  readonly mapReady = signal(false);
  readonly mapFallback = signal(false);

  readonly isFilterModalOpen = signal(false);
  readonly draftFilters = signal<GarageSearchFilters>({ ...DEFAULT_MAP_FILTERS });

  readonly priceOptions = PRICE_OPTIONS;
  readonly radiusOptions = RADIUS_OPTIONS;

  readonly activePinGarage = computed(() => {
    const selectedId = this.selectedGarageId();
    return selectedId ? this.garageService.getGarageById(selectedId) : null;
  });

  private mapsApi: GoogleMapsApi | null = null;
  private mapInstance: GoogleMapsMap | null = null;
  private radiusCircle: GoogleMapsCircle | null = null;
  private userMarker: GoogleMapsMarker | null = null;
  private garageMarkers = new Map<string, GoogleMapsMarker>();

  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private ignoreNextIdle = false;
  private destroyed = false;
  private lastDragCenter: Coordinates | null = null;
  private lastSyncedRadius: number | null = null;

  constructor() {
    effect(() => {
      if (this.googleMapsLoader.authFailed()) {
        this.mapFallback.set(true);
        this.mapReady.set(false);
      }
    });

    effect(() => {
      const ready = this.mapReady();
      const center = this.searchCenter();
      const filters = this.mapFilters();
      const garagesList = this.garages();
      const selectedId = this.selectedGarageId();
      const userCoords = this.userLocation();

      if (!ready || !this.mapInstance || !this.mapsApi || this.mapFallback()) {
        return;
      }

      this.syncCircleAndViewport(center, filters.maxRadiusKm);
      this.syncGarageMarkers(garagesList, selectedId);
      this.syncUserMarker(userCoords);
    });
  }

  async ngAfterViewInit(): Promise<void> {
    const canvas = this.mapCanvasRef?.nativeElement;
    if (!canvas) {
      this.mapFallback.set(true);
      return;
    }

    const maps = await this.googleMapsLoader.load();
    if (this.destroyed) {
      return;
    }

    if (!maps || this.googleMapsLoader.authFailed()) {
      this.mapFallback.set(true);
      return;
    }

    this.mapsApi = maps;
    const initialCenter = this.searchCenter();
    const initialRadius = this.mapFilters().maxRadiusKm;
    this.lastSyncedRadius = initialRadius;

    const map = new maps.Map(canvas, {
      center: { lat: initialCenter.latitude, lng: initialCenter.longitude },
      zoom: getZoomForRadiusKm(initialRadius),
      disableDefaultUI: true,
      zoomControl: true,
      clickableIcons: false,
      gestureHandling: 'greedy',
    });

    this.radiusCircle = new maps.Circle({
      map,
      center: { lat: initialCenter.latitude, lng: initialCenter.longitude },
      radius: initialRadius * 1000,
      strokeColor: '#1D4ED8',
      strokeOpacity: 0.55,
      strokeWeight: 1.5,
      fillColor: '#3B82F6',
      fillOpacity: 0.14,
      clickable: false,
    });

    map.addListener('dragstart', () => {
      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = null;
      }
    });

    map.addListener('click', () => {
      this.ngZone.run(() => {
        this.clearSelection();
      });
    });

    map.addListener('idle', () => {
      if (this.ignoreNextIdle) {
        this.ignoreNextIdle = false;
        return;
      }

      const center = map.getCenter();
      if (!center) {
        return;
      }

      const nextCoords: Coordinates = {
        latitude: center.lat(),
        longitude: center.lng(),
      };

      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer);
      }

      this.debounceTimer = setTimeout(() => {
        this.ngZone.run(() => {
          this.lastDragCenter = nextCoords;
          this.garageService.searchNearbyAt(nextCoords);
        });
      }, MAP_IDLE_DEBOUNCE_MS);
    });

    this.mapInstance = map;
    this.mapReady.set(true);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }
    for (const marker of this.garageMarkers.values()) {
      this.mapsApi?.event.clearInstanceListeners(marker);
      marker.setMap(null);
    }
    this.garageMarkers.clear();
    this.userMarker?.setMap(null);
    this.radiusCircle?.setMap(null);
    if (this.mapInstance) {
      this.mapsApi?.event.clearInstanceListeners(this.mapInstance);
    }
  }

  onSelectGarage = (id: string): void => {
    this.garageService.selectGarage(id);
  };

  clearSelection = (): void => {
    this.garageService.selectGarage(null);
  };

  onRecenterToUser = (): void => {
    this.lastDragCenter = null;
    this.garageService.recenterToUser();
  };

  openFilters = (): void => {
    this.draftFilters.set({ ...this.mapFilters() });
    this.isFilterModalOpen.set(true);
  };

  closeFilters = (): void => {
    this.isFilterModalOpen.set(false);
  };

  toggleDraftNearMe = (): void => {
    this.draftFilters.update((prev) => ({ ...prev, nearMeOnly: !prev.nearMeOnly }));
  };

  setDraftMaxPrice = (value: number | null): void => {
    this.draftFilters.update((prev) => ({ ...prev, maxPricePerHour: value }));
  };

  setDraftRadius = (radiusKm: number): void => {
    this.draftFilters.update((prev) => ({ ...prev, maxRadiusKm: radiusKm }));
  };

  applyFilters = (): void => {
    this.isFilterModalOpen.set(false);
    this.lastDragCenter = null;
    this.garageService.setMapFilters({ ...this.draftFilters() });
  };

  resetFilters = (): void => {
    this.draftFilters.set({ ...DEFAULT_MAP_FILTERS });
    this.isFilterModalOpen.set(false);
    this.lastDragCenter = null;
    this.garageService.resetMapFilters();
  };

  private syncCircleAndViewport(center: Coordinates, radiusKm: number): void {
    if (!this.mapInstance) {
      return;
    }

    const latLng = { lat: center.latitude, lng: center.longitude };
    this.radiusCircle?.setCenter(latLng);
    this.radiusCircle?.setRadius(radiusKm * 1000);

    const cameFromDrag =
      this.lastDragCenter !== null &&
      Math.abs(this.lastDragCenter.latitude - center.latitude) < 0.00001 &&
      Math.abs(this.lastDragCenter.longitude - center.longitude) < 0.00001;

    if (!cameFromDrag) {
      this.ignoreNextIdle = true;
      this.mapInstance.panTo(latLng);
    }

    if (this.lastSyncedRadius !== radiusKm) {
      this.lastSyncedRadius = radiusKm;
      this.ignoreNextIdle = true;
      this.mapInstance.setZoom(getZoomForRadiusKm(radiusKm));
    }
  }

  private syncGarageMarkers(garagesList: GarageItem[], selectedId: string | null): void {
    const maps = this.mapsApi;
    const map = this.mapInstance;
    if (!maps || !map) {
      return;
    }

    const nextIds = new Set(garagesList.map((g) => g.id));
    for (const [id, marker] of this.garageMarkers.entries()) {
      if (!nextIds.has(id)) {
        maps.event.clearInstanceListeners(marker);
        marker.setMap(null);
        this.garageMarkers.delete(id);
      }
    }

    for (const garage of garagesList) {
      if (garage.latitude == null || garage.longitude == null) {
        continue;
      }

      const isSelected = garage.id === selectedId;
      const size = isSelected ? 40 : 32;
      const icon = {
        url: 'assets/icons/png/location-pin-icon.png',
        scaledSize: new maps.Size(size, size),
        anchor: new maps.Point(size / 2, size),
      };
      const position = { lat: garage.latitude, lng: garage.longitude };

      const existing = this.garageMarkers.get(garage.id);
      if (existing) {
        existing.setPosition(position);
        existing.setIcon(icon);
        existing.setZIndex(isSelected ? 10 : 1);
      } else {
        const marker = new maps.Marker({
          map,
          position,
          title: `${garage.name} — R$ ${garage.hourlyPrice}/h`,
          icon,
          zIndex: isSelected ? 10 : 1,
        });
        marker.addListener('click', () => {
          this.ngZone.run(() => this.onSelectGarage(garage.id));
        });
        this.garageMarkers.set(garage.id, marker);
      }
    }
  }

  private syncUserMarker(userCoords: Coordinates | null): void {
    const maps = this.mapsApi;
    const map = this.mapInstance;
    if (!maps || !map) {
      return;
    }

    if (!userCoords) {
      this.userMarker?.setMap(null);
      this.userMarker = null;
      return;
    }

    const position = { lat: userCoords.latitude, lng: userCoords.longitude };
    if (this.userMarker) {
      this.userMarker.setPosition(position);
    } else {
      this.userMarker = new maps.Marker({
        map,
        position,
        title: 'Sua localização',
        clickable: false,
        zIndex: 20,
        icon: {
          path: maps.SymbolPath.CIRCLE,
          scale: 7,
          fillColor: '#1D4ED8',
          fillOpacity: 1,
          strokeColor: '#FFFFFF',
          strokeWeight: 2.5,
        },
      });
    }
  }
}
