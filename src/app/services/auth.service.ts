import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { map, Observable, of, tap } from 'rxjs';
import {
  AuthenticatedUser,
  ForgotPasswordRequest,
  LoginRequest,
  LoginResponse,
  ResetPasswordRequest,
  UserRegistrationResponse,
} from '../interfaces/auth.interface';
import {
  UserGarage,
  UserRequest,
  UserResponse,
  UserSettings,
  UserVehicle,
  UserVehicleType,
} from '../interfaces/user.interface';
import { API_BASE_URL } from './api-base-url';

const DEFAULT_USER: UserResponse = {
  id: 'usr-01',
  name: 'Lucas Ferreira',
  email: 'lucas.ferreira@email.com',
  phone: '5511988887777',
  avatarUrl: '',
  balance: 23.5,
  rating: 4.9,
  totalReviews: 400,
  totalBookingsCount: 69,
  cardDisplay: 'Cartão ****** 4812 visa',
  isVerified: true,
};

const INITIAL_VEHICLES: UserVehicle[] = [
  {
    id: 'veh-01',
    model: '2023 Tesla Model Y',
    brand: 'Tesla',
    year: 2023,
    color: 'Branco',
    licensePlate: 'BRA2E19',
    vehicleType: 'suv',
    verificationStatus: 'pending',
    isPrimary: true,
  },
  {
    id: 'veh-02',
    model: '2024 Honda civic',
    brand: 'Honda',
    year: 2024,
    color: 'Preto',
    licensePlate: 'ABC1234',
    vehicleType: 'small-car',
    verificationStatus: 'pending',
    isPrimary: false,
  },
];

const INITIAL_GARAGES: UserGarage[] = [
  {
    id: 'own-gar-01',
    name: 'jude bellingham',
    address: 'inglaterra 2 x 0 argentina',
    pricePerHour: 8.0,
    monthlyEarnings: 846.5,
    totalBookings: 23,
    isActive: true,
    imageUrl: 'assets/images/png/garage-tesla.png',
    imageUrls: ['assets/images/png/garage-tesla.png'],
  },
];

const DARK_MODE_STORAGE_KEY = 'estaciona-ai-dark-mode';
const AUTH_TOKEN_STORAGE_KEY = 'estaciona-ai-auth-token';
const AUTH_EXPIRY_STORAGE_KEY = 'estaciona-ai-auth-expiry';
const AUTH_USER_STORAGE_KEY = 'estaciona-ai-auth-user';
const AUTH_MODE_STORAGE_KEY = 'estaciona-ai-auth-mode';
const AUTH_SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
const MOCK_GOOGLE_USER: AuthenticatedUser = {
  userId: 'mock-google-user',
  name: 'Google Demo User',
  email: 'google.demo@example.com',
};

export const OTP_CODE_LENGTH = 6;
export const RESET_PASSWORD_MIN_LENGTH = 9;
export const RESET_PASSWORD_MAX_LENGTH = 18;

export function normalizeAuthEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function sanitizeOtpCode(value: string): string {
  const cleaned = value.replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '').trim();
  if (!cleaned) {
    return '';
  }

  const standaloneSixDigits = /(?:^|\D)(\d{6})(?=\D|$)/.exec(cleaned);
  if (standaloneSixDigits) {
    return standaloneSixDigits[1];
  }

  const splitThreeByThree = /(?:^|\D)(\d{3})[\s\u00A0\-–—]+(\d{3})(?=\D|$)/.exec(cleaned);
  if (splitThreeByThree) {
    return `${splitThreeByThree[1]}${splitThreeByThree[2]}`;
  }

  const spacedSingleDigits = /(?:^|\D)((?:\d[\s\u00A0]+){5}\d)(?=\D|$)/.exec(cleaned);
  if (spacedSingleDigits) {
    return spacedSingleDigits[1].replace(/\D/g, '');
  }

  return cleaned.replace(/\D/g, '').slice(0, OTP_CODE_LENGTH);
}

function isAuthenticatedUser(value: unknown): value is AuthenticatedUser {
  return (
    typeof value === 'object' &&
    value !== null &&
    'userId' in value &&
    typeof value.userId === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'email' in value &&
    typeof value.email === 'string'
  );
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL).replace(/\/+$/, '');
  private expiryTimeout: ReturnType<typeof setTimeout> | null = null;
  readonly authMode = signal<'api' | 'mock' | null>(null);
  readonly accessToken = signal<string | null>(null);
  readonly sessionExpiresAt = signal<number | null>(null);
  readonly authenticatedUser = signal<AuthenticatedUser | null>(null);
  readonly sessionVersion = signal(0);
  currentUser = signal<UserResponse>(DEFAULT_USER);
  isAuthenticated = computed(() => this.authMode() !== null);
  isMockSession = computed(() => this.authMode() === 'mock');

  vehicles = signal<UserVehicle[]>(INITIAL_VEHICLES);
  ownedGarages = signal<UserGarage[]>(INITIAL_GARAGES);
  settings = signal<UserSettings>({
    darkMode: this.readDarkModePreference(),
    notifications: true,
  });

  primaryVehicle = computed(
    () => this.vehicles().find((vehicle) => vehicle.isPrimary) ?? this.vehicles()[0]
  );

  constructor() {
    this.restoreSession();
  }

  login(credentials: LoginRequest) {
    return this.http
      .post<LoginResponse>(`${this.apiBaseUrl}/auth/login`, credentials)
      .pipe(tap((response) => this.storeSession(response)));
  }

  signInWithMockUser(): void {
    this.clearSession();
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(AUTH_MODE_STORAGE_KEY, 'mock');
      window.localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(MOCK_GOOGLE_USER));
    }
    this.authMode.set('mock');
    this.authenticatedUser.set(MOCK_GOOGLE_USER);
    this.currentUser.set(this.toProfile(MOCK_GOOGLE_USER));
  }

  register(payload: UserRequest) {
    return this.http.post<UserRegistrationResponse>(`${this.apiBaseUrl}/users`, payload);
  }

  forgotPassword(payload: ForgotPasswordRequest): Observable<void> {
    return this.http
      .post(
        `${this.apiBaseUrl}/users/forgot-password`,
        {
          email: normalizeAuthEmail(payload.email),
        },
        { responseType: 'text' },
      )
      .pipe(map(() => void 0));
  }

  resetPassword(payload: ResetPasswordRequest): Observable<void> {
    return this.http
      .patch(
        `${this.apiBaseUrl}/users/reset-password`,
        {
          email: normalizeAuthEmail(payload.email),
          code: sanitizeOtpCode(payload.code),
          newPassword: payload.newPassword,
        },
        { responseType: 'text' },
      )
      .pipe(map(() => void 0));
  }

  logout() {
    if (!this.getValidToken()) {
      this.clearSession();
      return of(void 0);
    }

    return this.http.post<void>(`${this.apiBaseUrl}/auth/logout`, null).pipe(
      tap(() => this.clearSession()),
    );
  }

  hasValidSession(): boolean {
    if (this.isMockSession()) {
      return this.authenticatedUser() !== null;
    }
    return this.getValidToken() !== null;
  }

  getValidToken(): string | null {
    const expiresAt = this.sessionExpiresAt();
    if (!this.accessToken() || !expiresAt || expiresAt <= Date.now()) {
      if (this.accessToken()) {
        this.clearSession();
      }
      return null;
    }
    return this.accessToken();
  }

  clearSession(): void {
    this.cancelExpiryTimer();
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      window.localStorage.removeItem(AUTH_EXPIRY_STORAGE_KEY);
      window.localStorage.removeItem(AUTH_USER_STORAGE_KEY);
      window.localStorage.removeItem(AUTH_MODE_STORAGE_KEY);
    }
    this.authMode.set(null);
    this.accessToken.set(null);
    this.sessionExpiresAt.set(null);
    this.authenticatedUser.set(null);
    this.currentUser.set(DEFAULT_USER);
    this.sessionVersion.update((version) => version + 1);
  }

  syncProfileFromApi = (payload: {
    name?: string | null;
    email?: string | null;
    phone?: string | null;
    avatarUrl?: string | null;
    rating?: number | null;
    totalReviews?: number | null;
  }): void => {
    const cleanName = payload.name?.trim();
    const cleanEmail = payload.email?.trim();
    const cleanPhone = payload.phone?.trim();
    const hasAvatarUrl = payload.avatarUrl !== undefined;
    const cleanAvatar = payload.avatarUrl?.trim() ?? '';

    this.currentUser.update((prev) => ({
      ...prev,
      name: cleanName || prev.name,
      email: cleanEmail || prev.email,
      phone: cleanPhone !== undefined ? cleanPhone : prev.phone,
      avatarUrl: hasAvatarUrl ? cleanAvatar : prev.avatarUrl,
      rating:
        typeof payload.rating === 'number' && Number.isFinite(payload.rating)
          ? payload.rating
          : prev.rating,
      totalReviews:
        typeof payload.totalReviews === 'number' && Number.isFinite(payload.totalReviews)
          ? payload.totalReviews
          : prev.totalReviews,
    }));

    const user = this.authenticatedUser();
    if (user && (cleanName || cleanEmail)) {
      const updatedUser = {
        ...user,
        name: cleanName || user.name,
        email: cleanEmail || user.email,
      };
      this.authenticatedUser.set(updatedUser);
      this.persistAuthenticatedUser(updatedUser);
    }
  };

  updateProfile = (payload: {
    name: string;
    email: string;
    phone: string;
    avatarUrl?: string;
  }): void => {
    const cleanName = payload.name.trim();
    const cleanEmail = payload.email.trim();
    if (!cleanName || !cleanEmail) {
      return;
    }
    this.currentUser.update((prev) => ({
      ...prev,
      name: cleanName,
      email: cleanEmail,
      phone: payload.phone.trim() || prev.phone,
      avatarUrl: payload.avatarUrl?.trim() || prev.avatarUrl,
    }));
    const user = this.authenticatedUser();
    if (user) {
      const updatedUser = { ...user, name: cleanName, email: cleanEmail };
      this.authenticatedUser.set(updatedUser);
      this.persistAuthenticatedUser(updatedUser);
    }
  };

  rechargeWallet = (amount: number): void => {
    if (!Number.isFinite(amount) || amount <= 0) {
      return;
    }
    this.currentUser.update((prev) => ({
      ...prev,
      balance: Number((prev.balance + amount).toFixed(2)),
    }));
  };

  addVehicle = (payload: {
    model: string;
    brand: string;
    year: number;
    color: string;
    licensePlate: string;
    vehicleType: UserVehicleType;
    isPrimary: boolean;
  }): void => {
    const cleanModel = payload.model.trim();
    const cleanBrand = payload.brand.trim();
    const cleanColor = payload.color.trim();
    const cleanPlate = payload.licensePlate.trim().toUpperCase();
    if (!cleanModel || !cleanBrand || !cleanColor || !payload.year || !cleanPlate) {
      return;
    }

    const newVehicle: UserVehicle = {
      id: `veh-${Date.now()}`,
      model: cleanModel,
      brand: cleanBrand,
      year: payload.year,
      color: cleanColor,
      licensePlate: cleanPlate,
      vehicleType: payload.vehicleType,
      verificationStatus: 'pending',
      isPrimary: payload.isPrimary || this.vehicles().length === 0,
    };

    this.vehicles.update((list) => {
      const updated = newVehicle.isPrimary
        ? list.map((item) => ({ ...item, isPrimary: false }))
        : list;
      return [...updated, newVehicle];
    });
  };

  updateVehicle = (
    vehicleId: string,
    payload: Omit<UserVehicle, 'id' | 'verificationStatus'>,
  ): void => {
    const cleanModel = payload.model.trim();
    const cleanBrand = payload.brand.trim();
    const cleanColor = payload.color.trim();
    const cleanPlate = payload.licensePlate.trim().toUpperCase();
    if (!cleanModel || !cleanBrand || !cleanColor || !payload.year || !cleanPlate) {
      return;
    }

    this.vehicles.update((list) => {
      const currentVehicle = list.find((vehicle) => vehicle.id === vehicleId);
      if (!currentVehicle) {
        return list;
      }

      const updatedVehicle: UserVehicle = {
        ...currentVehicle,
        ...payload,
        model: cleanModel,
        brand: cleanBrand,
        color: cleanColor,
        licensePlate: cleanPlate,
        verificationStatus:
          cleanPlate === currentVehicle.licensePlate ? currentVehicle.verificationStatus : 'pending',
      };

      return updatedVehicle.isPrimary
        ? list.map((vehicle) =>
            vehicle.id === vehicleId ? updatedVehicle : { ...vehicle, isPrimary: false },
          )
        : list.map((vehicle) => (vehicle.id === vehicleId ? updatedVehicle : vehicle));
    });
  };

  setPrimaryVehicle = (vehicleId: string): void => {
    this.vehicles.update((list) =>
      list.map((item) => ({
        ...item,
        isPrimary: item.id === vehicleId,
      }))
    );
  };

  removeVehicle = (vehicleId: string): void => {
    this.vehicles.update((vehicles) => {
      const removedPrimary = vehicles.some(
        (vehicle) => vehicle.id === vehicleId && vehicle.isPrimary,
      );
      const remaining = vehicles.filter((vehicle) => vehicle.id !== vehicleId);
      return removedPrimary && remaining.length > 0
        ? remaining.map((vehicle, index) => ({ ...vehicle, isPrimary: index === 0 }))
        : remaining;
    });
  };

  setVehicleVerificationStatus = (
    vehicleId: string,
    verificationStatus: UserVehicle['verificationStatus'],
  ): void => {
    this.vehicles.update((list) =>
      list.map((vehicle) =>
        vehicle.id === vehicleId ? { ...vehicle, verificationStatus } : vehicle,
      ),
    );
  };

  addOwnedGarage = (payload: {
    name: string;
    address: string;
    pricePerHour: number;
    pricePerDay?: number | null;
    description?: string;
    features?: string[];
    imageUrls: string[];
    coverImageUrl?: string | null;
    galleryImages?: string[];
  }): UserGarage | null => {
    const cleanName = payload.name.trim();
    const cleanAddress = payload.address.trim();
    const imageUrls = payload.imageUrls.filter((imageUrl) => imageUrl.trim().length > 0);
    if (!cleanName || !cleanAddress) {
      return null;
    }

    const coverImageUrl = payload.coverImageUrl?.trim() || imageUrls[0] || null;
    const galleryImages =
      payload.galleryImages?.filter((url) => url.trim().length > 0) ??
      imageUrls.filter((url) => url !== coverImageUrl);
    const mergedImages = [
      ...(coverImageUrl ? [coverImageUrl] : []),
      ...galleryImages.filter((url) => url !== coverImageUrl),
    ];
    const fallbackImage = mergedImages[0] ?? 'assets/images/png/garage-outdoor.png';

    const newGarage: UserGarage = {
      id: `own-gar-${Date.now()}`,
      name: cleanName,
      address: cleanAddress,
      pricePerHour: payload.pricePerHour > 0 ? payload.pricePerHour : 10,
      pricePerDay: payload.pricePerDay ?? null,
      description: payload.description?.trim() ?? '',
      features: payload.features ?? [],
      monthlyEarnings: 0,
      totalBookings: 0,
      isActive: true,
      imageUrl: fallbackImage,
      imageUrls: mergedImages.length > 0 ? mergedImages : [fallbackImage],
      coverImageUrl,
      galleryImages,
      isMock: true,
    };

    this.ownedGarages.update((list) => [...list, newGarage]);
    return newGarage;
  };

  updateOwnedGarage = (
    garageId: string,
    payload: {
      name: string;
      address: string;
      pricePerHour: number;
      pricePerDay?: number | null;
      description?: string;
      features?: string[];
      imageUrls: string[];
      coverImageUrl?: string | null;
      galleryImages?: string[];
    },
  ): UserGarage | null => {
    const cleanName = payload.name.trim();
    const cleanAddress = payload.address.trim();
    if (!cleanName || !cleanAddress) {
      return null;
    }

    let updatedGarage: UserGarage | null = null;
    this.ownedGarages.update((list) =>
      list.map((garage) => {
        if (garage.id !== garageId) {
          return garage;
        }
        const imageUrls = payload.imageUrls.filter((url) => url.trim().length > 0);
        const coverImageUrl =
          payload.coverImageUrl !== undefined
            ? payload.coverImageUrl?.trim() || null
            : garage.coverImageUrl ?? garage.imageUrl;
        const galleryImages =
          payload.galleryImages?.filter((url) => url.trim().length > 0) ??
          imageUrls.filter((url) => url !== coverImageUrl);
        const mergedImages = [
          ...(coverImageUrl ? [coverImageUrl] : []),
          ...galleryImages.filter((url) => url !== coverImageUrl),
        ];
        const primaryImage = mergedImages[0] ?? garage.imageUrl;
        updatedGarage = {
          ...garage,
          name: cleanName,
          address: cleanAddress,
          pricePerHour: payload.pricePerHour > 0 ? payload.pricePerHour : garage.pricePerHour,
          pricePerDay: payload.pricePerDay ?? null,
          description: payload.description?.trim() ?? garage.description ?? '',
          features: payload.features ?? garage.features ?? [],
          imageUrl: primaryImage,
          imageUrls: mergedImages.length > 0 ? mergedImages : [primaryImage],
          coverImageUrl,
          galleryImages,
        };
        return updatedGarage;
      }),
    );

    return updatedGarage;
  };

  removeOwnedGarage = (garageId: string): void => {
    this.ownedGarages.update((list) => list.filter((garage) => garage.id !== garageId));
  };

  toggleSetting = (key: keyof UserSettings): void => {
    this.settings.update((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));

    if (key === 'darkMode' && typeof window !== 'undefined') {
      window.localStorage.setItem(DARK_MODE_STORAGE_KEY, String(this.settings().darkMode));
    }
  };

  private readDarkModePreference(): boolean {
    return (
      typeof window !== 'undefined' &&
      window.localStorage.getItem(DARK_MODE_STORAGE_KEY) === 'true'
    );
  }

  private storeSession(response: LoginResponse): void {
    const user: AuthenticatedUser = {
      userId: response.userId,
      name: response.name,
      email: response.email,
    };
    const photoUrl = this.extractPhotoUrl(response);
    const expiresAt = Date.now() + AUTH_SESSION_DURATION_MS;

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, response.token);
      window.localStorage.setItem(AUTH_EXPIRY_STORAGE_KEY, String(expiresAt));
      window.localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(user));
      window.localStorage.setItem(AUTH_MODE_STORAGE_KEY, 'api');
    }

    this.authMode.set('api');
    this.accessToken.set(response.token);
    this.sessionExpiresAt.set(expiresAt);
    this.authenticatedUser.set(user);
    this.currentUser.set(this.toProfile(user, photoUrl));
    this.sessionVersion.update((version) => version + 1);
    this.scheduleExpiry(expiresAt);
  }

  private restoreSession(): void {
    if (typeof window === 'undefined') {
      return;
    }

    const token = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    const expiresAt = Number(window.localStorage.getItem(AUTH_EXPIRY_STORAGE_KEY));
    const serializedUser = window.localStorage.getItem(AUTH_USER_STORAGE_KEY);
    const storedMode = window.localStorage.getItem(AUTH_MODE_STORAGE_KEY);

    if (storedMode === 'mock') {
      const mockUser = serializedUser ? this.parseAuthenticatedUser(serializedUser) : null;
      if (!mockUser) {
        this.clearSession();
        return;
      }
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      window.localStorage.removeItem(AUTH_EXPIRY_STORAGE_KEY);
      this.authMode.set('mock');
      this.authenticatedUser.set(mockUser);
      this.currentUser.set(this.toProfile(mockUser));
      return;
    }

    if (
      (storedMode !== null && storedMode !== 'api') ||
      !token ||
      !Number.isFinite(expiresAt) ||
      expiresAt <= Date.now() ||
      !serializedUser
    ) {
      this.clearSession();
      return;
    }

    const user = this.parseAuthenticatedUser(serializedUser);
    if (!user) {
      this.clearSession();
      return;
    }

    this.authMode.set('api');
    this.accessToken.set(token);
    this.sessionExpiresAt.set(expiresAt);
    this.authenticatedUser.set(user);
    this.currentUser.set(this.toProfile(user));
    this.sessionVersion.update((version) => version + 1);
    this.scheduleExpiry(expiresAt);
  }

  private parseAuthenticatedUser(serializedUser: string): AuthenticatedUser | null {
    let storedUser: unknown;
    try {
      storedUser = JSON.parse(serializedUser);
    } catch (error) {
      if (!(error instanceof SyntaxError)) {
        throw error;
      }
      return null;
    }

    if (
      !isAuthenticatedUser(storedUser) ||
      !storedUser.userId ||
      !storedUser.name ||
      !storedUser.email
    ) {
      return null;
    }
    return storedUser;
  }

  private extractPhotoUrl(value: unknown): string {
    if (
      typeof value === 'object' &&
      value !== null &&
      'photoUrl' in value &&
      typeof value.photoUrl === 'string'
    ) {
      return value.photoUrl.trim();
    }
    return '';
  }

  private toProfile(user: AuthenticatedUser, avatarUrl = ''): UserResponse {
    return {
      ...DEFAULT_USER,
      id: user.userId,
      name: user.name,
      email: user.email,
      avatarUrl: avatarUrl.trim(),
    };
  }

  private persistAuthenticatedUser(user: AuthenticatedUser): void {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(user));
    }
  }

  private scheduleExpiry(expiresAt: number): void {
    this.cancelExpiryTimer();
    this.expiryTimeout = setTimeout(() => this.clearSession(), expiresAt - Date.now());
  }

  private cancelExpiryTimer(): void {
    if (this.expiryTimeout) {
      clearTimeout(this.expiryTimeout);
      this.expiryTimeout = null;
    }
  }
}
