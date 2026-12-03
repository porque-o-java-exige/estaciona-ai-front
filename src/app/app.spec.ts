import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    window.localStorage.removeItem('estaciona-ai-dark-mode');
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideRouter([])],
    }).compileComponents();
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
});
