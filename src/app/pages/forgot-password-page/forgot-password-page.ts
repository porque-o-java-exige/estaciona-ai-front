import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Button } from '../../components/atoms/button/button';
import { Input } from '../../components/atoms/input/input';
import { Logo } from '../../components/atoms/logo/logo';
import {
  AuthService,
  normalizeAuthEmail,
  RESET_PASSWORD_MAX_LENGTH,
  RESET_PASSWORD_MIN_LENGTH,
  sanitizeOtpCode,
} from '../../services/auth.service';
import { getAuthErrorMessage } from '../../services/auth-error-message';
import { FeedbackService } from '../../services/feedback.service';

function passwordsMatchValidator(control: AbstractControl): ValidationErrors | null {
  const newPassword = control.get('newPassword')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;
  if (!confirmPassword || newPassword === confirmPassword) {
    return null;
  }
  return { passwordMismatch: true };
}

@Component({
  selector: 'app-forgot-password-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, Logo, Input, Button],
  templateUrl: './forgot-password-page.html',
  styleUrl: './forgot-password-page.scss',
})
export class ForgotPasswordPage {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly feedback = inject(FeedbackService);

  readonly step = signal<1 | 2>(1);
  readonly isSubmitting = signal(false);
  readonly isResending = signal(false);
  readonly formError = signal('');
  readonly formSuccess = signal('');
  readonly submittedEmail = signal('');
  readonly isBusy = computed(() => this.isSubmitting() || this.isResending());

  readonly emailForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
  });

  readonly resetForm = new FormGroup(
    {
      code: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.pattern(/^[0-9]{6}$/)],
      }),
      newPassword: new FormControl('', {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.minLength(RESET_PASSWORD_MIN_LENGTH),
          Validators.maxLength(RESET_PASSWORD_MAX_LENGTH),
        ],
      }),
      confirmPassword: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),
    },
    { validators: passwordsMatchValidator },
  );

  constructor() {
    this.resetForm.controls.code.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((value) => {
        const sanitized = sanitizeOtpCode(value);
        if (sanitized !== value) {
          this.resetForm.controls.code.setValue(sanitized, { emitEvent: false });
        }
      });
  }

  handleSendCode(): void {
    this.formError.set('');
    this.formSuccess.set('');
    const trimmedEmail = this.emailForm.controls.email.value.trim();
    if (trimmedEmail !== this.emailForm.controls.email.value) {
      this.emailForm.controls.email.setValue(trimmedEmail);
    }
    if (this.emailForm.invalid) {
      this.emailForm.markAllAsTouched();
      return;
    }
    if (this.isBusy()) {
      return;
    }

    const email = normalizeAuthEmail(trimmedEmail);
    this.isSubmitting.set(true);

    this.authService.forgotPassword({ email }).subscribe({
      next: () => {
        this.submittedEmail.set(email);
        this.step.set(2);
        this.formSuccess.set(
          'Se o e-mail estiver cadastrado, enviamos um código de 6 dígitos para sua caixa de entrada.',
        );
        this.feedback.showSuccess('Código de verificação enviado.');
        this.isSubmitting.set(false);
      },
      error: (error: unknown) => {
        this.formError.set(getAuthErrorMessage(error, 'forgot-password'));
        this.isSubmitting.set(false);
      },
    });
  }

  handleResendCode(): void {
    this.formError.set('');
    this.formSuccess.set('');
    const email = this.submittedEmail() || normalizeAuthEmail(this.emailForm.controls.email.value);
    if (!email || this.isBusy()) {
      return;
    }

    this.isResending.set(true);
    this.authService.forgotPassword({ email }).subscribe({
      next: () => {
        this.formSuccess.set('Enviamos um novo código de 6 dígitos para o seu e-mail.');
        this.feedback.showSuccess('Novo código enviado.');
        this.isResending.set(false);
      },
      error: (error: unknown) => {
        this.formError.set(getAuthErrorMessage(error, 'forgot-password'));
        this.isResending.set(false);
      },
    });
  }

  handleResetPassword(): void {
    this.formError.set('');
    this.formSuccess.set('');
    if (this.resetForm.invalid) {
      this.resetForm.markAllAsTouched();
      return;
    }
    if (this.isBusy()) {
      return;
    }

    const email = this.submittedEmail() || normalizeAuthEmail(this.emailForm.controls.email.value);
    const { code, newPassword } = this.resetForm.getRawValue();
    this.isSubmitting.set(true);

    this.authService.resetPassword({ email, code, newPassword }).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.feedback.showSuccess('Senha redefinida com sucesso. Faça login para continuar.');
        void this.router.navigate(['/sign-in']);
      },
      error: (error: unknown) => {
        this.formError.set(getAuthErrorMessage(error, 'reset-password'));
        this.isSubmitting.set(false);
      },
    });
  }

  handleBackToEmail(): void {
    if (this.isBusy()) {
      return;
    }
    this.formError.set('');
    this.formSuccess.set('');
    this.resetForm.reset();
    this.step.set(1);
  }

  getEmailError(): string {
    const control = this.emailForm.controls.email;
    if (!control.touched || !control.errors) {
      return '';
    }
    if (control.hasError('required')) {
      return 'Campo obrigatório';
    }
    if (control.hasError('email') || control.hasError('invalidEmail')) {
      return 'Digite um e-mail válido';
    }
    return '';
  }

  getResetFieldError(field: 'code' | 'newPassword' | 'confirmPassword'): string {
    const control = this.resetForm.controls[field];
    if (!control.touched) {
      return '';
    }
    if (control.hasError('required')) {
      return 'Campo obrigatório';
    }
    if (field === 'code' && control.hasError('pattern')) {
      return 'O código deve conter 6 dígitos numéricos';
    }
    if (field === 'newPassword' && control.hasError('minlength')) {
      return `A nova senha deve ter no mínimo ${RESET_PASSWORD_MIN_LENGTH} caracteres`;
    }
    if (field === 'newPassword' && control.hasError('maxlength')) {
      return `A nova senha deve ter no máximo ${RESET_PASSWORD_MAX_LENGTH} caracteres`;
    }
    if (field === 'confirmPassword' && this.resetForm.hasError('passwordMismatch')) {
      return 'As senhas não conferem';
    }
    return '';
  }
}
