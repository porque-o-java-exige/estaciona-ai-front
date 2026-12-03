export interface UserRequest {
  name: string;
  email: string;
  password: string;
  phoneNumber: string;
}

export interface UpdateUserRequest {
  name: string;
  email: string;
  phoneNumber: string;
  password?: string;
}

export interface ApiUserResponse {
  id: string;
  name: string;
  email: string;
  phoneNumber?: string | null;
  photoUrl?: string | null;
}

export interface DriverRatingSummary {
  driverId: string;
  averageRating: number;
  totalReviews: number;
}

export type UserVehicleType = 'small-car' | 'suv' | 'motorcycle' | 'van';

export type VehicleVerificationStatus = 'pending' | 'verified' | 'rejected';

export interface UserVehicle {
  id: string;
  model: string;
  brand: string;
  year: number;
  color: string;
  licensePlate: string;
  vehicleType: UserVehicleType;
  verificationStatus: VehicleVerificationStatus;
  isPrimary: boolean;
}

export interface UserGarage {
  id: string;
  name: string;
  address: string;
  pricePerHour: number;
  pricePerDay?: number | null;
  description?: string;
  features?: string[];
  latitude?: number;
  longitude?: number;
  monthlyEarnings: number;
  totalBookings: number;
  isActive: boolean;
  imageUrl: string;
  imageUrls: string[];
  coverImageUrl?: string | null;
  galleryImages?: string[];
  isMock?: boolean;
}

export interface UserSettings {
  darkMode: boolean;
  notifications: boolean;
}

export interface UserResponse {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl: string;
  balance: number;
  rating: number;
  totalReviews: number;
  totalBookingsCount: number;
  cardDisplay: string;
  isVerified: boolean;
}
