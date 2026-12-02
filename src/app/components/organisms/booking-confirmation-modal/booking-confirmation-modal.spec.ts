import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BookingConfirmationModal } from './booking-confirmation-modal';
import { GarageItem, VehicleItem } from '../../../interfaces';

describe('BookingConfirmationModal', () => {
  let fixture: ComponentFixture<BookingConfirmationModal>;
  let component: BookingConfirmationModal;

  const garage: GarageItem = {
    id: 'garage-1',
    name: 'Garagem Central',
    address: 'Rua de Teste, 10',
    shortSummary: 'Vaga coberta',
    description: 'Garagem de teste',
    hourlyPrice: 10,
    dailyPrice: 45,
    remainingSpots: 2,
    availabilityLevel: 'high',
    rating: 4.8,
    reviewsCount: 12,
    distance: '500m',
    imageUrl: 'assets/images/png/garage-interior.png',
    characteristics: [],
    ownerName: 'Proprietário',
    ownerInitials: 'P',
    ownerAvatarUrl: 'assets/images/png/avatar.png',
    mapPin: { top: '50%', left: '50%' },
  };

  const vehicles: VehicleItem[] = [
    {
      id: 'vehicle-1',
      brand: 'Tesla',
      model: 'Model Y',
      year: 2023,
      licensePlate: 'ABC1234',
      vehicleType: 'suv',
      verificationStatus: 'pending',
      isPrimary: true,
    },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BookingConfirmationModal],
    }).compileComponents();

    fixture = TestBed.createComponent(BookingConfirmationModal);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('garage', garage);
    fixture.componentRef.setInput('billingMode', 'day');
    fixture.componentRef.setInput('vehicles', vehicles);
    fixture.detectChanges();
  });

  it('calculates daily price from each selected date and emits the chosen dates', () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dateKey = [
      tomorrow.getFullYear(),
      String(tomorrow.getMonth() + 1).padStart(2, '0'),
      String(tomorrow.getDate()).padStart(2, '0'),
    ].join('-');
    const confirmation = vi.fn();
    component.confirmed.subscribe(confirmation);

    component.toggleDate(dateKey);
    component.onConfirm();

    expect(component.total()).toBe(garage.dailyPrice * 2);
    expect(confirmation).toHaveBeenCalledWith(
      expect.objectContaining({
        vehicleId: 'vehicle-1',
        mode: 'day',
        selectedDates: expect.arrayContaining([dateKey]),
      }),
    );
  });

  it('calculates hourly price using the bounded duration control', () => {
    fixture.componentRef.setInput('billingMode', 'hour');
    fixture.detectChanges();

    component.incrementHours();

    expect(component.selectedHours()).toBe(3);
    expect(component.total()).toBe(garage.hourlyPrice * 3);
  });
});
