import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { BookingCard } from './booking-card';
import { BookingItem } from '../../../interfaces';

describe('BookingCard', () => {
  let component: BookingCard;
  let fixture: ComponentFixture<BookingCard>;

  const mockBooking: BookingItem = {
    id: 'res-paulista-900',
    garageId: 'garagem-paulista-prime',
    garageName: 'Estacionamento Central Paulista',
    address: 'Av. paulista, 900',
    dateTimeRange: '08/06 · 19:00–21:00',
    spotCode: 'C03 · Nível 1',
    status: 'Ativo',
    paymentStatus: 'Pago',
    totalAmount: 24,
    distanceMeters: '120m',
    billingLabel: 'Hora',
    imageUrl: 'assets/images/png/garage-interior.png',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BookingCard],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(BookingCard);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('booking', mockBooking);
    fixture.detectChanges();
  });

  it('should create and display enriched garage title, address and status', () => {
    expect(component).toBeTruthy();
    expect(component.isPendingOrDone()).toBe(false);
    expect(component.totalLabel()).toBe('Total pago');
    expect(component.titleText()).toBe('Estacionamento Central Paulista');
    expect(component.addressSubtitle()).toBe('Av. paulista, 900');

    const chatLink = fixture.nativeElement.querySelector(
      '.booking-action-chat',
    ) as HTMLAnchorElement | null;
    expect(chatLink?.getAttribute('href')).toContain('/chat?bookingId=res-paulista-900');
  });

  it('displays vehicle label when enriched and disables cancel while cancelling', () => {
    fixture.componentRef.setInput('booking', {
      ...mockBooking,
      id: 'booking-api-1',
      status: 'Em andamento',
      paymentStatus: 'Pendente',
      apiStatus: 'PENDING',
      vehicleLabel: 'TOYOTA COROLLA · ABC1D23',
    });
    fixture.componentRef.setInput('cancelling', true);
    fixture.detectChanges();

    expect(component.spotLabel()).toBe('Veículo');
    expect(component.spotValue()).toBe('TOYOTA COROLLA · ABC1D23');
    expect(component.canPay()).toBe(true);

    const cancelButton = fixture.nativeElement.querySelector(
      '.booking-action-cancel',
    ) as HTMLButtonElement | null;
    expect(cancelButton?.disabled).toBe(true);
    expect(cancelButton?.textContent?.trim()).toBe('Cancelando...');
  });

  it('shows review button for completed bookings and switches copy for owner role', () => {
    const reviewSpy = vi.fn();
    component.reviewRequested.subscribe(reviewSpy);

    fixture.componentRef.setInput('booking', {
      ...mockBooking,
      id: 'booking-completed-1',
      status: 'Concluído',
      paymentStatus: 'Pago',
      apiStatus: 'COMPLETED',
      bookingRole: 'owner',
    });
    fixture.detectChanges();

    expect(component.canReview()).toBe(true);
    expect(component.canCancel()).toBe(false);
    expect(component.canPay()).toBe(false);
    expect(component.reviewButtonLabel()).toBe('Avaliar motorista');

    const reviewButton = fixture.nativeElement.querySelector(
      '.booking-action-review',
    ) as HTMLButtonElement | null;
    reviewButton?.click();
    expect(reviewSpy).toHaveBeenCalledTimes(1);
  });
});

