import { HttpErrorResponse } from '@angular/common/http';

export type AuthAction = 'login' | 'register' | 'forgot-password' | 'reset-password';

const GENERIC_SPRING_MESSAGES = new Set([
  'bad request',
  'not found',
  'unauthorized',
  'forbidden',
  'internal server error',
  'invalid request content.',
  'invalid request content',
  'no message available',
]);

const KNOWN_VALIDATION_FIELDS = ['newPassword', 'code', 'email', 'password'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isGenericSpringMessage(message: string): boolean {
  const normalized = message.trim().toLowerCase();
  return (
    GENERIC_SPRING_MESSAGES.has(normalized) ||
    normalized.startsWith('validation failed for ')
  );
}

function isDefaultEnglishValidationMessage(message: string): boolean {
  return /^(size must be|length must be|must match|must not be|must be a well-formed|must be between)/i.test(
    message.trim(),
  );
}

function translateFieldValidationMessage(field: string | undefined, rawMessage: string): string {
  const trimmed = rawMessage.trim();
  const normalizedField = field?.trim().toLowerCase() ?? '';

  if (trimmed && !isDefaultEnglishValidationMessage(trimmed)) {
    return trimmed;
  }

  if (
    normalizedField === 'newpassword' ||
    normalizedField === 'password' ||
    /between\s+9\s+and\s+18/i.test(trimmed)
  ) {
    return 'A nova senha deve ter entre 9 e 18 caracteres.';
  }
  if (normalizedField === 'code' || /\^?\[0-9\]\{6\}\$?/.test(trimmed)) {
    return 'O código deve conter 6 dígitos numéricos.';
  }
  if (normalizedField === 'email' || /email/i.test(trimmed)) {
    return 'Informe um e-mail válido.';
  }
  return trimmed;
}

function parseErrorPayload(raw: unknown): unknown {
  if (typeof raw !== 'string') {
    return raw;
  }
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('<')) {
    return null;
  }
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      return JSON.parse(trimmed) as unknown;
    } catch {
      return trimmed;
    }
  }
  return trimmed;
}

function extractFromValidationCollection(collection: unknown): string | null {
  if (Array.isArray(collection)) {
    for (const item of collection) {
      if (typeof item === 'string' && item.trim()) {
        return translateFieldValidationMessage(undefined, item);
      }
      if (isRecord(item)) {
        const field = typeof item['field'] === 'string' ? item['field'] : undefined;
        const rawMsg =
          typeof item['defaultMessage'] === 'string'
            ? item['defaultMessage']
            : typeof item['message'] === 'string'
              ? item['message']
              : '';
        if (rawMsg.trim()) {
          return translateFieldValidationMessage(field, rawMsg);
        }
      }
    }
    return null;
  }

  if (isRecord(collection)) {
    for (const [field, value] of Object.entries(collection)) {
      if (typeof value === 'string' && value.trim()) {
        return translateFieldValidationMessage(field, value);
      }
    }
  }

  return null;
}

function extractValidationError(payload: Record<string, unknown>): string | null {
  const fromErrors = extractFromValidationCollection(payload['errors']);
  if (fromErrors) {
    return fromErrors;
  }

  const fromFieldErrors = extractFromValidationCollection(payload['fieldErrors']);
  if (fromFieldErrors) {
    return fromFieldErrors;
  }

  for (const field of KNOWN_VALIDATION_FIELDS) {
    const value = payload[field];
    if (typeof value === 'string' && value.trim()) {
      return translateFieldValidationMessage(field, value);
    }
  }

  return null;
}

function extractApiMessage(error: HttpErrorResponse): string | null {
  const payload = parseErrorPayload(error.error);
  if (typeof payload === 'string') {
    return isGenericSpringMessage(payload) ? null : payload;
  }

  if (!isRecord(payload)) {
    return null;
  }

  const validationError = extractValidationError(payload);
  if (validationError) {
    return validationError;
  }

  for (const key of ['message', 'detail'] as const) {
    const candidate = payload[key];
    if (typeof candidate === 'string') {
      const trimmed = candidate.trim();
      if (trimmed.length > 0 && !isGenericSpringMessage(trimmed)) {
        return translateFieldValidationMessage(undefined, trimmed);
      }
    }
  }

  return null;
}

export function getAuthErrorMessage(error: unknown, action: AuthAction): string {
  if (!(error instanceof HttpErrorResponse)) {
    return 'Erro ao conectar com o servidor';
  }

  const apiMessage = extractApiMessage(error);

  switch (error.status) {
    case 0:
    case 500:
    case 502:
    case 503:
    case 504:
      return 'Erro ao conectar com o servidor';
    case 400:
      if (action === 'forgot-password') {
        return apiMessage ?? 'Informe um e-mail válido.';
      }
      if (action === 'reset-password') {
        return apiMessage ?? 'Código inválido ou expirado. Solicite um novo código.';
      }
      return 'Verifique os dados informados';
    case 401:
      return action === 'login'
        ? 'E-mail ou senha inválidos'
        : 'Não foi possível autenticar. Tente novamente.';
    case 403:
      if (action === 'login') {
        return 'E-mail ou senha inválidos';
      }
      if (action === 'reset-password') {
        return (
          apiMessage ??
          'Verifique o código de 6 dígitos e use uma nova senha entre 9 e 18 caracteres.'
        );
      }
      if (action === 'forgot-password') {
        return (
          apiMessage ??
          'Não foi possível enviar o código. Verifique o e-mail informado e tente novamente.'
        );
      }
      return 'Não foi possível autenticar. Tente novamente.';
    case 404:
      if (action === 'reset-password') {
        return apiMessage ?? 'E-mail não encontrado ou código expirado.';
      }
      if (action === 'forgot-password') {
        return apiMessage ?? 'E-mail não encontrado.';
      }
      return 'Não foi possível concluir a solicitação. Tente novamente.';
    case 409:
      return action === 'register'
        ? 'E-mail já cadastrado'
        : 'Não foi possível concluir o login. Tente novamente.';
    default:
      return 'Não foi possível concluir a solicitação. Tente novamente.';
  }
}
