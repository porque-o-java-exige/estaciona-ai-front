import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule, ReactiveFormsModule, FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import {
  UserGarage,
  UserVehicleType,
  VehicleVerificationStatus,
} from '../../../interfaces/user.interface';
import { VehicleItem, VehicleRequest } from '../../../interfaces/vehicle.interface';
import { AuthService } from '../../../services/auth.service';
import { FeedbackService } from '../../../services/feedback.service';
import { VehicleService } from '../../../services/vehicle.service';

export type ProfileTab = 'geral' | 'veiculos' | 'garagens' | 'config';

const VEHICLE_ICONS: Record<UserVehicleType, string> = {
  'small-car': 'assets/icons/png/sedan-icon.png',
  suv: 'assets/icons/png/suv-icon.png',
  motorcycle: 'assets/icons/png/motorcycle-icon.png',
  van: 'assets/icons/png/van-icon.png',
};

const VEHICLE_PLATE_PATTERN = '^[A-Z]{3}[0-9][0-9A-Z][0-9]{2}$';

@Component({
  selector: 'app-profile-tabs-content',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule],
  templateUrl: './profile-tabs-content.html',
  styleUrl: './profile-tabs-content.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileTabsContent {
  private readonly router = inject(Router);
  readonly authService = inject(AuthService);
  private readonly feedback = inject(FeedbackService);
  readonly vehicleService = inject(VehicleService);

  openEditProfile = output<void>();

  activeTab = signal<ProfileTab>('geral');

  vehicleDialogRef = viewChild<ElementRef<HTMLDialogElement>>('vehicleDialog');
  garageDialogRef = viewChild<ElementRef<HTMLDialogElement>>('garageDialog');
  garageDetailsDialogRef = viewChild<ElementRef<HTMLDialogElement>>('garageDetailsDialog');
  selectedGarage = signal<UserGarage | null>(null);

  editingVehicleId = signal<string | null>(null);
  vehicleFormError = signal<string | null>(null);
  currentYear = new Date().getFullYear();
  readonly vehicleForm = new FormGroup({
    brand: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(50)],
    }),
    model: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)],
    }),
    year: new FormControl(this.currentYear, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(1900), Validators.pattern(/^\d+$/)],
    }),
    color: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(50)],
    }),
    licensePlate: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(VEHICLE_PLATE_PATTERN)],
    }),
    vehicleType: new FormControl<UserVehicleType>('small-car', { nonNullable: true }),
    isPrimary: new FormControl(false, { nonNullable: true }),
  });

  newGarageName = signal<string>('');
  newGarageAddress = signal<string>('');
  newGaragePrice = signal<number>(10);
  newGarageImages = signal<Array<{ name: string; src: string }>>([]);
  garageImageError = signal<string | null>(null);
  garageFormError = signal<string | null>(null);
  garageCarouselIndexes = signal<Record<string, number>>({});

  constructor() {
    this.vehicleService.loadVehicles();
  }

  selectTab = (tab: ProfileTab): void => {
    this.activeTab.set(tab);
  };

  onOptionClick = (action: string): void => {
    switch (action) {
      case 'account':
        this.router.navigate(['/profile/account']);
        break;
      case 'vehicles':
        this.activeTab.set('veiculos');
        break;
      case 'payment':
        this.router.navigate(['/payment']);
        break;
      case 'chat':
        this.router.navigate(['/chat']);
        break;
      case 'config':
        this.activeTab.set('config');
        break;
      case 'addresses':
        this.router.navigate(['/list']);
        break;
      case 'history':
        this.router.navigate(['/booking']);
        break;
      case 'privacy':
        this.router.navigate(['/privacy']);
        break;
      case 'terms':
        this.router.navigate(['/terms']);
        break;
      case 'comingSoon':
        this.router.navigate(['/profile/coming-soon']);
        break;
    }
  };

  openAddVehicleModal = (): void => {
    this.editingVehicleId.set(null);
    this.vehicleService.setEditingVehicle(null);
    this.vehicleForm.reset({
      brand: '',
      model: '',
      year: this.currentYear,
      color: '',
      licensePlate: '',
      vehicleType: 'small-car',
      isPrimary: false,
    });
    this.vehicleFormError.set(null);
    const dialog = this.vehicleDialogRef()?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  };

  openEditVehicleModal = (vehicle: VehicleItem): void => {
    this.editingVehicleId.set(vehicle.id);
    this.vehicleService.setEditingVehicle(vehicle);
    this.vehicleForm.reset({
      brand: vehicle.brand ?? '',
      model: vehicle.model ?? '',
      year: vehicle.year ?? this.currentYear,
      color: vehicle.color ?? '',
      licensePlate: vehicle.licensePlate ?? '',
      vehicleType: vehicle.vehicleType,
      isPrimary: vehicle.isPrimary,
    });
    this.vehicleFormError.set(null);
    const dialog = this.vehicleDialogRef()?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  };

  closeAddVehicleModal = (): void => {
    const dialog = this.vehicleDialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    }
    this.editingVehicleId.set(null);
    this.vehicleService.setEditingVehicle(null);
  };

  normalizeVehiclePlate = (): void => {
    const control = this.vehicleForm.controls.licensePlate;
    const normalized = control.value.replace(/-/g, '').toUpperCase();
    if (control.value !== normalized) {
      control.setValue(normalized);
    }
  };

  submitNewVehicle = (): void => {
    this.vehicleFormError.set(null);
    this.normalizeVehiclePlate();
    const formValue = this.vehicleForm.getRawValue();
    if (
      this.vehicleForm.invalid ||
      !formValue.brand.trim() ||
      !formValue.model.trim() ||
      !formValue.color.trim() ||
      !Number.isInteger(formValue.year)
    ) {
      this.vehicleForm.markAllAsTouched();
      this.vehicleFormError.set(this.getVehicleFormError());
      return;
    }

    const editingVehicleId = this.editingVehicleId();
    const request: VehicleRequest = {
      brand: formValue.brand.trim(),
      model: formValue.model.trim(),
      year: formValue.year,
      color: formValue.color.trim(),
      licensePlate: formValue.licensePlate,
    };
    const metadata = {
      vehicleType: formValue.vehicleType,
      isPrimary: formValue.isPrimary,
    };
    const operation = editingVehicleId
      ? this.vehicleService.updateVehicle(editingVehicleId, request, metadata)
      : this.vehicleService.createVehicle(request, metadata);
    operation.subscribe({
      next: () => {
        this.closeAddVehicleModal();
        this.feedback.showSuccess(
          editingVehicleId ? 'Veículo atualizado com sucesso.' : 'Veículo cadastrado com sucesso.',
        );
      },
      error: () => this.vehicleFormError.set(this.vehicleService.errorMessage()),
    });
  };

  deleteVehicle = (vehicleId: string, event: Event): void => {
    event.stopPropagation();
    this.vehicleService.deleteVehicle(vehicleId).subscribe({
      next: () => this.feedback.showSuccess('Veículo excluído com sucesso.'),
      error: () => this.vehicleFormError.set(this.vehicleService.errorMessage()),
    });
  };

  private getVehicleFormError(): string {
    const controls = this.vehicleForm.controls;
    if (controls.licensePlate.hasError('pattern')) {
      return 'Informe uma placa válida: ABC1234 ou ABC1D23.';
    }
    if (controls.year.hasError('min')) {
      return 'O ano do veículo deve ser igual ou superior a 1900.';
    }
    if (controls.brand.hasError('maxlength')) {
      return 'A marca deve ter no máximo 50 caracteres.';
    }
    if (controls.model.hasError('maxlength')) {
      return 'O modelo deve ter no máximo 100 caracteres.';
    }
    if (controls.color.hasError('maxlength')) {
      return 'A cor deve ter no máximo 50 caracteres.';
    }
    return 'Preencha todos os campos obrigatórios do veículo.';
  };

  vehicleTypeLabel = (type: UserVehicleType): string => {
    switch (type) {
      case 'small-car':
        return 'Carro pequeno';
      case 'suv':
        return 'SUV';
      case 'motorcycle':
        return 'Moto';
      case 'van':
        return 'Van';
    }
  };

  vehicleIcon = (type: UserVehicleType): string => VEHICLE_ICONS[type];

  vehicleVerificationLabel = (status: VehicleVerificationStatus): string => {
    switch (status) {
      case 'verified':
        return 'Verificado';
      case 'rejected':
        return 'Indeferido';
      case 'pending':
        return 'Em verificação';
    }
  };

  openAddGarageModal = (): void => {
    this.newGarageName.set('');
    this.newGarageAddress.set('');
    this.newGaragePrice.set(10);
    this.newGarageImages.set([]);
    this.garageImageError.set(null);
    this.garageFormError.set(null);
    const dialog = this.garageDialogRef()?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  };

  closeAddGarageModal = (): void => {
    const dialog = this.garageDialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    }
  };

  openGarageDetails = (garage: UserGarage): void => {
    this.selectedGarage.set(garage);
    const dialog = this.garageDetailsDialogRef()?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  };

  closeGarageDetails = (): void => {
    const dialog = this.garageDetailsDialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    }
    this.selectedGarage.set(null);
  };

  onGarageImagesSelected = async (event: Event): Promise<void> => {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    this.garageImageError.set(null);

    if (files.some((file) => !file.type.startsWith('image/'))) {
      this.garageImageError.set('Selecione somente arquivos de imagem.');
      return;
    }

    try {
      const newImages = await Promise.all(
        files.map(async (file) => ({
          name: file.name,
          src: await this.readImageFile(file),
        })),
      );
      this.newGarageImages.update((images) => [...images, ...newImages]);
    } catch (error) {
      this.garageImageError.set(
        error instanceof Error
          ? error.message
          : 'Não foi possível carregar as fotos. Tente novamente.',
      );
    }
  };

  removeGarageImage = (indexToRemove: number): void => {
    this.newGarageImages.update((images) =>
      images.filter((_, index) => index !== indexToRemove),
    );
  };

  garageImages = (garage: { imageUrl: string; imageUrls?: string[] }): readonly string[] =>
    garage.imageUrls?.length ? garage.imageUrls : [garage.imageUrl];

  garageImageIndex = (garageId: string, imageCount: number): number =>
    imageCount > 0 ? (this.garageCarouselIndexes()[garageId] ?? 0) % imageCount : 0;

  changeGarageImage = (garageId: string, imageCount: number, direction: -1 | 1): void => {
    if (imageCount < 2) {
      return;
    }
    const currentIndex = this.garageImageIndex(garageId, imageCount);
    const nextIndex = (currentIndex + direction + imageCount) % imageCount;
    this.garageCarouselIndexes.update((indexes) => ({ ...indexes, [garageId]: nextIndex }));
  };

  submitNewGarage = (): void => {
    this.garageFormError.set(null);
    this.garageImageError.set(null);
    if (!this.newGarageName().trim() || !this.newGarageAddress().trim()) {
      this.garageFormError.set('Preencha o nome e o endereço da garagem.');
      return;
    }
    if (!Number.isFinite(this.newGaragePrice()) || this.newGaragePrice() <= 0) {
      this.garageFormError.set('Informe um valor por hora maior que zero.');
      return;
    }
    const imageUrls = this.newGarageImages().map(({ src }) => src);
    if (imageUrls.length === 0) {
      this.garageImageError.set('Adicione pelo menos uma foto da garagem.');
      return;
    }
    this.authService.addOwnedGarage({
      name: this.newGarageName(),
      address: this.newGarageAddress(),
      pricePerHour: Number(this.newGaragePrice()),
      imageUrls,
    });
    this.closeAddGarageModal();
    this.feedback.showSuccess('Garagem cadastrada com sucesso.');
  };

  private readImageFile(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error(`Não foi possível ler a foto "${file.name}".`));
        }
      };
      reader.onerror = () => reject(new Error(`Falha ao carregar a foto "${file.name}".`));
      reader.readAsDataURL(file);
    });
  }

  formatCurrency = (value: number): string => {
    return value.toFixed(2).replace('.', ',');
  };
}