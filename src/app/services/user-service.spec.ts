import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL } from './api-base-url';
import { AuthService } from './auth.service';
import { UserService } from './user-service';

describe('UserService', () => {
  let service: UserService;
  let authService: AuthService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api' },
      ],
    });
    service = TestBed.inject(UserService);
    authService = TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    window.localStorage.clear();
  });

  function authenticateApiUser(): void {
    authService.login({ email: 'ana@estaciona.ai', password: 'secret' }).subscribe();
    const loginReq = httpTesting.expectOne('/api/auth/login');
    loginReq.flush({
      token: 'jwt-token',
      userId: 'usr-api-1',
      name: 'Ana Souza',
      email: 'ana@estaciona.ai',
    });
  }

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('loads user profile and driver rating from API_BASE_URL and syncs AuthService', () => {
    authenticateApiUser();

    service.loadCurrentUserProfile();

    const userReq = httpTesting.expectOne('/api/users/usr-api-1');
    expect(userReq.request.method).toBe('GET');
    userReq.flush({
      id: 'usr-api-1',
      name: 'Ana Carolina',
      email: 'ana@estaciona.ai',
      phoneNumber: '11988887777',
      photoUrl: 'https://blob.example/avatar.jpg',
    });

    const ratingReq = httpTesting.expectOne('/api/drivers/usr-api-1/rating');
    expect(ratingReq.request.method).toBe('GET');
    ratingReq.flush({
      driverId: 'usr-api-1',
      averageRating: 4.9,
      totalReviews: 12,
    });

    expect(authService.currentUser()).toMatchObject({
      name: 'Ana Carolina',
      email: 'ana@estaciona.ai',
      phone: '11988887777',
      avatarUrl: 'https://blob.example/avatar.jpg',
      rating: 4.9,
      totalReviews: 12,
    });
  });

  it('keeps profile data even if GET /drivers/{id}/rating returns 403', () => {
    authenticateApiUser();

    service.loadCurrentUserProfile();

    httpTesting.expectOne('/api/users/usr-api-1').flush({
      id: 'usr-api-1',
      name: 'Ana Carolina',
      email: 'ana@estaciona.ai',
      phoneNumber: '11988887777',
    });
    httpTesting
      .expectOne('/api/drivers/usr-api-1/rating')
      .flush({}, { status: 403, statusText: 'Forbidden' });

    expect(authService.currentUser().name).toBe('Ana Carolina');
    expect(service.driverRating()).toBeNull();
  });

  it('updates profile via PUT /users/{id} with optional password and uploads photo via PATCH /users/{id}/photo without manual Content-Type', async () => {
    authenticateApiUser();
    const photoFile = new File(['avatar-bytes'], 'avatar.png', { type: 'image/png' });

    const savePromise = firstValueFrom(
      service.saveProfile(
        {
          name: 'Ana Atualizada',
          email: 'ana.nova@estaciona.ai',
          phoneNumber: '11977776666',
        },
        { photoFile },
      ),
    );

    const putReq = httpTesting.expectOne('/api/users/usr-api-1');
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual({
      name: 'Ana Atualizada',
      email: 'ana.nova@estaciona.ai',
      phoneNumber: '11977776666',
    });
    expect('password' in putReq.request.body).toBe(false);
    putReq.flush({
      id: 'usr-api-1',
      name: 'Ana Atualizada',
      email: 'ana.nova@estaciona.ai',
      phoneNumber: '11977776666',
      photoUrl: null,
    });

    const photoReq = httpTesting.expectOne('/api/users/usr-api-1/photo');
    expect(photoReq.request.method).toBe('PATCH');
    expect(photoReq.request.headers.has('Content-Type')).toBe(false);
    expect(photoReq.request.body instanceof FormData).toBe(true);
    expect((photoReq.request.body as FormData).get('file')).toBeTruthy();
    photoReq.flush({
      id: 'usr-api-1',
      name: 'Ana Atualizada',
      email: 'ana.nova@estaciona.ai',
      phoneNumber: '11977776666',
      photoUrl: 'https://blob.example/new-avatar.png',
    });

    const result = await savePromise;
    expect(result?.photoUrl).toBe('https://blob.example/new-avatar.png');
    expect(authService.currentUser().avatarUrl).toBe('https://blob.example/new-avatar.png');
  });

  it('updates profile locally without HTTP calls in mock session', async () => {
    authService.signInWithMockUser();

    const result = await firstValueFrom(
      service.saveProfile(
        {
          name: 'Usuário Mock',
          email: 'mock@estaciona.ai',
          phoneNumber: '11900001111',
        },
        { previewAvatarUrl: 'data:image/png;base64,abc' },
      ),
    );

    expect(result).toBeNull();
    expect(authService.currentUser().name).toBe('Usuário Mock');
    expect(authService.currentUser().avatarUrl).toBe('data:image/png;base64,abc');
  });

  it('clears avatarUrl when API returns photoUrl null', () => {
    authenticateApiUser();
    authService.syncProfileFromApi({ avatarUrl: 'https://blob.example/stale.png' });

    service.loadCurrentUserProfile();

    httpTesting.expectOne('/api/users/usr-api-1').flush({
      id: 'usr-api-1',
      name: 'Ana Sem Foto',
      email: 'ana@estaciona.ai',
      phoneNumber: '11988887777',
      photoUrl: null,
    });
    httpTesting.expectOne('/api/drivers/usr-api-1/rating').flush({
      driverId: 'usr-api-1',
      averageRating: 5,
      totalReviews: 1,
    });

    expect(authService.currentUser().avatarUrl).toBe('');
  });

  it('deduplicates calls in the same API session and reloads after logout and re-login', () => {
    authenticateApiUser();

    service.loadCurrentUserProfile();
    service.loadCurrentUserProfile();

    const firstUserReq = httpTesting.expectOne('/api/users/usr-api-1');
    const firstRatingReq = httpTesting.expectOne('/api/drivers/usr-api-1/rating');
    firstUserReq.flush({
      id: 'usr-api-1',
      name: 'Ana Souza',
      email: 'ana@estaciona.ai',
      phoneNumber: '11988887777',
      photoUrl: 'https://blob.example/first.jpg',
    });
    firstRatingReq.flush({
      driverId: 'usr-api-1',
      averageRating: 4.8,
      totalReviews: 4,
    });

    service.loadCurrentUserProfile();
    httpTesting.expectNone('/api/users/usr-api-1');

    authService.clearSession();
    authenticateApiUser();
    service.loadCurrentUserProfile();

    const secondUserReq = httpTesting.expectOne('/api/users/usr-api-1');
    const secondRatingReq = httpTesting.expectOne('/api/drivers/usr-api-1/rating');
    secondUserReq.flush({
      id: 'usr-api-1',
      name: 'Ana Souza',
      email: 'ana@estaciona.ai',
      phoneNumber: '11988887777',
      photoUrl: 'https://blob.example/second.jpg',
    });
    secondRatingReq.flush({
      driverId: 'usr-api-1',
      averageRating: 4.9,
      totalReviews: 5,
    });

    expect(authService.currentUser().avatarUrl).toBe('https://blob.example/second.jpg');
  });

  it('does not call the API in mock session', () => {
    authService.signInWithMockUser();

    service.loadCurrentUserProfile();

    httpTesting.expectNone('/api/users/mock-google-user');
  });
});
