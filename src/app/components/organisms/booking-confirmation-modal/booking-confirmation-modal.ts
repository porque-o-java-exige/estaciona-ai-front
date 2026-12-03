import { Component, computed, effect, input, output, signal } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { BillingMode, GarageItem, VehicleItem } from '../../../interfaces';

type CalendarCell = { key: string; day: number; disabled: boolean } | null;

export interface BookingConfirmationSelection {
  vehicleId: string;
  mode: BillingMode;
  selectedDates: string[];
  hours: number;
}

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

@Component({
  selector: 'app-booking-confirmation-modal',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './booking-confirmation-modal.html',
  styleUrl: './booking-confirmation-modal.scss',
})
export class BookingConfirmationModal {
  garage = input.required<GarageItem>();
  billingMode = input.required<BillingMode>();
  vehicles = input.required<VehicleItem[]>();
  vehiclesLoading = input(false);
  vehiclesErrorMessage = input<string | null>(null);
  usingMockVehicles = input(false);
  submitting = input(false);
  errorMessage = input<string | null>(null);

  close = output<void>();
  confirmed = output<BookingConfirmationSelection>();

  readonly form = new FormGroup({
    vehicleId: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  private readonly todayKey = toLocalDateKey(new Date());
  readonly selectedDates = signal<string[]>([this.todayKey]);
  readonly selectedHours = signal(2);
  readonly calendarMonth = signal((() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  })());
  readonly weekDays = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

  readonly monthLabel = computed(() =>
    this.calendarMonth().toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    }),
  );

  readonly calendarCells = computed<CalendarCell[]>(() => {
    const month = this.calendarMonth();
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const offset = new Date(year, monthIndex, 1).getDay();
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

    return Array.from({ length: offset + daysInMonth }, (_, index) => {
      if (index < offset) {
        return null;
      }

      const day = index - offset + 1;
      const key = toLocalDateKey(new Date(year, monthIndex, day));
      return { key, day, disabled: key < this.todayKey };
    });
  });

  readonly previousMonthDisabled = computed(() => {
    const currentMonth = this.calendarMonth();
    const today = new Date();
    return (
      currentMonth.getFullYear() === today.getFullYear() &&
      currentMonth.getMonth() <= today.getMonth()
    );
  });

  readonly total = computed(() =>
    this.billingMode() === 'hour'
      ? this.garage().hourlyPrice * this.selectedHours()
      : this.garage().dailyPrice * this.selectedDates().length,
  );

  readonly selectionError = signal<string | null>(null);

  private readonly defaultVehicleEffect = effect(() => {
    const vehicles = this.vehicles();
    const selectedVehicleId = this.form.controls.vehicleId.value;
    if (
      vehicles.length > 0 &&
      !vehicles.some((vehicle) => vehicle.id === selectedVehicleId)
    ) {
      this.form.controls.vehicleId.setValue(
        vehicles.find((vehicle) => vehicle.isPrimary)?.id ?? vehicles[0].id,
        { emitEvent: false },
      );
    }
  });

  isDateSelected(dateKey: string): boolean {
    return this.selectedDates().includes(dateKey);
  }

  toggleDate(dateKey: string): void {
    this.selectionError.set(null);
    this.selectedDates.update((dates) =>
      dates.includes(dateKey)
        ? dates.filter((date) => date !== dateKey)
        : [...dates, dateKey].sort(),
    );
  }

  changeMonth(offset: number): void {
    const currentMonth = this.calendarMonth();
    const nextMonth = new Date(
      currentMonth.getFullYear(),
      currentMonth.getMonth() + offset,
      1,
    );
    const today = new Date();
    if (
      offset < 0 &&
      (nextMonth.getFullYear() < today.getFullYear() ||
        (nextMonth.getFullYear() === today.getFullYear() &&
          nextMonth.getMonth() < today.getMonth()))
    ) {
      return;
    }
    this.calendarMonth.set(nextMonth);
  }

  incrementHours(): void {
    this.selectedHours.update((hours) => Math.min(24, hours + 1));
  }

  decrementHours(): void {
    this.selectedHours.update((hours) => Math.max(1, hours - 1));
  }

  vehicleLabel(vehicle: VehicleItem): string {
    const model = vehicle.model?.trim() ?? '';
    const modelIncludesYear =
      vehicle.year !== undefined && model.startsWith(String(vehicle.year));
    const modelIncludesBrand =
      !!vehicle.brand &&
      model.toLocaleLowerCase().includes(vehicle.brand.toLocaleLowerCase());
    const name = [
      vehicle.year !== undefined && !modelIncludesYear ? vehicle.year : '',
      vehicle.brand && !modelIncludesBrand ? vehicle.brand : '',
      model,
    ]
      .filter((part) => part !== undefined && part !== '')
      .join(' ');
    return vehicle.licensePlate
      ? `${name} · ${vehicle.licensePlate}`
      : name || vehicle.id;
  }

  formatCurrency(value: number): string {
    return value.toFixed(2).replace('.', ',');
  }

  onConfirm(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.billingMode() === 'day' && this.selectedDates().length === 0) {
      this.selectionError.set('Selecione pelo menos um dia.');
      return;
    }

    this.confirmed.emit({
      vehicleId: this.form.controls.vehicleId.value,
      mode: this.billingMode(),
      selectedDates: this.selectedDates(),
      hours: this.selectedHours(),
    });
  }
}
