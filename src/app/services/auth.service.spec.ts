import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from './api-base-url';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    service.clearSession();
  });

  it('sends login credentials and persists the JWT session for seven days', () => {
    const request = { email: 'driver@example.com', password: 'secret123' };
    const startedAt = Date.now();
    let completed = false;

    service.login(request).subscribe(() => {
      completed = true;
    });

    const loginRequest = httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/auth/login');
    expect(loginRequest.request.method).toBe('POST');
    expect(loginRequest.request.body).toEqual(request);
    loginRequest.flush({
      token: 'jwt-token',
      tokenType: 'Bearer',
      userId: 'user-123',
      name: 'Motorista',
      email: request.email,
    });

    expect(completed).toBe(true);
    expect(service.accessToken()).toBe('jwt-token');
    expect(service.authenticatedUser()).toEqual({
      userId: 'user-123',
      name: 'Motorista',
      email: request.email,
    });
    expect(window.localStorage.getItem('estaciona-ai-auth-token')).toBe('jwt-token');
    expect(Number(window.localStorage.getItem('estaciona-ai-auth-expiry'))).toBeGreaterThanOrEqual(
      startedAt + 7 * 24 * 60 * 60 * 1000,
    );
  });

  it('sends the API registration DTO and clears the local session after logout', () => {
    const registration = {
      name: 'Motorista',
      email: 'driver@example.com',
      password: 'secret123',
      phoneNumber: '5511999999999',
    };

    service.register(registration).subscribe();
    const registrationRequest = httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/users');
    expect(registrationRequest.request.method).toBe('POST');
    expect(registrationRequest.request.body).toEqual(registration);
    registrationRequest.flush({
      id: 'user-123',
      name: registration.name,
      email: registration.email,
      phoneNumber: registration.phoneNumber,
    });

    service.login({
      email: registration.email,
      password: registration.password,
    }).subscribe();
    httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/auth/login').flush({
      token: 'jwt-token',
      tokenType: 'Bearer',
      userId: 'user-123',
      name: registration.name,
      email: registration.email,
    });

    service.logout().subscribe();
    const logoutRequest = httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/auth/logout');
    expect(logoutRequest.request.method).toBe('POST');
    expect(logoutRequest.request.body).toBeNull();
    logoutRequest.flush(null);

    expect(service.accessToken()).toBeNull();
    expect(service.authenticatedUser()).toBeNull();
    expect(window.localStorage.getItem('estaciona-ai-auth-token')).toBeNull();
  });

  it('creates a persistent mock session without a bearer token', () => {
    service.signInWithMockUser();

    expect(service.authMode()).toBe('mock');
    expect(service.hasValidSession()).toBe(true);
    expect(service.authenticatedUser()).toEqual({
      userId: 'mock-google-user',
      name: 'Google Demo User',
      email: 'google.demo@example.com',
    });
    expect(service.accessToken()).toBeNull();
    expect(window.localStorage.getItem('estaciona-ai-auth-mode')).toBe('mock');
    expect(window.localStorage.getItem('estaciona-ai-auth-user')).toContain(
      'google.demo@example.com',
    );
    expect(window.localStorage.getItem('estaciona-ai-auth-token')).toBeNull();
  });

  it('restores the mock session from localStorage', () => {
    service.signInWithMockUser();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);

    expect(service.isMockSession()).toBe(true);
    expect(service.hasValidSession()).toBe(true);
    expect(service.currentUser().name).toBe('Google Demo User');
    expect(service.accessToken()).toBeNull();
  });

  it('sends forgot-password and reset-password payloads normalized via API_BASE_URL', () => {
    service.forgotPassword({ email: '  Driver@Example.com  ' }).subscribe();
    const forgotReq = httpTesting.expectOne(
      'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/users/forgot-password',
    );
    expect(forgotReq.request.method).toBe('POST');
    expect(forgotReq.request.body).toEqual({ email: 'driver@example.com' });
    forgotReq.flush(null);

    service
      .resetPassword({
        email: '  Driver@Example.com ',
        code: ' 123456 ',
        newPassword: 'novaSenha123',
      })
      .subscribe();
    const resetReq = httpTesting.expectOne(
      'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/users/reset-password',
    );
    expect(resetReq.request.method).toBe('PATCH');
    expect(resetReq.request.body).toEqual({
      email: 'driver@example.com',
      code: '123456',
      newPassword: 'novaSenha123',
    });
    resetReq.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('uses relative /api base URL for forgot/reset password when configured for dev proxy', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: API_BASE_URL, useValue: '/api' },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);

    service.forgotPassword({ email: 'driver@example.com' }).subscribe();
    const forgotReq = httpTesting.expectOne('/api/users/forgot-password');
    expect(forgotReq.request.method).toBe('POST');
    forgotReq.flush(null);

    service
      .resetPassword({
        email: 'driver@example.com',
        code: '654321',
        newPassword: 'novaSenha123',
      })
      .subscribe();
    const resetReq = httpTesting.expectOne('/api/users/reset-password');
    expect(resetReq.request.method).toBe('PATCH');
    resetReq.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('starts without a mocked avatar photo and maps photoUrl when returned by login', () => {
    expect(service.currentUser().avatarUrl).toBe('');

    service.login({ email: 'driver@example.com', password: 'secret123' }).subscribe();
    httpTesting
      .expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/auth/login')
      .flush({
        token: 'jwt-token',
        tokenType: 'Bearer',
        userId: 'user-123',
        name: 'Motorista',
        email: 'driver@example.com',
        photoUrl: 'https://blob.example/login-avatar.png',
      });

    expect(service.currentUser().avatarUrl).toBe('https://blob.example/login-avatar.png');
  });

  it('clears avatarUrl cleanly when syncProfileFromApi receives null or empty photoUrl', () => {
    service.syncProfileFromApi({
      avatarUrl: 'https://blob.example/existing.png',
    });
    expect(service.currentUser().avatarUrl).toBe('https://blob.example/existing.png');

    service.syncProfileFromApi({
      name: 'Sem Foto',
      avatarUrl: null,
    });
    expect(service.currentUser().name).toBe('Sem Foto');
    expect(service.currentUser().avatarUrl).toBe('');

    service.syncProfileFromApi({
      avatarUrl: 'https://blob.example/restored.png',
    });
    service.syncProfileFromApi({
      name: 'Mantém Foto',
    });
    expect(service.currentUser().avatarUrl).toBe('https://blob.example/restored.png');
  });
});
