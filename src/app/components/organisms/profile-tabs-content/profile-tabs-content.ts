import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import {
  UserGarage,
  UserVehicleType,
  VehicleVerificationStatus,
} from '../../../interfaces/user.interface';
import { VehicleItem, VehicleRequest } from '../../../interfaces/vehicle.interface';
import { AuthService } from '../../../services/auth.service';
import { FeedbackService } from '../../../services/feedback.service';
import { GarageImageUploadError, GarageService } from '../../../services/garage.service';
import { VehicleService } from '../../../services/vehicle.service';

export type ProfileTab = 'geral' | 'veiculos' | 'garagens' | 'config';

export interface GarageMediaItem {
  name: string;
  src: string;
  file?: File;
  isLocal: boolean;
}

const VEHICLE_ICONS: Record<UserVehicleType, string> = {
  'small-car': 'assets/icons/png/sedan-icon.png',
  suv: 'assets/icons/png/suv-icon.png',
  motorcycle: 'assets/icons/png/motorcycle-icon.png',
  van: 'assets/icons/png/van-icon.png',
};

const VEHICLE_PLATE_PATTERN = '^[A-Z]{3}[0-9][0-9A-Z][0-9]{2}$';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function parseOptionalPrice(raw: string): number | null {
  const normalized = raw.replace(',', '.').trim();
  if (!normalized) {
    return null;
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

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
  readonly garageService = inject(GarageService);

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

  editingGarageId = signal<string | null>(null);
  readonly garageForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(150)],
    }),
    address: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(255)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(1000)],
    }),
    pricePerHour: new FormControl('10', { nonNullable: true }),
    pricePerDay: new FormControl('', { nonNullable: true }),
    available: new FormControl(true, { nonNullable: true }),
  });

  featureInput = signal<string>('');
  garageFeatures = signal<string[]>([]);
  garageCoverImage = signal<GarageMediaItem | null>(null);
  garageGalleryImages = signal<GarageMediaItem[]>([]);
  removedRemoteGalleryUrls = signal<string[]>([]);
  garageImageError = signal<string | null>(null);
  garageFormError = signal<string | null>(null);
  garageCarouselIndexes = signal<Record<string, number>>({});

  constructor() {
    this.vehicleService.loadVehicles();
    this.garageService.loadOwnerGarages();
  }

  selectTab = (tab: ProfileTab): void => {
    this.activeTab.set(tab);
    if (tab === 'garagens') {
      this.garageService.loadOwnerGarages();
    }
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
        this.router.navigate(['/home']);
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
  }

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
    this.editingGarageId.set(null);
    this.garageForm.reset({
      name: '',
      address: '',
      description: '',
      pricePerHour: '10',
      pricePerDay: '',
      available: true,
    });
    this.featureInput.set('');
    this.garageFeatures.set([]);
    this.garageCoverImage.set(null);
    this.garageGalleryImages.set([]);
    this.removedRemoteGalleryUrls.set([]);
    this.garageImageError.set(null);
    this.garageFormError.set(null);
    const dialog = this.garageDialogRef()?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  };

  openEditGarageModal = (garage: UserGarage, event?: Event): void => {
    event?.stopPropagation();
    this.editingGarageId.set(garage.id);
    this.garageForm.reset({
      name: garage.name,
      address: garage.address,
      description: garage.description ?? '',
      pricePerHour: garage.pricePerHour > 0 ? String(garage.pricePerHour) : '',
      pricePerDay:
        garage.pricePerDay && garage.pricePerDay > 0 ? String(garage.pricePerDay) : '',
      available: garage.isActive,
    });
    this.featureInput.set('');
    this.garageFeatures.set(Array.isArray(garage.features) ? [...garage.features] : []);

    const coverUrl = garage.coverImageUrl ?? null;
    this.garageCoverImage.set(
      coverUrl ? { name: 'Foto de capa atual', src: coverUrl, isLocal: false } : null,
    );

    const existingGallery = (
      garage.galleryImages ??
      garage.imageUrls.filter((url) => url !== coverUrl)
    )
      .filter((url) => Boolean(url) && url !== 'string')
      .map((url, idx) => ({
        name: `Foto ${idx + 1}`,
        src: url,
        isLocal: false,
      }));
    this.garageGalleryImages.set(existingGallery);
    this.removedRemoteGalleryUrls.set([]);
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
    this.editingGarageId.set(null);
  };

  addGarageFeature = (): void => {
    const trimmed = this.featureInput().trim();
    if (!trimmed) {
      return;
    }
    const alreadyExists = this.garageFeatures().some(
      (feature) => feature.toLowerCase() === trimmed.toLowerCase(),
    );
    if (!alreadyExists) {
      this.garageFeatures.update((list) => [...list, trimmed]);
    }
    this.featureInput.set('');
  };

  removeGarageFeature = (indexToRemove: number): void => {
    this.garageFeatures.update((list) => list.filter((_, index) => index !== indexToRemove));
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

  onGarageCoverSelected = async (event: Event): Promise<void> => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    this.garageImageError.set(null);

    if (!file) {
      return;
    }
    if (!file.type.startsWith('image/')) {
      this.garageImageError.set('Selecione somente arquivos de imagem.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      this.garageImageError.set('Cada foto deve ter no máximo 5 MB.');
      return;
    }

    try {
      this.garageCoverImage.set({
        name: file.name,
        src: await this.readImageFile(file),
        file,
        isLocal: true,
      });
    } catch (error) {
      this.garageImageError.set(
        error instanceof Error
          ? error.message
          : 'Não foi possível carregar a foto de capa. Tente novamente.',
      );
    }
  };

  removeGarageCover = (): void => {
    this.garageCoverImage.set(null);
  };

  onGarageImagesSelected = async (event: Event): Promise<void> => {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    this.garageImageError.set(null);

    if (files.length === 0) {
      return;
    }
    if (files.some((file) => !file.type.startsWith('image/'))) {
      this.garageImageError.set('Selecione somente arquivos de imagem.');
      return;
    }
    if (files.some((file) => file.size > MAX_IMAGE_BYTES)) {
      this.garageImageError.set('Cada foto deve ter no máximo 5 MB.');
      return;
    }

    try {
      const newImages: GarageMediaItem[] = await Promise.all(
        files.map(async (file) => ({
          name: file.name,
          src: await this.readImageFile(file),
          file,
          isLocal: true,
        })),
      );
      this.garageGalleryImages.update((images) => [...images, ...newImages]);
    } catch (error) {
      this.garageImageError.set(
        error instanceof Error
          ? error.message
          : 'Não foi possível carregar as fotos. Tente novamente.',
      );
    }
  };

  removeGarageImage = (indexToRemove: number): void => {
    const target = this.garageGalleryImages()[indexToRemove];
    if (target && !target.isLocal) {
      this.removedRemoteGalleryUrls.update((urls) => [...urls, target.src]);
    }
    this.garageGalleryImages.update((images) =>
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

  submitNewGarage = async (): Promise<void> => {
    this.garageFormError.set(null);
    this.garageImageError.set(null);

    const formValue = this.garageForm.getRawValue();
    const cleanName = formValue.name.trim();
    const cleanAddress = formValue.address.trim();

    if (!cleanName || !cleanAddress) {
      this.garageForm.markAllAsTouched();
      this.garageFormError.set('Preencha o nome e o endereço da garagem.');
      return;
    }

    const parsedHour = parseOptionalPrice(formValue.pricePerHour);
    const parsedDay = parseOptionalPrice(formValue.pricePerDay);

    if (parsedHour === null && parsedDay === null) {
      this.garageFormError.set('Informe pelo menos um valor válido (por hora ou por dia).');
      return;
    }

    const cover = this.garageCoverImage();
    const gallery = this.garageGalleryImages();
    if (!cover && gallery.length === 0) {
      this.garageImageError.set('Adicione pelo menos uma foto da garagem.');
      return;
    }

    const pendingFeature = this.featureInput().trim();
    const finalFeatures =
      pendingFeature &&
      !this.garageFeatures().some((item) => item.toLowerCase() === pendingFeature.toLowerCase())
        ? [...this.garageFeatures(), pendingFeature]
        : [...this.garageFeatures()];

    const editingId = this.editingGarageId();

    try {
      await this.garageService.saveOwnerGarageFlow({
        editingGarageId: editingId,
        name: cleanName,
        address: cleanAddress,
        description: formValue.description.trim(),
        features: finalFeatures,
        available: formValue.available,
        pricePerHour: parsedHour,
        pricePerDay: parsedDay,
        coverFile: cover?.isLocal ? (cover.file ?? null) : null,
        existingRemoteCoverUrl: cover && !cover.isLocal ? cover.src : null,
        coverPreviewUrl: cover?.src ?? null,
        galleryFiles: gallery
          .filter((item): item is GarageMediaItem & { file: File } => item.isLocal && Boolean(item.file))
          .map((item) => item.file),
        existingRemoteGalleryUrls: gallery.filter((item) => !item.isLocal).map((item) => item.src),
        removedRemoteGalleryUrls: this.removedRemoteGalleryUrls(),
        mockGalleryPreviewUrls: gallery.filter((item) => item.isLocal).map((item) => item.src),
      });

      this.closeAddGarageModal();
      this.feedback.showSuccess(
        editingId ? 'Garagem atualizada com sucesso.' : 'Garagem cadastrada com sucesso.',
      );
    } catch (error: unknown) {
      if (error instanceof GarageImageUploadError) {
        this.editingGarageId.set(error.savedGarageId);
        this.garageFormError.set(error.message);
        return;
      }
      this.garageFormError.set(
        this.garageService.ownerGarageError() ??
          (error instanceof Error ? error.message : 'Não foi possível salvar a garagem.'),
      );
    }
  };

  deleteOwnedGarage = (garageId: string, event: Event): void => {
    event.stopPropagation();
    this.garageService.deleteOwnerGarage(garageId).subscribe({
      next: () => this.feedback.showSuccess('Garagem excluída com sucesso.'),
      error: () =>
        this.feedback.showError(
          this.garageService.ownerGarageError() ?? 'Não foi possível excluir a garagem.',
        ),
    });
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
