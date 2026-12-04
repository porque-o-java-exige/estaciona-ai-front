import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { API_BASE_URL } from './services/api-base-url';

describe('App', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: API_BASE_URL, useValue: '/api' },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    window.localStorage.clear();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('applies and saves the dark theme preference', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    fixture.componentInstance.authService.toggleSetting('darkMode');
    fixture.detectChanges();

    expect(fixture.nativeElement.getAttribute('data-theme')).toBe('dark');
    expect(window.localStorage.getItem('estaciona-ai-dark-mode')).toBe('true');
  });

  it('restores the saved dark theme on startup', () => {
    window.localStorage.setItem('estaciona-ai-dark-mode', 'true');

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    expect(fixture.nativeElement.getAttribute('data-theme')).toBe('dark');
  });

  it('forces light theme on sign-in and sign-up routes even when dark mode is enabled', () => {
    window.localStorage.setItem('estaciona-ai-dark-mode', 'true');

    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;

    app.currentUrl.set('/sign-in');
    fixture.detectChanges();
    expect(fixture.nativeElement.getAttribute('data-theme')).toBe('light');

    app.currentUrl.set('/sign-up');
    fixture.detectChanges();
    expect(fixture.nativeElement.getAttribute('data-theme')).toBe('light');

    app.currentUrl.set('/home');
    fixture.detectChanges();
    expect(fixture.nativeElement.getAttribute('data-theme')).toBe('dark');
  });

  it('loads the authenticated API user profile photo automatically on session restore', async () => {
    window.localStorage.setItem('estaciona-ai-auth-mode', 'api');
    window.localStorage.setItem('estaciona-ai-auth-token', 'restored-jwt');
    window.localStorage.setItem(
      'estaciona-ai-auth-expiry',
      String(Date.now() + 60 * 60 * 1000),
    );
    window.localStorage.setItem(
      'estaciona-ai-auth-user',
      JSON.stringify({
        userId: 'usr-restored-1',
        name: 'Maria Silva',
        email: 'maria@estaciona.ai',
      }),
    );

    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: API_BASE_URL, useValue: '/api' },
      ],
    }).compileComponents();

    const httpTesting = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    httpTesting.expectOne('/api/users/usr-restored-1').flush({
      id: 'usr-restored-1',
      name: 'Maria Silva',
      email: 'maria@estaciona.ai',
      phoneNumber: '11999998888',
      photoUrl: 'https://blob.example/maria-restored.jpg',
    });
    httpTesting.expectOne('/api/drivers/usr-restored-1/rating').flush({
      driverId: 'usr-restored-1',
      averageRating: 4.9,
      totalReviews: 8,
    });

    expect(fixture.componentInstance.authService.currentUser().avatarUrl).toBe(
      'https://blob.example/maria-restored.jpg',
    );
  });
});
