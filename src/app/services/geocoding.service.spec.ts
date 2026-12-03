import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GeocodingService } from './geocoding.service';

describe('GeocodingService', () => {
  let service: GeocodingService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(GeocodingService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('geocodes an address via Nominatim and parses coordinates', async () => {
    const promise = service.geocodeAddress('Avenida Paulista, São Paulo');

    const req = httpTesting.expectOne(
      (candidate) => candidate.url === 'https://nominatim.openstreetmap.org/search',
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('format')).toBe('json');
    expect(req.request.params.get('countrycodes')).toBe('br');
    expect(req.request.params.get('limit')).toBe('1');
    expect(req.request.params.get('q')).toBe('Avenida Paulista, São Paulo');

    req.flush([
      {
        lat: '-23.561414',
        lon: '-46.655881',
        display_name: 'Avenida Paulista, São Paulo, Brasil',
      },
    ]);

    const coords = await promise;
    expect(coords).toEqual({ latitude: -23.561414, longitude: -46.655881 });
  });

  it('returns null when Nominatim returns an empty array or blank query', async () => {
    expect(await service.geocodeAddress('   ')).toBeNull();

    const promise = service.geocodeAddress('Endereco Inexistente');
    const req = httpTesting.expectOne(
      (candidate) => candidate.url === 'https://nominatim.openstreetmap.org/search',
    );
    req.flush([]);

    expect(await promise).toBeNull();
  });

  it('returns null without throwing when the Nominatim request fails', async () => {
    const promise = service.geocodeAddress('Rua Augusta');
    const req = httpTesting.expectOne(
      (candidate) => candidate.url === 'https://nominatim.openstreetmap.org/search',
    );
    req.flush(null, { status: 503, statusText: 'Service Unavailable' });

    expect(await promise).toBeNull();
  });
});
