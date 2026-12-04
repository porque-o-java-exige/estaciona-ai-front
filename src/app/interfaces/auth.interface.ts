export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  tokenType: string;
  userId: string;
  name: string;
  email: string;
}

export interface AuthenticatedUser {
  userId: string;
  name: string;
  email: string;
}

export interface UserRegistrationResponse {
  id?: string;
  name?: string;
  email?: string;
  phoneNumber?: string;
  photoUrl?: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  email: string;
  code: string;
  newPassword: string;
}
