import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { GarageListPage } from './garage-list-page';

describe('GarageListPage', () => {
  let component: GarageListPage;
  let fixture: ComponentFixture<GarageListPage>;
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (
          _success: PositionCallback,
          error?: PositionErrorCallback,
        ) => error?.({ code: 1, message: 'denied' } as GeolocationPositionError),
      },
    });
    await TestBed.configureTestingModule({
      imports: [GarageListPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GarageListPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    httpTesting = TestBed.inject(HttpTestingController);
    httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/garages').flush([
      {
        garageId: 'garage-id',
        name: 'Garagem de teste',
        address: 'Rua de Teste',
      },
    ]);
  });

  afterEach(() => {
    httpTesting.verify();
    vi.unstubAllGlobals();
  });

  it('should create and list garages', () => {
    expect(component).toBeTruthy();
    expect(component.garages().length).toBeGreaterThan(0);
  });
});

