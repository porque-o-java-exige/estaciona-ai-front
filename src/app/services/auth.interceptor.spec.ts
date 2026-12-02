import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  let authService: AuthService;
  let router: Router;

  function authenticateWithApi(): void {
    authService.login({ email: 'driver@example.com', password: 'secret123' }).subscribe();
    httpTesting.expectOne(
      'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/auth/login',
    ).flush({
      token: 'jwt-token',
      tokenType: 'Bearer',
      userId: 'user-123',
      name: 'Motorista',
      email: 'driver@example.com',
    });
  }

  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpTesting.verify();
    authService.clearSession();
  });

  it('adds the bearer token to protected API calls and clears the session on 401', () => {
    authService.login({ email: 'driver@example.com', password: 'secret123' }).subscribe();
    httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/auth/login').flush({
      token: 'jwt-token',
      tokenType: 'Bearer',
      userId: 'user-123',
      name: 'Motorista',
      email: 'driver@example.com',
    });

    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    http.get('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/bookings').subscribe({ error: () => undefined });

    const protectedRequest = httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/bookings');
    expect(protectedRequest.request.headers.get('Authorization')).toBe('Bearer jwt-token');
    protectedRequest.flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(authService.accessToken()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('does not attach the bearer token to public garage reads or end the session on 403', () => {
    authenticateWithApi();
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const baseUrl = 'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net';

    http.get(`${baseUrl}/garages/nearby`).subscribe({ error: () => undefined });
    const nearbyRequest = httpTesting.expectOne(`${baseUrl}/garages/nearby`);
    expect(nearbyRequest.request.headers.has('Authorization')).toBe(false);
    nearbyRequest.flush(null, { status: 403, statusText: 'Forbidden' });

    http.get(`${baseUrl}/garages`).subscribe();
    const garagesRequest = httpTesting.expectOne(`${baseUrl}/garages`);
    expect(garagesRequest.request.headers.has('Authorization')).toBe(false);
    garagesRequest.flush([]);

    expect(authService.accessToken()).toBe('jwt-token');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('does not clear a valid session when a protected API request returns 403', () => {
    authenticateWithApi();
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const baseUrl = 'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net';

    http.get(`${baseUrl}/bookings`).subscribe({ error: () => undefined });
    const protectedRequest = httpTesting.expectOne(`${baseUrl}/bookings`);
    expect(protectedRequest.request.headers.get('Authorization')).toBe('Bearer jwt-token');
    protectedRequest.flush(null, { status: 403, statusText: 'Forbidden' });

    expect(authService.accessToken()).toBe('jwt-token');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('does not send a fake token or clear a mock session after an API 401', () => {
    authService.signInWithMockUser();
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    http.get('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/bookings').subscribe({ error: () => undefined });

    const protectedRequest = httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/bookings');
    expect(protectedRequest.request.headers.has('Authorization')).toBe(false);
    protectedRequest.flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(authService.isAuthenticated()).toBe(true);
    expect(authService.isMockSession()).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
  });
});
