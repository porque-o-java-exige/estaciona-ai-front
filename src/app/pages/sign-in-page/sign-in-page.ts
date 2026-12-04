import { Component, inject, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Button } from '../../components/atoms/button/button';
import { Input } from '../../components/atoms/input/input';
import { Logo } from '../../components/atoms/logo/logo';
import { AuthService } from '../../services/auth.service';
import { getAuthErrorMessage } from '../../services/auth-error-message';
import { FeedbackService } from '../../services/feedback.service';
import { UserService } from '../../services/user-service';

@Component({
  selector: 'app-sign-in-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, Logo, Input, Button],
  templateUrl: './sign-in-page.html',
  styleUrl: './sign-in-page.scss',
})
export class SignInPage {
  private readonly authService = inject(AuthService);
  private readonly userService = inject(UserService);
  private readonly router = inject(Router);
  private readonly feedback = inject(FeedbackService);

  readonly isSubmitting = signal(false);
  readonly formError = signal('');
  readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  handleSubmit(): void {
    this.formError.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    if (this.isSubmitting()) {
      return;
    }

    this.isSubmitting.set(true);
    this.authService.login(this.form.getRawValue()).subscribe({
      next: () => {
        this.userService.loadCurrentUserProfile();
        this.feedback.showSuccess('Login realizado com sucesso.');
        void this.router.navigate(['/home']);
      },
      error: (error: unknown) => {
        this.formError.set(getAuthErrorMessage(error, 'login'));
        this.isSubmitting.set(false);
      },
      complete: () => this.isSubmitting.set(false),
    });
  }

  handleGoogleSignIn(): void {
    this.authService.signInWithMockUser();
    this.feedback.showSuccess('Sessão de demonstração iniciada.');
    void this.router.navigate(['/home']);
  }

  getFieldError(field: 'email' | 'password'): string {
    const control = this.form.controls[field];
    if (!control.touched || !control.errors) {
      return '';
    }
    return control.hasError('required')
      ? 'Campo obrigatório'
      : field === 'email'
        ? 'Digite um e-mail válido'
        : '';
  }
}
