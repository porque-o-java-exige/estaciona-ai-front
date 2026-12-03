import { Injectable, signal } from '@angular/core';
import { environment } from '../../environments/environment';
import { Coordinates, PlaceSuggestion } from '../interfaces';

export interface GoogleMapsLatLngLiteral {
  lat: number;
  lng: number;
}

export interface GoogleMapsLatLng {
  lat(): number;
  lng(): number;
}

export interface GoogleMapsListener {
  remove(): void;
}

export interface GoogleMapsMap {
  setCenter(center: GoogleMapsLatLngLiteral): void;
  panTo(center: GoogleMapsLatLngLiteral): void;
  setZoom(zoom: number): void;
  getCenter(): GoogleMapsLatLng | undefined;
  addListener(eventName: string, handler: () => void): GoogleMapsListener;
}

export interface GoogleMapsCircle {
  setCenter(center: GoogleMapsLatLngLiteral): void;
  setRadius(radius: number): void;
  setMap(map: GoogleMapsMap | null): void;
}

export interface GoogleMapsMarker {
  setPosition(position: GoogleMapsLatLngLiteral): void;
  setIcon(icon: unknown): void;
  setZIndex(zIndex: number): void;
  setMap(map: GoogleMapsMap | null): void;
  addListener(eventName: string, handler: () => void): GoogleMapsListener;
}

export interface GoogleMapsApi {
  Map: new (element: HTMLElement, options: Record<string, unknown>) => GoogleMapsMap;
  Circle: new (options: Record<string, unknown>) => GoogleMapsCircle;
  Marker: new (options: Record<string, unknown>) => GoogleMapsMarker;
  Size: new (width: number, height: number) => unknown;
  Point: new (x: number, y: number) => unknown;
  SymbolPath: {
    CIRCLE: unknown;
  };
  Geocoder: new () => {
    geocode(
      request: Record<string, unknown>,
      callback: (
        results: Array<{ geometry?: { location?: GoogleMapsLatLng } }> | null,
        status: string,
      ) => void,
    ): void;
  };
  event: {
    clearInstanceListeners(instance: unknown): void;
  };
  places?: {
    AutocompleteService: new () => {
      getPlacePredictions(
        request: Record<string, unknown>,
        callback: (
          predictions: Array<{
            place_id: string;
            description: string;
            structured_formatting?: {
              main_text?: string;
              secondary_text?: string;
            };
          }> | null,
          status: string,
        ) => void,
      ): void;
    };
  };
}

interface GoogleWindow extends Window {
  google?: { maps?: GoogleMapsApi };
  gm_authFailure?: () => void;
}

@Injectable({
  providedIn: 'root',
})
export class GoogleMapsLoaderService {
  readonly authFailed = signal(false);

  private loadPromise: Promise<GoogleMapsApi | null> | null = null;

  /**
   * Dynamically loads the Google Maps JavaScript SDK (with Places) once.
   * Returns null in non-browser/test environments or if loading fails.
   */
  load(): Promise<GoogleMapsApi | null> {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return Promise.resolve(null);
    }

    const win = window as GoogleWindow;
    if (win.google?.maps?.Map) {
      return Promise.resolve(win.google.maps);
    }

    const apiKey = environment.googleMapsApiKey;
    const userAgent = typeof navigator !== 'undefined' ? (navigator.userAgent ?? '') : '';
    if (!apiKey || !userAgent || userAgent.includes('jsdom')) {
      return Promise.resolve(null);
    }

    if (this.loadPromise) {
      return this.loadPromise;
    }

    this.loadPromise = new Promise<GoogleMapsApi | null>((resolve) => {
      const previousAuthFailure = win.gm_authFailure;
      win.gm_authFailure = () => {
        this.authFailed.set(true);
        previousAuthFailure?.();
      };

      const existing = document.querySelector<HTMLScriptElement>(
        'script[data-estaciona-gmaps="true"]',
      );
      if (existing) {
        existing.addEventListener('load', () => resolve(win.google?.maps ?? null), { once: true });
        existing.addEventListener('error', () => resolve(null), { once: true });
        return;
      }

      const callbackName = '__estacionaGmapsInit';
      (win as unknown as Record<string, unknown>)[callbackName] = () => {
        resolve(win.google?.maps ?? null);
      };

      const script = document.createElement('script');
      script.dataset['estacionaGmaps'] = 'true';
      script.async = true;
      script.defer = true;
      script.src =
        `https://maps.googleapis.com/maps/api/js` +
        `?key=${encodeURIComponent(apiKey)}` +
        `&libraries=places&language=pt-BR&region=BR&loading=async&callback=${callbackName}`;
      script.onerror = () => resolve(null);
      document.head.appendChild(script);
    });

    return this.loadPromise;
  }

  /**
   * Queries Brazilian address autocomplete suggestions via Google Places JS SDK.
   */
  async getPlaceSuggestions(input: string, bias: Coordinates): Promise<PlaceSuggestion[]> {
    const maps = await this.load();
    const AutocompleteService = maps?.places?.AutocompleteService;
    if (!AutocompleteService || this.authFailed()) {
      return [];
    }

    return new Promise((resolve) => {
      const service = new AutocompleteService();
      service.getPlacePredictions(
        {
          input,
          componentRestrictions: { country: 'br' },
          locationBias: {
            center: { lat: bias.latitude, lng: bias.longitude },
            radius: 15000,
          },
        },
        (predictions, status) => {
          if (status !== 'OK' || !predictions) {
            resolve([]);
            return;
          }

          resolve(
            predictions.slice(0, 4).map((p) => ({
              placeId: p.place_id,
              mainText: p.structured_formatting?.main_text || p.description,
              secondaryText: p.structured_formatting?.secondary_text || '',
              fullDescription: p.description,
            })),
          );
        },
      );
    });
  }

  /**
   * Resolves a Google Place ID to coordinates via Maps JS Geocoder.
   */
  async getPlaceCoordinates(placeId: string): Promise<Coordinates | null> {
    const maps = await this.load();
    if (!maps?.Geocoder || this.authFailed()) {
      return null;
    }

    return new Promise((resolve) => {
      const geocoder = new maps.Geocoder();
      geocoder.geocode({ placeId }, (results, status) => {
        const loc = status === 'OK' ? results?.[0]?.geometry?.location : undefined;
        resolve(loc ? { latitude: loc.lat(), longitude: loc.lng() } : null);
      });
    });
  }

  /**
   * Geocodes a free-text Brazilian address or neighborhood via Maps JS Geocoder.
   */
  async geocodeAddress(address: string): Promise<Coordinates | null> {
    const maps = await this.load();
    if (!maps?.Geocoder || this.authFailed()) {
      return null;
    }

    return new Promise((resolve) => {
      const geocoder = new maps.Geocoder();
      geocoder.geocode({ address, region: 'BR' }, (results, status) => {
        const loc = status === 'OK' ? results?.[0]?.geometry?.location : undefined;
        resolve(loc ? { latitude: loc.lat(), longitude: loc.lng() } : null);
      });
    });
  }
}
