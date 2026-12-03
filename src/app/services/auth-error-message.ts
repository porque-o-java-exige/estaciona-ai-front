import { HttpErrorResponse } from '@angular/common/http';

export type AuthAction = 'login' | 'register';

export function getAuthErrorMessage(error: unknown, action: AuthAction): string {
  if (!(error instanceof HttpErrorResponse)) {
    return 'Erro ao conectar com o servidor';
  }

  switch (error.status) {
    case 0:
    case 500:
      return 'Erro ao conectar com o servidor';
    case 400:
      return 'Verifique os dados informados';
    case 401:
    case 403:
      return action === 'login'
        ? 'E-mail ou senha inválidos'
        : 'Não foi possível autenticar. Tente novamente.';
    case 409:
      return action === 'register'
        ? 'E-mail já cadastrado'
        : 'Não foi possível concluir o login. Tente novamente.';
    default:
      return 'Não foi possível concluir a solicitação. Tente novamente.';
  }
}
