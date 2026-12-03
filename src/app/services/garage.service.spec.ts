import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { GarageService } from './garage.service';

describe('GarageService', () => {
  let service: GarageService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(GarageService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    vi.unstubAllGlobals();
  });

  it('loads nearby garages with flat paging parameters and maps the nearby id', () => {
    const position = {
      coords: { latitude: -23.56, longitude: -46.65 },
    } as GeolocationPosition;
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (success: PositionCallback) => success(position),
      },
    });

    service.loadNearbyGarages();

    const request = httpTesting.expectOne(
      (candidate) => candidate.url === 'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages/nearby',
    );
    expect(request.request.method).toBe('GET');
    expect(request.request.params.keys()).toEqual([
      'lat',
      'lng',
      'radius',
      'page',
      'size',
    ]);
    expect(request.request.params.get('lat')).toBe('-23.56');
    expect(request.request.params.get('lng')).toBe('-46.65');
    expect(request.request.params.get('page')).toBe('0');
    expect(request.request.params.get('size')).toBe('50');

    request.flush({
      content: [
        {
          id: 'nearby-garage-id',
          name: 'Garagem próxima',
          address: 'Rua de Teste',
          pricePerHour: 9,
          pricePerDay: 45,
          distanceInKm: 1.25,
        },
      ],
      totalElements: 1,
      totalPages: 1,
      size: 50,
      number: 0,
    });

    expect(service.garages()[0].id).toBe('nearby-garage-id');
    expect(service.garages()[0].distance).toBe('1.25 km');
    expect(service.loading()).toBe(false);
  });

  it('falls back to all garages when geolocation is denied', () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (
          _success: PositionCallback,
          error?: PositionErrorCallback,
        ) => error?.({ code: 1, message: 'denied' } as GeolocationPositionError),
      },
    });

    service.loadNearbyGarages();
    const request = httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages');
    expect(request.request.method).toBe('GET');
    request.flush([
      {
        garageId: 'garage-response-id',
        name: 'Garagem',
        address: 'Rua de Teste',
        pricePerHour: 12,
        pricePerDay: 60,
        features: ['Coberta'],
        images: ['https://example.test/garage.jpg'],
      },
    ]);

    expect(service.garages()[0].id).toBe('garage-response-id');
    expect(service.garages()[0].characteristics).toEqual(['Coberta']);
  });

  it('uses shared mock garages when the API returns no available garages', () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (
          _success: PositionCallback,
          error?: PositionErrorCallback,
        ) => error?.({ code: 1, message: 'denied' } as GeolocationPositionError),
      },
    });

    service.loadNearbyGarages();
    httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages').flush([]);

    expect(service.garages().length).toBeGreaterThan(0);
    expect(service.usingMockGarages()).toBe(true);

    const mockGarage = service.garages()[0];
    service.loadGarageDetails(mockGarage.id);

    expect(service.garageDetails()?.garageId).toBe(mockGarage.id);
    expect(service.selectedGarage()?.id).toBe(mockGarage.id);
    expect(service.garageDetails()?.features).toEqual(
      mockGarage.characteristics,
    );
    expect(service.detailLoading()).toBe(false);
    httpTesting.expectNone(
      `https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages/${mockGarage.id}`,
    );
  });

  it('loads detail, rating and paged reviews in parallel using garageId', () => {
    service.loadGarageDetails('garage-detail-id');

    const detailRequest = httpTesting.expectOne(
      'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages/garage-detail-id',
    );
    const ratingRequest = httpTesting.expectOne(
      'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages/garage-detail-id/rating',
    );
    const reviewsRequest = httpTesting.expectOne(
      (candidate) =>
        candidate.url === 'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages/garage-detail-id/reviews',
    );

    expect(reviewsRequest.request.params.get('page')).toBe('0');
    expect(reviewsRequest.request.params.get('size')).toBe('10');

    detailRequest.flush({
      garageId: 'garage-detail-id',
      name: 'Garagem detalhada',
      address: 'Rua de Teste',
      pricePerHour: 15,
      pricePerDay: 80,
      features: ['Coberta', 'Câmera'],
      coverImageUrl: 'https://example.test/cover.jpg',
      images: ['https://example.test/side.jpg'],
    });
    ratingRequest.flush({
      garageId: 'garage-detail-id',
      averageRating: 4.7,
      totalReviews: 8,
    });
    reviewsRequest.flush({
      content: [
        {
          id: 'review-id',
          garageId: 'garage-detail-id',
          driverName: 'Motorista',
          rating: 5,
          comment: 'Ótima garagem',
        },
      ],
      totalElements: 1,
      totalPages: 1,
      size: 10,
      number: 0,
    });

    expect(service.garageDetails()?.garageId).toBe('garage-detail-id');
    expect(service.selectedGarage()?.id).toBe('garage-detail-id');
    expect(service.selectedGarage()?.characteristics).toEqual(['Coberta', 'Câmera']);
    expect(service.selectedGarage()?.rating).toBe(4.7);
    expect(service.reviews()[0].id).toBe('review-id');
    expect(service.detailLoading()).toBe(false);
  });

  it('maps HTTP 400 from the garage list to a friendly message', () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (
          _success: PositionCallback,
          error?: PositionErrorCallback,
        ) => error?.({ code: 1, message: 'denied' } as GeolocationPositionError),
      },
    });

    service.loadNearbyGarages();
    httpTesting
      .expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages')
      .flush(null, { status: 400, statusText: 'Bad Request' });

    expect(service.errorMessage()).toBe('Parâmetros de busca inválidos');
    expect(service.loading()).toBe(false);
  });

  it('maps garage detail 404 and connection/server errors to friendly messages', () => {
    service.loadGarageDetails('missing-garage');
    const detailRequest = httpTesting.expectOne(
      'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages/missing-garage',
    );
    httpTesting.expectOne(
      'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages/missing-garage/rating',
    );
    httpTesting.expectOne(
      (candidate) =>
        candidate.url === 'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages/missing-garage/reviews',
    );
    detailRequest.flush(null, { status: 404, statusText: 'Not Found' });
    expect(service.detailErrorMessage()).toBe('Garagem não encontrada');

    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (
          _success: PositionCallback,
          error?: PositionErrorCallback,
        ) => error?.({ code: 1, message: 'denied' } as GeolocationPositionError),
      },
    });

    service.loadNearbyGarages();
    httpTesting
      .expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages')
      .flush(null, { status: 500, statusText: 'Server Error' });
    expect(service.errorMessage()).toBe(
      'Erro ao carregar garagens. Tente novamente.',
    );
    expect(service.garages().length).toBeGreaterThan(0);
    expect(service.usingMockGarages()).toBe(true);

    service.loadNearbyGarages();
    httpTesting
      .expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages')
      .flush(null, { status: 0, statusText: 'Unknown Error' });
    expect(service.errorMessage()).toBe(
      'Erro ao carregar garagens. Tente novamente.',
    );
  });

  it('re-searches nearby garages on searchNearbyAt, applies maxPricePerHour filter, and recenters to user', () => {
    const position = {
      coords: { latitude: -23.56, longitude: -46.65 },
    } as GeolocationPosition;
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (success: PositionCallback) => success(position),
      },
    });

    service.loadNearbyGarages();
    httpTesting
      .expectOne(
        (candidate) =>
          candidate.url ===
          'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages/nearby',
      )
      .flush({
        content: [
          {
            id: 'cheap-gar',
            name: 'Garagem Barata',
            address: 'Av. Paulista, 100',
            latitude: -23.561,
            longitude: -46.651,
            pricePerHour: 10,
            pricePerDay: 40,
            available: true,
            distanceInKm: 0.2,
          },
          {
            id: 'expensive-gar',
            name: 'Garagem Cara',
            address: 'Rua Augusta, 200',
            latitude: -23.562,
            longitude: -46.652,
            pricePerHour: 35,
            pricePerDay: 120,
            available: true,
            distanceInKm: 0.3,
          },
        ],
        totalElements: 2,
        totalPages: 1,
        size: 50,
        number: 0,
      });

    expect(service.garages().length).toBe(2);

    service.setMapFilters({
      nearMeOnly: true,
      maxPricePerHour: 15,
      maxRadiusKm: 5,
    });

    const filteredReq = httpTesting.expectOne(
      (candidate) =>
        candidate.url ===
        'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages/nearby',
    );
    expect(filteredReq.request.params.get('radius')).toBe('5');
    filteredReq.flush({
      content: [
        {
          id: 'cheap-gar',
          name: 'Garagem Barata',
          address: 'Av. Paulista, 100',
          latitude: -23.561,
          longitude: -46.651,
          pricePerHour: 10,
          pricePerDay: 40,
          available: true,
          distanceInKm: 0.2,
        },
        {
          id: 'expensive-gar',
          name: 'Garagem Cara',
          address: 'Rua Augusta, 200',
          latitude: -23.562,
          longitude: -46.652,
          pricePerHour: 35,
          pricePerDay: 120,
          available: true,
          distanceInKm: 0.3,
        },
      ],
      totalElements: 2,
      totalPages: 1,
      size: 50,
      number: 0,
    });

    expect(service.filteredGarages().map((g) => g.id)).toEqual(['cheap-gar']);

    service.setSearchedAddress('Rua Augusta', { latitude: -23.555, longitude: -46.66 });
    const addressReq = httpTesting.expectOne(
      (candidate) =>
        candidate.url ===
        'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages/nearby',
    );
    expect(addressReq.request.params.get('lat')).toBe('-23.555');
    addressReq.flush({ content: [], totalElements: 0, totalPages: 0, size: 50, number: 0 });

    service.recenterToUser();
    const recenterReq = httpTesting.expectOne(
      (candidate) =>
        candidate.url ===
        'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages/nearby',
    );
    expect(recenterReq.request.params.get('lat')).toBe('-23.56');
    expect(recenterReq.request.params.get('lng')).toBe('-46.65');
    recenterReq.flush({ content: [], totalElements: 0, totalPages: 0, size: 50, number: 0 });
  });

  it('geocodes an address with Nominatim on searchAddressAndCenter and loads nearby garages', async () => {
    const searchPromise = service.searchAddressAndCenter('Av. Paulista');

    const geocodeReq = httpTesting.expectOne(
      (candidate) => candidate.url === 'https://nominatim.openstreetmap.org/search',
    );
    expect(geocodeReq.request.params.get('q')).toBe('Av. Paulista');
    geocodeReq.flush([{ lat: '-23.5614', lon: '-46.6559' }]);

    const ok = await searchPromise;
    expect(ok).toBe(true);
    expect(service.searchCenter()).toEqual({ latitude: -23.5614, longitude: -46.6559 });
    expect(service.searchedAddressLabel()).toBe('Av. Paulista');

    const nearbyReq = httpTesting.expectOne(
      (candidate) =>
        candidate.url ===
        'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages/nearby',
    );
    expect(nearbyReq.request.params.get('lat')).toBe('-23.5614');
    expect(nearbyReq.request.params.get('lng')).toBe('-46.6559');
    nearbyReq.flush({ content: [], totalElements: 0, totalPages: 0, size: 50, number: 0 });
  });
});
