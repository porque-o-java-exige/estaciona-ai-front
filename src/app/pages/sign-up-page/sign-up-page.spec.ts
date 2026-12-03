import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { SignUpPage } from './sign-up-page';

describe('SignUpPage', () => {
  let component: SignUpPage;
  let fixture: ComponentFixture<SignUpPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SignUpPage],
      providers: [provideHttpClient(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(SignUpPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the sign-up page', () => {
    expect(component).toBeTruthy();
  });

  it('rejects passwords outside the API length limits', () => {
    component.form.setValue({
      name: 'Motorista',
      email: 'motorista@email.com',
      password: '12345',
      phoneNumber: '5511999999999',
    });

    component.handleSubmit();

    expect(component.form.controls.password.hasError('minlength')).toBe(true);
    expect(component.isSubmitting()).toBe(false);
  });

  it('starts the mock session from the Google option', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    component.handleGoogleSignUp();

    expect(TestBed.inject(AuthService).isMockSession()).toBe(true);
    expect(navigate).toHaveBeenCalledWith(['/home']);
  });
});

