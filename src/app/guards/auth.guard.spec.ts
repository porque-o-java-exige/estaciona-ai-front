import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { authGuard } from './auth.guard';

@Component({ standalone: true, template: '' })
class GuardTestPage {}

describe('authGuard', () => {
  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideRouter([
          { path: 'login', component: GuardTestPage },
          { path: 'private', component: GuardTestPage, canActivate: [authGuard] },
        ]),
      ],
    });
  });

  it('redirects unauthenticated navigation to the login route', async () => {
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/private');

    expect(router.url).toBe('/login');
  });
});
