import { HttpErrorResponse } from '@angular/common/http';
import { getAuthErrorMessage } from './auth-error-message';

describe('getAuthErrorMessage', () => {
  it('maps login and registration statuses to the requested messages', () => {
    expect(getAuthErrorMessage(new HttpErrorResponse({ status: 401 }), 'login')).toBe(
      'E-mail ou senha inválidos',
    );
    expect(getAuthErrorMessage(new HttpErrorResponse({ status: 403 }), 'login')).toBe(
      'E-mail ou senha inválidos',
    );
    expect(getAuthErrorMessage(new HttpErrorResponse({ status: 409 }), 'register')).toBe(
      'E-mail já cadastrado',
    );
    expect(getAuthErrorMessage(new HttpErrorResponse({ status: 400 }), 'register')).toBe(
      'Verifique os dados informados',
    );
    expect(getAuthErrorMessage(new HttpErrorResponse({ status: 500 }), 'login')).toBe(
      'Erro ao conectar com o servidor',
    );
    expect(
      getAuthErrorMessage(new HttpErrorResponse({ status: 0 }), 'register'),
    ).toBe('Erro ao conectar com o servidor');
  });

  it('maps forgot-password and reset-password statuses and backend messages', () => {
    expect(
      getAuthErrorMessage(new HttpErrorResponse({ status: 400 }), 'forgot-password'),
    ).toBe('Informe um e-mail válido.');
    expect(
      getAuthErrorMessage(new HttpErrorResponse({ status: 404 }), 'forgot-password'),
    ).toBe('E-mail não encontrado.');
    expect(
      getAuthErrorMessage(new HttpErrorResponse({ status: 400 }), 'reset-password'),
    ).toBe('Código inválido ou expirado. Solicite um novo código.');
    expect(
      getAuthErrorMessage(new HttpErrorResponse({ status: 404 }), 'reset-password'),
    ).toBe('E-mail não encontrado ou código expirado.');
    expect(
      getAuthErrorMessage(
        new HttpErrorResponse({ status: 400, error: { message: 'Código expirado.' } }),
        'reset-password',
      ),
    ).toBe('Código expirado.');
    expect(
      getAuthErrorMessage(new HttpErrorResponse({ status: 403 }), 'reset-password'),
    ).toBe('Verifique o código de 6 dígitos e use uma nova senha entre 9 e 18 caracteres.');
    expect(
      getAuthErrorMessage(new HttpErrorResponse({ status: 403 }), 'forgot-password'),
    ).toBe('Não foi possível enviar o código. Verifique o e-mail informado e tente novamente.');
  });
});
