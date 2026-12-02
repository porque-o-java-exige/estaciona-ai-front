import { UserVehicleType, VehicleVerificationStatus } from './user.interface';

export interface VehicleRequest {
  licensePlate: string;
  year: number;
  brand: string;
  model: string;
  color: string;
}

export interface VehicleResponse {
  id: string;
  ownerId?: string;
  licensePlate?: string;
  year?: number;
  brand?: string;
  model?: string;
  color?: string;
}

export interface VehicleItem extends VehicleResponse {
  vehicleType: UserVehicleType;
  verificationStatus: VehicleVerificationStatus;
  isPrimary: boolean;
}
