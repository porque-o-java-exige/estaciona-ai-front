export type AvailabilityLevel = 'high' | 'medium' | 'low';

export interface GarageMapPin {
  top: string;
  left: string;
}

export interface GarageItem {
  id: string;
  name: string;
  address: string;
  shortSummary: string;
  description: string;
  hourlyPrice: number;
  dailyPrice: number;
  remainingSpots: number;
  availabilityLevel: AvailabilityLevel;
  rating: number;
  reviewsCount: number;
  distance: string;
  imageUrl: string;
  characteristics: string[];
  ownerName: string;
  ownerInitials: string;
  ownerAvatarUrl: string;
  mapPin: GarageMapPin;
}

export interface GarageResponse {
  garageId: string;
  ownerId?: string;
  name?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  description?: string;
  features?: string[];
  price?: number;
  available?: boolean;
  createdAt?: string;
  updatedAt?: string;
  pricePerDay?: number;
  pricePerHour?: number;
  coverImageUrl?: string;
  images?: string[];
}

export interface GarageNearbyResponse {
  id: string;
  name?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  pricePerHour?: number;
  pricePerDay?: number;
  available?: boolean;
  distanceInKm?: number;
  coverImageUrl?: string;
  description?: string;
}

export interface GarageRatingSummary {
  garageId: string;
  averageRating: number;
  totalReviews: number;
}

export interface GarageReviewResponse {
  id: string;
  bookingId?: string;
  garageId?: string;
  driverName?: string;
  rating?: number;
  comment?: string;
  createdAt?: string;
}

export interface PageResponse<T> {
  totalElements: number;
  totalPages: number;
  size: number;
  content: T[];
  number: number;
  first?: boolean;
  last?: boolean;
  numberOfElements?: number;
  empty?: boolean;
}

export type PageGarageNearbyResponse = PageResponse<GarageNearbyResponse>;
export type PageGarageReviewResponse = PageResponse<GarageReviewResponse>;
