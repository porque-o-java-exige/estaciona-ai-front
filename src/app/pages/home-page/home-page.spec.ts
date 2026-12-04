import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { API_BASE_URL } from '../../services/api-base-url';
import { AuthService } from '../../services/auth.service';
import { HomePage } from './home-page';

describe('HomePage', () => {
  let component: HomePage;
  let fixture: ComponentFixture<HomePage>;
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    window.localStorage.clear();
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (
          _success: PositionCallback,
          error?: PositionErrorCallback,
        ) => error?.({ code: 1, message: 'denied' } as GeolocationPositionError),
      },
    });
    await TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: API_BASE_URL, useValue: '/api' },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(HomePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    httpTesting.expectOne('/api/garages').flush([
      {
        garageId: 'garage-id',
        name: 'Garagem de teste',
        address: 'Rua de Teste',
      },
    ]);
  });

  afterEach(() => {
    httpTesting.verify();
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('should create and display nearby garages', () => {
    expect(component).toBeTruthy();
    expect(component.garages().length).toBeGreaterThan(0);
  });

  it('loads the authenticated API user profile photo on HomePage initialization', () => {
    const authService = TestBed.inject(AuthService);
    authService.login({ email: 'ana@estaciona.ai', password: 'secret' }).subscribe();
    httpTesting.expectOne('/api/auth/login').flush({
      token: 'jwt-token',
      tokenType: 'Bearer',
      userId: 'usr-home-1',
      name: 'Ana Souza',
      email: 'ana@estaciona.ai',
    });

    const homeFixture = TestBed.createComponent(HomePage);
    homeFixture.detectChanges();

    httpTesting.expectOne('/api/users/usr-home-1').flush({
      id: 'usr-home-1',
      name: 'Ana Souza',
      email: 'ana@estaciona.ai',
      phoneNumber: '11988887777',
      photoUrl: 'https://blob.example/home-avatar.jpg',
    });
    httpTesting.expectOne('/api/drivers/usr-home-1/rating').flush({
      driverId: 'usr-home-1',
      averageRating: 4.9,
      totalReviews: 12,
    });

    expect(homeFixture.componentInstance.user().avatarUrl).toBe(
      'https://blob.example/home-avatar.jpg',
    );
  });

  it('does not fetch API profile when entering HomePage in mock mode', () => {
    TestBed.inject(AuthService).signInWithMockUser();

    const homeFixture = TestBed.createComponent(HomePage);
    homeFixture.detectChanges();

    httpTesting.expectNone('/api/users/mock-google-user');
    expect(homeFixture.componentInstance.user().avatarUrl).toBe('');
  });
});
