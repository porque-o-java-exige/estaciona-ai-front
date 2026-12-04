import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { API_BASE_URL } from '../../services/api-base-url';
import { FeedbackService } from '../../services/feedback.service';
import { ForgotPasswordPage } from './forgot-password-page';

describe('ForgotPasswordPage', () => {
  let component: ForgotPasswordPage;
  let fixture: ComponentFixture<ForgotPasswordPage>;
  let httpTesting: HttpTestingController;
  let router: Router;
  let feedback: FeedbackService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ForgotPasswordPage],
      providers: [
        { provide: API_BASE_URL, useValue: '/api' },
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ForgotPasswordPage);
    component = fixture.componentInstance;
    httpTesting = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    feedback = TestBed.inject(FeedbackService);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('starts on step 1 and validates required email without calling the API', () => {
    expect(component.step()).toBe(1);

    component.handleSendCode();

    expect(component.emailForm.controls.email.touched).toBe(true);
    expect(component.getEmailError()).toBe('Campo obrigatório');
    expect(component.step()).toBe(1);
  });

  it('sends forgot-password request via API_BASE_URL and moves to step 2', () => {
    component.emailForm.controls.email.setValue('  Driver@Example.com  ');

    component.handleSendCode();

    const req = httpTesting.expectOne('/api/users/forgot-password');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ email: 'driver@example.com' });
    req.flush(null);

    expect(component.step()).toBe(2);
    expect(component.submittedEmail()).toBe('driver@example.com');
    expect(component.formSuccess()).toContain('6 dígitos');
    expect(component.isSubmitting()).toBe(false);
  });

  it('sanitizes the OTP code and validates password length and confirmation match', () => {
    component.step.set(2);
    component.submittedEmail.set('driver@example.com');

    component.resetForm.controls.code.setValue('12a34b5678');
    expect(component.resetForm.controls.code.value).toBe('123456');

    component.resetForm.controls.code.setValue('123');
    component.resetForm.controls.newPassword.setValue('12345678');
    component.resetForm.controls.confirmPassword.setValue('different');
    component.handleResetPassword();

    expect(component.getResetFieldError('code')).toBe('O código deve conter 6 dígitos numéricos');
    expect(component.getResetFieldError('newPassword')).toBe(
      'A nova senha deve ter no mínimo 9 caracteres',
    );
    expect(component.getResetFieldError('confirmPassword')).toBe('As senhas não conferem');

    component.resetForm.controls.newPassword.setValue('1234567890123456789');
    expect(component.getResetFieldError('newPassword')).toBe(
      'A nova senha deve ter no máximo 18 caracteres',
    );
  });

  it('extracts formatted pasted OTP codes and accepts 9-character passwords', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.step.set(2);
    component.submittedEmail.set('driver@example.com');
    component.resetForm.controls.code.setValue('Código: 654-321');
    expect(component.resetForm.controls.code.value).toBe('654321');

    component.resetForm.controls.newPassword.setValue('123456789');
    component.resetForm.controls.confirmPassword.setValue('123456789');
    component.handleResetPassword();

    const req = httpTesting.expectOne('/api/users/reset-password');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({
      email: 'driver@example.com',
      code: '654321',
      newPassword: '123456789',
    });
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(navigate).toHaveBeenCalledWith(['/sign-in']);
  });

  it('resets the password, shows feedback, and navigates to /sign-in on success', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const showSuccess = vi.spyOn(feedback, 'showSuccess');

    component.step.set(2);
    component.submittedEmail.set('driver@example.com');
    component.resetForm.setValue({
      code: '654321',
      newPassword: 'novaSenha123',
      confirmPassword: 'novaSenha123',
    });

    component.handleResetPassword();

    const req = httpTesting.expectOne('/api/users/reset-password');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({
      email: 'driver@example.com',
      code: '654321',
      newPassword: 'novaSenha123',
    });
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(showSuccess).toHaveBeenCalledWith(
      'Senha redefinida com sucesso. Faça login para continuar.',
    );
    expect(navigate).toHaveBeenCalledWith(['/sign-in']);
  });

  it('surfaces error feedback when reset-password returns 400 without navigating', () => {
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.step.set(2);
    component.submittedEmail.set('driver@example.com');
    component.resetForm.setValue({
      code: '000000',
      newPassword: 'novaSenha123',
      confirmPassword: 'novaSenha123',
    });

    component.handleResetPassword();

    const req = httpTesting.expectOne('/api/users/reset-password');
    req.flush(null, { status: 400, statusText: 'Bad Request' });

    expect(component.formError()).toContain('Código inválido ou expirado');
    expect(component.isSubmitting()).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('supports resending the OTP code and returning to the email step', () => {
    component.step.set(2);
    component.submittedEmail.set('driver@example.com');
    component.resetForm.controls.code.setValue('111222');

    component.handleResendCode();

    const resendReq = httpTesting.expectOne('/api/users/forgot-password');
    expect(resendReq.request.method).toBe('POST');
    expect(resendReq.request.body).toEqual({ email: 'driver@example.com' });
    resendReq.flush(null);

    expect(component.formSuccess()).toContain('novo código');
    expect(component.isResending()).toBe(false);

    component.handleBackToEmail();
    expect(component.step()).toBe(1);
    expect(component.resetForm.controls.code.value).toBe('');
  });
});
