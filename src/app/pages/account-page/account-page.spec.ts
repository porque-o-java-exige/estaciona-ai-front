import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AccountPage } from './account-page';
import { AuthService } from '../../services/auth.service';

describe('AccountPage', () => {
  let component: AccountPage;
  let fixture: ComponentFixture<AccountPage>;
  let authService: AuthService;
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AccountPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    authService = TestBed.inject(AuthService);
    authService.signInWithMockUser();
    httpTesting = TestBed.inject(HttpTestingController);

    fixture = TestBed.createComponent(AccountPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    httpTesting.verify();
    authService.clearSession();
  });

  it('should create the page', () => {
    expect(component).toBeTruthy();
  });

  it('renders initials fallback instead of a broken img when avatarUrl is empty', () => {
    authService.currentUser.update((user) => ({
      ...user,
      name: 'Maria Silva',
      avatarUrl: '',
    }));
    fixture.detectChanges();

    const img = fixture.nativeElement.querySelector('img.account-avatar');
    const fallback = fixture.nativeElement.querySelector(
      '.account-avatar-fallback',
    ) as HTMLElement | null;

    expect(img).toBeNull();
    expect(fallback).toBeTruthy();
    expect(fallback?.textContent?.trim()).toBe('MS');
    expect(fallback?.getAttribute('aria-label')).toBe('Maria Silva');
  });

  it('renders the avatar image when avatarUrl is provided', () => {
    authService.currentUser.update((user) => ({
      ...user,
      name: 'Maria Silva',
      avatarUrl: 'https://example.com/maria.jpg',
    }));
    fixture.detectChanges();

    const img = fixture.nativeElement.querySelector(
      'img.account-avatar',
    ) as HTMLImageElement | null;
    const fallback = fixture.nativeElement.querySelector(
      '.account-avatar-fallback',
    );

    expect(img).toBeTruthy();
    expect(img?.getAttribute('src')).toBe('https://example.com/maria.jpg');
    expect(img?.getAttribute('alt')).toBe('Maria Silva');
    expect(fallback).toBeNull();
  });

  it('computes initials cleanly for single-word and empty names', () => {
    expect(component.getUserInitials('Ana')).toBe('AN');
    expect(component.getUserInitials('   ')).toBe('U');
    expect(component.hasAvatar('   ')).toBe(false);
  });

  it('links "Endereços salvos" to /home and has no links pointing to /list', () => {
    const links = Array.from(
      fixture.nativeElement.querySelectorAll('a'),
    ) as HTMLAnchorElement[];
    const savedAddressesLink = links.find((link) =>
      link.textContent?.includes('Endereços salvos'),
    );

    expect(savedAddressesLink).toBeTruthy();
    expect(savedAddressesLink?.getAttribute('href')).toBe('/home');
    expect(links.some((link) => link.getAttribute('href') === '/list')).toBe(
      false,
    );
  });
});
