import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DEFAULT_MAP_FILTERS, GarageService } from '../../../services/garage.service';
import { GarageMap, MAP_IDLE_DEBOUNCE_MS } from './garage-map';

describe('GarageMap', () => {
  let component: GarageMap;
  let fixture: ComponentFixture<GarageMap>;
  let garageService: GarageService;
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GarageMap],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    garageService = TestBed.inject(GarageService);
    httpTesting = TestBed.inject(HttpTestingController);
    garageService.garages.set([
      {
        id: 'gar-1',
        name: 'Garagem Central',
        address: 'Av. Paulista, 900',
        shortSummary: 'Coberta 24h',
        description: 'Vaga segura',
        hourlyPrice: 12,
        dailyPrice: 45,
        remainingSpots: 3,
        availabilityLevel: 'high',
        rating: 4.8,
        reviewsCount: 15,
        distance: '0.4 km',
        imageUrl: 'assets/images/png/garage-tesla.png',
        characteristics: ['Acesso 24/7'],
        ownerName: 'Marcus',
        ownerInitials: 'MK',
        ownerAvatarUrl: 'assets/images/png/chat-francisco-avatar.png',
        mapPin: { top: '40%', left: '45%' },
        latitude: -23.5614,
        longitude: -46.6559,
        distanceInKm: 0.4,
        available: true,
      },
    ]);

    fixture = TestBed.createComponent(GarageMap);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('does not show a garage preview until a pin is selected and allows clearing it', () => {
    expect(component.activePinGarage()).toBeNull();

    component.onSelectGarage(component.garages()[0].id);
    expect(component.activePinGarage()?.id).toBe('gar-1');

    component.clearSelection();
    expect(component.activePinGarage()).toBeNull();
  });

  it('degrades gracefully to fallback mode when running in non-browser jsdom environment', () => {
    expect(component.mapFallback()).toBe(true);
    expect(component.mapReady()).toBe(false);
  });

  it('uses 2 km as default search radius and 1500 ms idle reload debounce', () => {
    expect(DEFAULT_MAP_FILTERS.maxRadiusKm).toBe(2);
    expect(component.mapFilters().maxRadiusKm).toBe(2);
    expect(MAP_IDLE_DEBOUNCE_MS).toBe(1500);
  });

  it('opens the filter modal and triggers a nearby search when applying filters', () => {
    component.openFilters();
    expect(component.isFilterModalOpen()).toBe(true);

    component.setDraftMaxPrice(15);
    component.setDraftRadius(2);
    component.applyFilters();

    expect(component.isFilterModalOpen()).toBe(false);
    const req = httpTesting.expectOne(
      (candidate) =>
        candidate.url ===
        'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages/nearby',
    );
    expect(req.request.params.get('radius')).toBe('2');
    req.flush({ content: [], totalElements: 0, totalPages: 0, size: 50, number: 0 });
  });
});
