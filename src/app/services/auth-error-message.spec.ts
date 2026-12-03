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
});
