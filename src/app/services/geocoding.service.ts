import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Coordinates } from '../interfaces';

const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';

interface NominatimSearchResult {
  lat: string;
  lon: string;
  display_name?: string;
}

@Injectable({
  providedIn: 'root',
})
export class GeocodingService {
  private readonly http = inject(HttpClient);

  async geocodeAddress(rawQuery: string): Promise<Coordinates | null> {
    const trimmed = rawQuery.trim();
    if (!trimmed) {
      return null;
    }

    const params = new HttpParams()
      .set('format', 'json')
      .set('countrycodes', 'br')
      .set('limit', '1')
      .set('accept-language', 'pt-BR')
      .set('q', trimmed);

    try {
      const results = await firstValueFrom(
        this.http.get<NominatimSearchResult[]>(NOMINATIM_SEARCH_URL, { params }),
      );
      const first = results?.[0];
      if (!first) {
        return null;
      }

      const latitude = Number(first.lat);
      const longitude = Number(first.lon);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        return null;
      }

      return { latitude, longitude };
    } catch {
      return null;
    }
  }
}
