import { routes } from './app.routes';
import { authGuard } from './guards/auth.guard';
import { GarageDetailsPage } from './pages/garage-details-page/garage-details-page';
import { HomePage } from './pages/home-page/home-page';

describe('app routes', () => {
  it('redirects /list to /home with full path match', () => {
    const listRoute = routes.find((route) => route.path === 'list');

    expect(listRoute).toEqual({
      path: 'list',
      redirectTo: 'home',
      pathMatch: 'full',
    });
  });

  it('preserves /list/details and /list/:id garage detail routes', () => {
    const detailsRoute = routes.find((route) => route.path === 'list/details');
    const byIdRoute = routes.find((route) => route.path === 'list/:id');
    const homeRoute = routes.find((route) => route.path === 'home');

    expect(detailsRoute?.component).toBe(GarageDetailsPage);
    expect(detailsRoute?.canActivate).toEqual([authGuard]);

    expect(byIdRoute?.component).toBe(GarageDetailsPage);
    expect(byIdRoute?.canActivate).toEqual([authGuard]);

    expect(homeRoute?.component).toBe(HomePage);
    expect(homeRoute?.canActivate).toEqual([authGuard]);
  });
});
