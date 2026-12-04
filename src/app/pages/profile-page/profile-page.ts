import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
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
import { RouterLink } from '@angular/router';
import { Avatar } from '../../components/atoms/avatar/avatar';
import { Footer } from '../../components/organisms/footer/footer';
import { ProfileOverview } from '../../components/organisms/profile-overview/profile-overview';
import { ProfileTabsContent } from '../../components/organisms/profile-tabs-content/profile-tabs-content';
import { AuthService } from '../../services/auth.service';
import { FeedbackService } from '../../services/feedback.service';
import { GarageService } from '../../services/garage.service';
import { UserService } from '../../services/user-service';
import { VehicleService } from '../../services/vehicle.service';

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    Avatar,
    Footer,
    ProfileOverview,
    ProfileTabsContent,
  ],
  templateUrl: './profile-page.html',
  styleUrl: './profile-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePage {
  readonly authService = inject(AuthService);
  readonly userService = inject(UserService);
  readonly garageService = inject(GarageService);
  readonly vehicleService = inject(VehicleService);
  readonly vehicleCount = computed(() => this.vehicleService.vehicles().length);
  readonly garageCount = computed(() => this.garageService.ownerGarages().length);
  private readonly feedback = inject(FeedbackService);

  constructor() {
    this.vehicleService.loadVehicles();
    this.userService.loadCurrentUserProfile();
    this.garageService.loadOwnerGarages();
  }

  editDialogRef = viewChild<ElementRef<HTMLDialogElement>>('editProfileDialog');
  rechargeDialogRef = viewChild<ElementRef<HTMLDialogElement>>('rechargeDialog');

  readonly editProfileForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(120)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    phone: new FormControl('', { nonNullable: true }),
    password: new FormControl('', { nonNullable: true }),
  });

  editAvatarUrl = signal<string | null>(null);
  selectedAvatarFile = signal<File | null>(null);

  rechargeAmount = signal<number>(50);
  editFormError = signal<string | null>(null);
  rechargeFormError = signal<string | null>(null);

  openEditModal = (): void => {
    this.editFormError.set(null);
    this.selectedAvatarFile.set(null);
    const user = this.authService.currentUser();
    this.editProfileForm.reset({
      name: user.name,
      email: user.email,
      phone: user.phone,
      password: '',
    });
    this.editAvatarUrl.set(user.avatarUrl || null);

    const dialog = this.editDialogRef()?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  };

  closeEditModal = (): void => {
    const dialog = this.editDialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    }
    this.selectedAvatarFile.set(null);
  };

  onAvatarSelected = async (event: Event): Promise<void> => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    this.editFormError.set(null);

    if (!file) {
      return;
    }
    if (!file.type.startsWith('image/')) {
      this.editFormError.set('Selecione um arquivo de imagem.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.editFormError.set('A foto deve ter no máximo 5 MB.');
      return;
    }

    try {
      this.editAvatarUrl.set(await this.readImageFile(file));
      this.selectedAvatarFile.set(file);
    } catch (error) {
      this.editFormError.set(
        error instanceof Error
          ? error.message
          : 'Não foi possível carregar a foto. Tente novamente.',
      );
    }
  };

  submitEditProfile = (): void => {
    this.editFormError.set(null);
    const { name, email, phone, password } = this.editProfileForm.getRawValue();
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const cleanPassword = password.trim();

    if (!cleanName || !cleanEmail) {
      this.editProfileForm.markAllAsTouched();
      this.editFormError.set('Preencha seu nome e e-mail.');
      return;
    }
    if (this.editProfileForm.controls.email.hasError('email')) {
      this.editFormError.set('Informe um e-mail válido.');
      return;
    }
    if (cleanPassword.length > 0 && (cleanPassword.length < 6 || cleanPassword.length > 18)) {
      this.editFormError.set('A senha deve ter entre 6 e 18 caracteres.');
      return;
    }

    this.userService
      .saveProfile(
        {
          name: cleanName,
          email: cleanEmail,
          phoneNumber: cleanPhone || '11999998888',
          ...(cleanPassword.length >= 6 ? { password: cleanPassword } : {}),
        },
        {
          photoFile: this.selectedAvatarFile(),
          previewAvatarUrl: this.editAvatarUrl(),
        },
      )
      .subscribe({
        next: () => {
          this.closeEditModal();
          this.feedback.showSuccess('Perfil atualizado com sucesso.');
        },
        error: () => {
          this.editFormError.set(
            this.userService.errorMessage() ?? 'Não foi possível atualizar seu perfil.',
          );
        },
      });
  };

  openRechargeModal = (): void => {
    this.rechargeAmount.set(50);
    this.rechargeFormError.set(null);
    const dialog = this.rechargeDialogRef()?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  };

  closeRechargeModal = (): void => {
    const dialog = this.rechargeDialogRef()?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    }
  };

  submitRecharge = (): void => {
    this.rechargeFormError.set(null);
    const amount = Number(this.rechargeAmount());
    if (!Number.isFinite(amount) || amount < 5) {
      this.rechargeFormError.set('Informe um valor de recarga igual ou superior a R$ 5,00.');
      return;
    }
    this.authService.rechargeWallet(amount);
    this.closeRechargeModal();
    this.feedback.showSuccess('Carteira recarregada com sucesso.');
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
}
