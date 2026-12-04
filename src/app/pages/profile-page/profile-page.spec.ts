import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { API_BASE_URL } from '../../services/api-base-url';
import { AuthService } from '../../services/auth.service';
import { FeedbackService } from '../../services/feedback.service';
import { ProfilePage } from './profile-page';

describe('ProfilePage', () => {
  let component: ProfilePage;
  let fixture: ComponentFixture<ProfilePage>;
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    window.localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ProfilePage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: API_BASE_URL, useValue: '/api' },
      ],
    }).compileComponents();

    TestBed.inject(AuthService).signInWithMockUser();
    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ProfilePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    httpTesting.verify();
    window.localStorage.clear();
  });

  it('should create and render user profile data without a broken avatar img when avatarUrl is empty', () => {
    expect(component).toBeTruthy();
    expect(component.authService.currentUser().name).toBe('Google Demo User');
    expect(component.authService.currentUser().avatarUrl).toBe('');
    expect(fixture.nativeElement.querySelector('app-footer')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.identity-avatar .avatar-image')).toBeNull();
    expect(
      fixture.nativeElement.querySelector('.identity-avatar .avatar-fallback')?.textContent?.trim(),
    ).toBe('GU');
    expect(fixture.nativeElement.querySelector('.edit-avatar-preview .avatar-image')).toBeNull();
    expect(
      fixture.nativeElement.querySelector('.edit-avatar-preview .avatar-fallback')?.textContent?.trim(),
    ).toBe('GU');
  });

  it('should update the profile photo after selecting an image in a mock session', async () => {
    const file = new File(['avatar'], 'profile.png', { type: 'image/png' });
    const input = document.createElement('input');
    input.type = 'file';
    Object.defineProperty(input, 'files', { value: [file] });
    component.editProfileForm.patchValue({
      name: component.authService.currentUser().name,
      email: component.authService.currentUser().email,
      phone: component.authService.currentUser().phone,
    });

    await component.onAvatarSelected({ target: input } as unknown as Event);

    const avatarUrl = component.editAvatarUrl();
    expect(avatarUrl).toMatch(/^data:image\/png;base64,/);
    expect(component.selectedAvatarFile()).toBe(file);

    component.submitEditProfile();

    expect(component.authService.currentUser().avatarUrl).toBe(avatarUrl);
  });

  it('should reject an optional password outside the 6-18 character range', () => {
    component.editProfileForm.patchValue({
      name: 'Lucas Ferreira',
      email: 'lucas@estaciona.ai',
      phone: '11999998888',
      password: '123',
    });

    component.submitEditProfile();

    expect(component.editFormError()).toBe('A senha deve ter entre 6 e 18 caracteres.');
  });

  it('should recharge wallet balance when submitRecharge is called', () => {
    const initialBalance = component.authService.currentUser().balance;
    component.rechargeAmount.set(25);
    component.submitRecharge();
    expect(component.authService.currentUser().balance).toBe(initialBalance + 25);
    expect(TestBed.inject(FeedbackService).current()?.message).toBe(
      'Carteira recarregada com sucesso.',
    );
  });

  it('should show a required-value error for a recharge below the minimum', () => {
    const initialBalance = component.authService.currentUser().balance;
    component.rechargeAmount.set(0);

    component.submitRecharge();

    expect(component.authService.currentUser().balance).toBe(initialBalance);
    expect(component.rechargeFormError()).toBe(
      'Informe um valor de recarga igual ou superior a R$ 5,00.',
    );
  });
});
