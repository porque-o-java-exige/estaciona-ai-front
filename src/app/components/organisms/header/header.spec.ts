import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { AuthService } from '../../../services/auth.service';
import { GarageService } from '../../../services/garage.service';
import { Header } from './header';

describe('Header', () => {
  let component: Header;
  let fixture: ComponentFixture<Header>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Header],
      providers: [provideHttpClient(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Header);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the header organism with direct profile link', () => {
    expect(component).toBeTruthy();
    const profileLink = fixture.nativeElement.querySelector('a.app-header-avatar-card');
    expect(profileLink).toBeTruthy();
    expect(profileLink.getAttribute('href')).toBe('/profile');
  });

  it('should open the notification modal and mark notifications as read', () => {
    expect(component.isNotificationsOpen()).toBe(false);
    expect(component.unreadNotificationsCount()).toBe(2);
    const dialog = fixture.nativeElement.querySelector(
      '.app-header-notif-dialog',
    ) as HTMLDialogElement;
    Object.defineProperty(dialog, 'showModal', {
      value: () => dialog.setAttribute('open', ''),
    });
    component.onNotificationClick();
    fixture.detectChanges();
    expect(component.isNotificationsOpen()).toBe(true);
    expect(dialog.open).toBe(true);
    component.markAllNotificationsAsRead();
    fixture.detectChanges();
    expect(component.unreadNotificationsCount()).toBe(0);
  });

  it('closes the notification modal with its X button', () => {
    const dialog = fixture.nativeElement.querySelector(
      '.app-header-notif-dialog',
    ) as HTMLDialogElement;
    Object.defineProperty(dialog, 'showModal', {
      value: () => dialog.setAttribute('open', ''),
    });
    Object.defineProperty(dialog, 'close', {
      value: () => dialog.removeAttribute('open'),
    });

    component.onNotificationClick();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.app-header-notif-close').click();
    fixture.detectChanges();

    expect(dialog.open).toBe(false);
    expect(component.isNotificationsOpen()).toBe(false);
  });

  it('does not render the removed filter button', () => {
    const filterButton = fixture.nativeElement.querySelector(
      'app-button[variant="filter"], [aria-label="Filtrar vagas"]',
    );
    expect(filterButton).toBeNull();
  });

  it('navigates to /home on search submit when outside /home and links logo to /home', () => {
    const router = TestBed.inject(Router);
    const garageService = TestBed.inject(GarageService);
    const searchSpy = vi
      .spyOn(garageService, 'searchAddressAndCenter')
      .mockResolvedValue(true);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const logoLink = fixture.nativeElement.querySelector('.app-header-brand a');
    expect(logoLink?.getAttribute('href')).toBe('/home');

    component.onSearchChange('Av. Paulista');
    component.onSearchSubmit();

    expect(searchSpy).toHaveBeenCalledWith('Av. Paulista');
    expect(navigateSpy).toHaveBeenCalledWith(['/home']);
  });

  it('renders user initials fallback when avatarUrl is empty', () => {
    const authService = TestBed.inject(AuthService);
    authService.currentUser.update((user) => ({
      ...user,
      name: 'Lucas Ferreira',
      avatarUrl: '',
    }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.app-header-avatar-image')).toBeNull();
    const fallback = fixture.nativeElement.querySelector('.app-header-avatar-fallback');
    expect(fallback?.textContent?.trim()).toBe('LF');
  });

  it('renders avatar image when avatarUrl is set and falls back to initials on load error', () => {
    const authService = TestBed.inject(AuthService);
    authService.currentUser.update((user) => ({
      ...user,
      name: 'Maria Clara Souza',
      avatarUrl: 'https://example.com/avatar.jpg',
    }));
    fixture.detectChanges();

    const image = fixture.nativeElement.querySelector(
      '.app-header-avatar-image',
    ) as HTMLImageElement | null;
    expect(image).toBeTruthy();
    expect(image?.getAttribute('src')).toBe('https://example.com/avatar.jpg');
    expect(image?.getAttribute('alt')).toBe('Maria Clara Souza');

    image?.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.app-header-avatar-image')).toBeNull();
    const fallback = fixture.nativeElement.querySelector('.app-header-avatar-fallback');
    expect(fallback?.textContent?.trim()).toBe('MS');
  });
});
