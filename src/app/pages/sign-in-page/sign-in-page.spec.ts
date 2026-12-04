import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { API_BASE_URL } from '../../services/api-base-url';
import { AuthService } from '../../services/auth.service';
import { UserService } from '../../services/user-service';
import { SignInPage } from './sign-in-page';

describe('SignInPage', () => {
  let component: SignInPage;
  let fixture: ComponentFixture<SignInPage>;
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    window.localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [SignInPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: API_BASE_URL, useValue: '/api' },
      ],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SignInPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    httpTesting.verify();
    window.localStorage.clear();
  });

  it('should create the sign-in page', () => {
    expect(component).toBeTruthy();
  });

  it('marks required credentials as invalid without calling the API', () => {
    component.handleSubmit();

    expect(component.form.controls.email.touched).toBe(true);
    expect(component.form.controls.password.touched).toBe(true);
    expect(component.form.invalid).toBe(true);
  });

  it('loads the current user profile after API login and navigates to /home', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const loadProfileSpy = vi.spyOn(TestBed.inject(UserService), 'loadCurrentUserProfile');

    component.form.setValue({
      email: 'ana@estaciona.ai',
      password: 'password123',
    });

    component.handleSubmit();

    const loginReq = httpTesting.expectOne('/api/auth/login');
    expect(loginReq.request.method).toBe('POST');
    loginReq.flush({
      token: 'jwt-token',
      tokenType: 'Bearer',
      userId: 'usr-api-1',
      name: 'Ana Souza',
      email: 'ana@estaciona.ai',
    });

    expect(loadProfileSpy).toHaveBeenCalledTimes(1);
    httpTesting.expectOne('/api/users/usr-api-1').flush({
      id: 'usr-api-1',
      name: 'Ana Souza',
      email: 'ana@estaciona.ai',
      phoneNumber: '11988887777',
      photoUrl: 'https://blob.example/ana-login.jpg',
    });
    httpTesting.expectOne('/api/drivers/usr-api-1/rating').flush({
      driverId: 'usr-api-1',
      averageRating: 4.9,
      totalReviews: 10,
    });

    expect(TestBed.inject(AuthService).currentUser().avatarUrl).toBe(
      'https://blob.example/ana-login.jpg',
    );
    expect(navigate).toHaveBeenCalledWith(['/home']);
  });

  it('starts the mock session from the Google option without calling the API', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const loadProfileSpy = vi.spyOn(TestBed.inject(UserService), 'loadCurrentUserProfile');

    component.handleGoogleSignIn();

    expect(TestBed.inject(AuthService).isMockSession()).toBe(true);
    expect(loadProfileSpy).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/home']);
  });

  it('links the forgot-password action to /forgot-password', () => {
    const forgotLink = fixture.nativeElement.querySelector('.auth-forgot-link') as HTMLAnchorElement | null;

    expect(forgotLink).not.toBeNull();
    expect(forgotLink?.getAttribute('href')).toBe('/forgot-password');
  });
});

