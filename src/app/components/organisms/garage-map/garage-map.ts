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
import * as L from 'leaflet';
import {
  Coordinates,
  GarageItem,
  GarageSearchFilters,
} from '../../../interfaces';
import { DEFAULT_MAP_FILTERS, GarageService } from '../../../services/garage.service';
import { Image } from '../../atoms/image/image';

const PRICE_OPTIONS: ReadonlyArray<{ label: string; value: number | null }> = [
  { label: 'Qualquer valor', value: null },
  { label: 'Até R$ 10/h', value: 10 },
  { label: 'Até R$ 15/h', value: 15 },
  { label: 'Até R$ 25/h', value: 25 },
  { label: 'Até R$ 40/h', value: 40 },
];

const RADIUS_OPTIONS: readonly number[] = [0.5, 1, 2, 5, 10];
export const MAP_IDLE_DEBOUNCE_MS = 1500;

const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function getZoomForRadiusKm(radiusKm: number): number {
  if (radiusKm <= 0.5) return 16;
  if (radiusKm <= 1) return 15;
  if (radiusKm <= 2) return 14;
  if (radiusKm <= 5) return 13;
  return 12;
}

function canRenderLeafletMap(canvas: HTMLElement): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  const userAgent = typeof navigator !== 'undefined' ? (navigator.userAgent ?? '') : '';
  if (!userAgent || /jsdom/i.test(userAgent)) {
    return false;
  }
  return typeof canvas.getBoundingClientRect === 'function';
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

  private mapInstance: L.Map | null = null;
  private radiusCircle: L.Circle | null = null;
  private userMarker: L.CircleMarker | null = null;
  private garageMarkers = new Map<string, L.Marker>();
  private resizeObserver: ResizeObserver | null = null;

  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private ignoreNextMoveEnd = false;
  private destroyed = false;
  private lastDragCenter: Coordinates | null = null;
  private lastSyncedRadius: number | null = null;

  constructor() {
    effect(() => {
      const ready = this.mapReady();
      const center = this.searchCenter();
      const filters = this.mapFilters();
      const garagesList = this.garages();
      const selectedId = this.selectedGarageId();
      const userCoords = this.userLocation();

      if (!ready || !this.mapInstance || this.mapFallback()) {
        return;
      }

      this.syncCircleAndViewport(center, filters.maxRadiusKm);
      this.syncGarageMarkers(garagesList, selectedId);
      this.syncUserMarker(userCoords);
    });
  }

  ngAfterViewInit(): void {
    const canvas = this.mapCanvasRef?.nativeElement;
    if (!canvas || !canRenderLeafletMap(canvas)) {
      this.mapFallback.set(true);
      return;
    }

    const initialCenter = this.searchCenter();
    const initialRadius = this.mapFilters().maxRadiusKm;
    this.lastSyncedRadius = initialRadius;

    const map = L.map(canvas, {
      center: [initialCenter.latitude, initialCenter.longitude],
      zoom: getZoomForRadiusKm(initialRadius),
      zoomControl: false,
      attributionControl: true,
    });

    L.control.zoom({ position: 'topright' }).addTo(map);

    L.tileLayer(OSM_TILE_URL, {
      maxZoom: 19,
      attribution: OSM_TILE_ATTRIBUTION,
    }).addTo(map);

    this.radiusCircle = L.circle([initialCenter.latitude, initialCenter.longitude], {
      radius: initialRadius * 1000,
      color: '#1D4ED8',
      opacity: 0.55,
      weight: 1.5,
      fillColor: '#3B82F6',
      fillOpacity: 0.14,
      interactive: false,
    }).addTo(map);

    map.on('dragstart', () => {
      this.ignoreNextMoveEnd = false;
      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = null;
      }
    });

    map.on('click', () => {
      this.ngZone.run(() => {
        this.clearSelection();
      });
    });

    map.on('moveend', () => {
      if (this.ignoreNextMoveEnd) {
        this.ignoreNextMoveEnd = false;
        return;
      }

      const center = map.getCenter();
      const currentSearchCenter = this.searchCenter();
      if (
        Math.abs(center.lat - currentSearchCenter.latitude) < 0.0001 &&
        Math.abs(center.lng - currentSearchCenter.longitude) < 0.0001
      ) {
        return;
      }

      const nextCoords: Coordinates = {
        latitude: center.lat,
        longitude: center.lng,
      };

      if (this.debounceTimer) {
        clearTimeout(this.debounceTimer);
      }

      this.debounceTimer = setTimeout(() => {
        if (this.destroyed) {
          return;
        }
        this.ngZone.run(() => {
          this.lastDragCenter = nextCoords;
          this.garageService.searchNearbyAt(nextCoords);
        });
      }, MAP_IDLE_DEBOUNCE_MS);
    });

    requestAnimationFrame(() => {
      if (!this.destroyed) {
        this.mapInstance?.invalidateSize();
      }
    });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.mapInstance?.invalidateSize();
      });
      this.resizeObserver.observe(canvas);
    }

    this.mapInstance = map;
    this.mapReady.set(true);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    for (const marker of this.garageMarkers.values()) {
      marker.remove();
    }
    this.garageMarkers.clear();
    this.userMarker?.remove();
    this.userMarker = null;
    this.radiusCircle?.remove();
    this.radiusCircle = null;
    this.mapInstance?.remove();
    this.mapInstance = null;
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

    const latLng: L.LatLngExpression = [center.latitude, center.longitude];
    this.radiusCircle?.setLatLng(latLng);
    this.radiusCircle?.setRadius(radiusKm * 1000);

    const cameFromDrag =
      this.lastDragCenter !== null &&
      Math.abs(this.lastDragCenter.latitude - center.latitude) < 0.00001 &&
      Math.abs(this.lastDragCenter.longitude - center.longitude) < 0.00001;

    const targetZoom = getZoomForRadiusKm(radiusKm);
    const radiusChanged = this.lastSyncedRadius !== radiusKm;
    if (radiusChanged) {
      this.lastSyncedRadius = radiusKm;
    }

    const currentCenter = this.mapInstance.getCenter();
    const currentZoom = this.mapInstance.getZoom();
    const centerChanged =
      !cameFromDrag &&
      (Math.abs(currentCenter.lat - center.latitude) > 0.00001 ||
        Math.abs(currentCenter.lng - center.longitude) > 0.00001);
    const zoomChanged = radiusChanged && currentZoom !== targetZoom;

    if (centerChanged && zoomChanged) {
      this.ignoreNextMoveEnd = true;
      this.mapInstance.setView(latLng, targetZoom, { animate: true });
    } else if (centerChanged) {
      this.ignoreNextMoveEnd = true;
      this.mapInstance.panTo(latLng, { animate: true });
    } else if (zoomChanged) {
      this.ignoreNextMoveEnd = true;
      this.mapInstance.setZoom(targetZoom, { animate: true });
    }
  }

  private syncGarageMarkers(garagesList: GarageItem[], selectedId: string | null): void {
    const map = this.mapInstance;
    if (!map) {
      return;
    }

    const nextIds = new Set(garagesList.map((g) => g.id));
    for (const [id, marker] of this.garageMarkers.entries()) {
      if (!nextIds.has(id)) {
        marker.remove();
        this.garageMarkers.delete(id);
      }
    }

    for (const garage of garagesList) {
      if (garage.latitude == null || garage.longitude == null) {
        continue;
      }

      const isSelected = garage.id === selectedId;
      const size = isSelected ? 40 : 32;
      const icon = L.icon({
        iconUrl: 'assets/icons/png/location-pin-icon.png',
        iconSize: [size, size],
        iconAnchor: [size / 2, size],
      });
      const position: L.LatLngExpression = [garage.latitude, garage.longitude];

      const existing = this.garageMarkers.get(garage.id);
      if (existing) {
        existing.setLatLng(position);
        existing.setIcon(icon);
        existing.setZIndexOffset(isSelected ? 500 : 0);
      } else {
        const marker = L.marker(position, {
          icon,
          title: `${garage.name} — R$ ${garage.hourlyPrice}/h`,
          zIndexOffset: isSelected ? 500 : 0,
        }).addTo(map);
        marker.on('click', (event) => {
          L.DomEvent.stopPropagation(event);
          this.ngZone.run(() => this.onSelectGarage(garage.id));
        });
        this.garageMarkers.set(garage.id, marker);
      }
    }
  }

  private syncUserMarker(userCoords: Coordinates | null): void {
    const map = this.mapInstance;
    if (!map) {
      return;
    }

    if (!userCoords) {
      this.userMarker?.remove();
      this.userMarker = null;
      return;
    }

    const position: L.LatLngExpression = [userCoords.latitude, userCoords.longitude];
    if (this.userMarker) {
      this.userMarker.setLatLng(position);
    } else {
      this.userMarker = L.circleMarker(position, {
        radius: 7,
        color: '#FFFFFF',
        weight: 2.5,
        fillColor: '#1D4ED8',
        fillOpacity: 1,
        interactive: false,
      }).addTo(map);
    }
  }
}
