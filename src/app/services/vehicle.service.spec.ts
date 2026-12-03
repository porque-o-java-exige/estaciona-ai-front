import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { VehicleRequest, VehicleResponse } from '../interfaces/vehicle.interface';
import { AuthService } from './auth.service';
import { VehicleService } from './vehicle.service';

describe('VehicleService', () => {
  let service: VehicleService;
  let authService: AuthService;
  let httpTesting: HttpTestingController;

  const request: VehicleRequest = {
    licensePlate: 'ABC1D23',
    year: 2023,
    brand: 'Toyota',
    model: 'Corolla',
    color: 'Preto',
  };
  const response: VehicleResponse = {
    id: 'vehicle-uuid',
    ownerId: 'owner-uuid',
    ...request,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(VehicleService);
    authService = TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
    authService.clearSession();
  });

  it('loads the authenticated driver vehicles from the API', () => {
    service.loadVehicles();
    const request = httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/vehicles');
    expect(request.request.method).toBe('GET');
    request.flush([response]);

    expect(service.vehicles()[0]).toMatchObject({
      id: 'vehicle-uuid',
      brand: 'Toyota',
      model: 'Corolla',
      isPrimary: true,
    });
    expect(service.usingMockVehicles()).toBe(false);
    expect(service.loading()).toBe(false);
  });

  it('creates a vehicle with the contract payload and updates its signal', () => {
    let created: VehicleResponse | undefined;
    service.createVehicle(request, { vehicleType: 'small-car', isPrimary: false }).subscribe({
      next: (vehicle) => (created = vehicle),
    });
    const httpRequest = httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/vehicles');

    expect(httpRequest.request.method).toBe('POST');
    expect(httpRequest.request.body).toEqual(request);
    httpRequest.flush(response, { status: 201, statusText: 'Created' });

    expect(created?.id).toBe('vehicle-uuid');
    expect(service.vehicles()[0].licensePlate).toBe('ABC1D23');
    expect(service.loading()).toBe(false);
  });

  it('updates and deletes a vehicle using its ID', () => {
    service.vehicles.set([
      {
        ...response,
        vehicleType: 'small-car',
        verificationStatus: 'pending',
        isPrimary: true,
      },
    ]);

    let updatedPlate = '';
    service.updateVehicle('vehicle-uuid', { ...request, color: 'Azul' }, {
      vehicleType: 'suv',
      isPrimary: true,
    }).subscribe({
      next: (vehicle) => (updatedPlate = vehicle.licensePlate ?? ''),
    });
    const updateRequest = httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/vehicles/vehicle-uuid');
    expect(updateRequest.request.method).toBe('PUT');
    expect(updateRequest.request.body).toEqual({ ...request, color: 'Azul' });
    updateRequest.flush({ ...response, color: 'Azul' });

    expect(updatedPlate).toBe('ABC1D23');
    expect(service.vehicles()[0].color).toBe('Azul');

    let deleted = false;
    service.deleteVehicle('vehicle-uuid').subscribe({ next: () => (deleted = true) });
    const deleteRequest = httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/vehicles/vehicle-uuid');
    expect(deleteRequest.request.method).toBe('DELETE');
    deleteRequest.flush(null, { status: 204, statusText: 'No Content' });

    expect(deleted).toBe(true);
    expect(service.vehicles()).toEqual([]);
  });

  it('maps HTTP 400 to the vehicle validation message', () => {
    service.createVehicle(request, { vehicleType: 'small-car', isPrimary: false }).subscribe({
      error: () => undefined,
    });
    httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/vehicles').flush(null, {
      status: 400,
      statusText: 'Bad Request',
    });

    expect(service.errorMessage()).toBe('Dados ou formato da placa inválidos');
  });

  it('maps authentication, missing vehicle, and server failures to friendly messages', () => {
    const cases = [
      [401, 'Sessão expirada. Faça login novamente'],
      [404, 'Veículo não encontrado'],
      [500, 'Erro ao comunicar com o servidor. Tente novamente.'],
      [0, 'Erro ao comunicar com o servidor. Tente novamente.'],
    ] as const;

    for (const [status, message] of cases) {
      service.createVehicle(request, { vehicleType: 'small-car', isPrimary: false }).subscribe({
        error: () => undefined,
      });
      const httpRequest = httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/vehicles');
      if (status === 0) {
        httpRequest.error(new ProgressEvent('error'));
      } else {
        httpRequest.flush(null, {
          status,
          statusText: status === 401 ? 'Unauthorized' : status === 404 ? 'Not Found' : 'Server Error',
        });
      }
      expect(service.errorMessage()).toBe(message);
    }
  });

  it('normalizes the plate before sending the request', () => {
    service.createVehicle(
      { ...request, licensePlate: 'abc-1d23' },
      { vehicleType: 'small-car', isPrimary: false },
    ).subscribe({ error: () => undefined });
    const httpRequest = httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/vehicles');

    expect(httpRequest.request.body.licensePlate).toBe('ABC1D23');
    httpRequest.flush(response, { status: 201, statusText: 'Created' });
  });

  it('uses the existing mock vehicles and keeps mock CRUD local', () => {
    authService.signInWithMockUser();
    service.loadVehicles();
    const startingCount = service.vehicles().length;

    let createdId = '';
    service.createVehicle(request, { vehicleType: 'small-car', isPrimary: false }).subscribe({
      next: (vehicle) => (createdId = vehicle.id),
    });
    expect(service.vehicles()).toHaveLength(startingCount + 1);
    expect(service.vehicles().at(-1)?.model).toBe('Corolla');

    service.updateVehicle(createdId, { ...request, color: 'Azul' }, {
      vehicleType: 'suv',
      isPrimary: false,
    }).subscribe();
    expect(service.vehicles().find((vehicle) => vehicle.id === createdId)?.color).toBe('Azul');

    service.deleteVehicle(createdId).subscribe();
    expect(service.vehicles()).toHaveLength(startingCount);
    expect(service.usingMockVehicles()).toBe(true);
    httpTesting.expectNone('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/vehicles');
  });

  it('falls back to mock vehicles when the API returns none', () => {
    service.loadVehicles();
    httpTesting.expectOne('https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net/vehicles').flush([]);

    expect(service.vehicles().length).toBeGreaterThan(0);
    expect(service.usingMockVehicles()).toBe(true);
  });
});
