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

@Component({
  selector: 'app-sign-up-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, Logo, Input, Button],
  templateUrl: './sign-up-page.html',
  styleUrl: './sign-up-page.scss',
})
export class SignUpPage {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly feedback = inject(FeedbackService);

  readonly isSubmitting = signal(false);
  readonly formError = signal('');
  readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(6),
        Validators.maxLength(18),
      ],
    }),
    phoneNumber: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(18)],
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
    this.authService.register(this.form.getRawValue()).subscribe({
      next: () => {
        this.feedback.showSuccess('Cadastro realizado com sucesso.');
        void this.router.navigate(['/sign-in']);
      },
      error: (error: unknown) => {
        this.formError.set(getAuthErrorMessage(error, 'register'));
        this.isSubmitting.set(false);
      },
      complete: () => this.isSubmitting.set(false),
    });
  }

  handleGoogleSignUp(): void {
    this.authService.signInWithMockUser();
    this.feedback.showSuccess('Sessão de demonstração iniciada.');
    void this.router.navigate(['/home']);
  }

  getFieldError(field: 'name' | 'email' | 'password' | 'phoneNumber'): string {
    const control = this.form.controls[field];
    if (!control.touched || !control.errors) {
      return '';
    }
    if (control.hasError('required')) {
      return 'Campo obrigatório';
    }
    if (control.hasError('email')) {
      return 'Digite um e-mail válido';
    }
    if (control.hasError('minlength')) {
      return 'A senha deve ter ao menos 6 caracteres';
    }
    if (control.hasError('maxlength')) {
      return field === 'password'
        ? 'A senha deve ter no máximo 18 caracteres'
        : 'O telefone deve ter no máximo 18 caracteres';
    }
    return '';
  }
}
