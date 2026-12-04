import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { API_BASE_URL } from './api-base-url';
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

  it('does not attach bearer token to public garage detail, reviews, rating, or password reset routes', () => {
    authenticateWithApi();
    const baseUrl = 'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net';

    http.get(`${baseUrl}/garages/garage-1`).subscribe();
    const detailReq = httpTesting.expectOne(`${baseUrl}/garages/garage-1`);
    expect(detailReq.request.headers.has('Authorization')).toBe(false);
    detailReq.flush({});

    http.get(`${baseUrl}/garages/garage-1/rating`).subscribe();
    const ratingReq = httpTesting.expectOne(`${baseUrl}/garages/garage-1/rating`);
    expect(ratingReq.request.headers.has('Authorization')).toBe(false);
    ratingReq.flush({});

    http.get(`${baseUrl}/garages/garage-1/reviews?page=0&size=10`).subscribe();
    const reviewsReq = httpTesting.expectOne(`${baseUrl}/garages/garage-1/reviews?page=0&size=10`);
    expect(reviewsReq.request.headers.has('Authorization')).toBe(false);
    reviewsReq.flush({ content: [] });

    http.post(`${baseUrl}/users/forgot-password`, { email: 'driver@example.com' }).subscribe();
    const forgotReq = httpTesting.expectOne(`${baseUrl}/users/forgot-password`);
    expect(forgotReq.request.headers.has('Authorization')).toBe(false);
    forgotReq.flush(null);

    http.patch(`${baseUrl}/users/reset-password`, {
      email: 'driver@example.com',
      code: '123456',
      newPassword: 'newpassword123',
    }).subscribe();
    const resetReq = httpTesting.expectOne(`${baseUrl}/users/reset-password`);
    expect(resetReq.request.headers.has('Authorization')).toBe(false);
    resetReq.flush(null);
  });

  it('attaches bearer token to /garages/owner and clears session on 401', () => {
    authenticateWithApi();
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const baseUrl = 'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net';

    http.get(`${baseUrl}/garages/owner`).subscribe({ error: () => undefined });
    const ownerReq = httpTesting.expectOne(`${baseUrl}/garages/owner`);
    expect(ownerReq.request.headers.get('Authorization')).toBe('Bearer jwt-token');
    ownerReq.flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(authService.accessToken()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('does not clear session on 401 from public forgot-password or reset-password routes', () => {
    authenticateWithApi();
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const baseUrl = 'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net';

    http.post(`${baseUrl}/users/forgot-password`, { email: 'driver@example.com' }).subscribe({
      error: () => undefined,
    });
    const forgotReq = httpTesting.expectOne(`${baseUrl}/users/forgot-password`);
    expect(forgotReq.request.headers.has('Authorization')).toBe(false);
    forgotReq.flush(null, { status: 401, statusText: 'Unauthorized' });

    http
      .patch(`${baseUrl}/users/reset-password`, {
        email: 'driver@example.com',
        code: '123456',
        newPassword: 'newpassword123',
      })
      .subscribe({ error: () => undefined });
    const resetReq = httpTesting.expectOne(`${baseUrl}/users/reset-password`);
    expect(resetReq.request.headers.has('Authorization')).toBe(false);
    resetReq.flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(authService.accessToken()).toBe('jwt-token');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('attaches bearer token to booking and payment endpoints on absolute API base URL', () => {
    authenticateWithApi();
    const baseUrl = 'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net';

    http.post(`${baseUrl}/bookings`, {}).subscribe();
    const createBookingReq = httpTesting.expectOne(`${baseUrl}/bookings`);
    expect(createBookingReq.request.headers.get('Authorization')).toBe('Bearer jwt-token');
    createBookingReq.flush({});

    http.patch(`${baseUrl}/bookings/booking-1/cancel`, null).subscribe();
    const cancelBookingReq = httpTesting.expectOne(`${baseUrl}/bookings/booking-1/cancel`);
    expect(cancelBookingReq.request.headers.get('Authorization')).toBe('Bearer jwt-token');
    cancelBookingReq.flush({});

    http.post(`${baseUrl}/payments`, {}).subscribe();
    const createPaymentReq = httpTesting.expectOne(`${baseUrl}/payments`);
    expect(createPaymentReq.request.headers.get('Authorization')).toBe('Bearer jwt-token');
    createPaymentReq.flush({});

    http.get(`${baseUrl}/payments/pay-1`).subscribe();
    const getPaymentReq = httpTesting.expectOne(`${baseUrl}/payments/pay-1`);
    expect(getPaymentReq.request.headers.get('Authorization')).toBe('Bearer jwt-token');
    getPaymentReq.flush({});

    http.post(`${baseUrl}/payments/pay-1/simulate-approval`, null).subscribe();
    const simulateReq = httpTesting.expectOne(`${baseUrl}/payments/pay-1/simulate-approval`);
    expect(simulateReq.request.headers.get('Authorization')).toBe('Bearer jwt-token');
    simulateReq.flush({});
  });
});

describe('authInterceptor with relative /api proxy base URL', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  let authService: AuthService;

  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        { provide: API_BASE_URL, useValue: '/api' },
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
    authService = TestBed.inject(AuthService);
  });

  afterEach(() => {
    httpTesting.verify();
    authService.clearSession();
  });

  it('skips bearer on public routes and attaches bearer on protected routes with /api prefix', () => {
    authService.login({ email: 'driver@example.com', password: 'secret123' }).subscribe();
    const loginReq = httpTesting.expectOne('/api/auth/login');
    expect(loginReq.request.headers.has('Authorization')).toBe(false);
    loginReq.flush({
      token: 'dev-jwt',
      tokenType: 'Bearer',
      userId: 'user-123',
      name: 'Motorista',
      email: 'driver@example.com',
    });

    http.get('/api/garages/nearby?lat=-23.56&lng=-46.65').subscribe();
    const nearbyReq = httpTesting.expectOne('/api/garages/nearby?lat=-23.56&lng=-46.65');
    expect(nearbyReq.request.headers.has('Authorization')).toBe(false);
    nearbyReq.flush({ content: [] });

    http.get('/api/bookings').subscribe();
    const bookingsReq = httpTesting.expectOne('/api/bookings');
    expect(bookingsReq.request.headers.get('Authorization')).toBe('Bearer dev-jwt');
    bookingsReq.flush([]);

    http.post('/api/payments', {}).subscribe();
    const paymentsReq = httpTesting.expectOne('/api/payments');
    expect(paymentsReq.request.headers.get('Authorization')).toBe('Bearer dev-jwt');
    paymentsReq.flush({});

    http.post('/api/payments/pay-1/simulate-approval', null).subscribe();
    const simulateReq = httpTesting.expectOne('/api/payments/pay-1/simulate-approval');
    expect(simulateReq.request.headers.get('Authorization')).toBe('Bearer dev-jwt');
    simulateReq.flush({});

    http.post('/api/users/forgot-password', { email: 'driver@example.com' }).subscribe({
      error: () => undefined,
    });
    const forgotReq = httpTesting.expectOne('/api/users/forgot-password');
    expect(forgotReq.request.headers.has('Authorization')).toBe(false);
    forgotReq.flush(null, { status: 401, statusText: 'Unauthorized' });

    http
      .patch('/api/users/reset-password', {
        email: 'driver@example.com',
        code: '123456',
        newPassword: 'newpassword123',
      })
      .subscribe({ error: () => undefined });
    const resetReq = httpTesting.expectOne('/api/users/reset-password');
    expect(resetReq.request.headers.has('Authorization')).toBe(false);
    resetReq.flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(authService.accessToken()).toBe('dev-jwt');
  });
});
