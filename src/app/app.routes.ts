import { Routes } from '@angular/router';
import { AccountPage } from './pages/account-page/account-page';
import { BookingPage } from './pages/booking-page/booking-page';
import { ChatPage } from './pages/chat-page/chat-page';
import { ComingSoonPage } from './pages/coming-soon-page/coming-soon-page';
import { ForgotPasswordPage } from './pages/forgot-password-page/forgot-password-page';
import { GarageDetailsPage } from './pages/garage-details-page/garage-details-page';
import { HomePage } from './pages/home-page/home-page';
import { LegalPage } from './pages/legal-page/legal-page';
import { PaymentPage } from './pages/payment-page/payment-page';
import { PaymentHistoryPage } from './pages/payment-history-page/payment-history-page';
import { ProfilePage } from './pages/profile-page/profile-page';
import { SignInPage } from './pages/sign-in-page/sign-in-page';
import { SignUpPage } from './pages/sign-up-page/sign-up-page';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'sign-in', pathMatch: 'full' },
  { path: 'login', component: SignInPage },
  { path: 'sign-in', component: SignInPage },
  { path: 'sign-up', component: SignUpPage },
  { path: 'forgot-password', component: ForgotPasswordPage },
  { path: 'home', component: HomePage, canActivate: [authGuard] },
  { path: 'list', redirectTo: 'home', pathMatch: 'full' },
  { path: 'list/details', component: GarageDetailsPage, canActivate: [authGuard] },
  { path: 'list/:id', component: GarageDetailsPage, canActivate: [authGuard] },
  { path: 'booking', component: BookingPage, canActivate: [authGuard] },
  { path: 'payment', component: PaymentPage, canActivate: [authGuard] },
  { path: 'payment/pix', component: PaymentPage, canActivate: [authGuard] },
  { path: 'payment/history', component: PaymentHistoryPage, canActivate: [authGuard] },
  { path: 'privacy', component: LegalPage, data: { document: 'privacy' } },
  { path: 'terms', component: LegalPage, data: { document: 'terms' } },
  { path: 'cookies', component: LegalPage, data: { document: 'cookies' } },
  { path: 'chat', component: ChatPage, canActivate: [authGuard] },
  { path: 'chat/mensagens', component: ChatPage, canActivate: [authGuard] },
  { path: 'chat/:id', component: ChatPage, canActivate: [authGuard] },
  { path: 'profile/account', component: AccountPage, canActivate: [authGuard] },
  { path: 'profile/coming-soon', component: ComingSoonPage, canActivate: [authGuard] },
  { path: 'profile', component: ProfilePage, canActivate: [authGuard] },
  { path: '**', redirectTo: 'sign-in' },
];