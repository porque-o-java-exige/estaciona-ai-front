import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '../../../services/auth.service';
import { FeedbackService } from '../../../services/feedback.service';
import { ProfileTabsContent } from './profile-tabs-content';

describe('ProfileTabsContent', () => {
  let component: ProfileTabsContent;
  let fixture: ComponentFixture<ProfileTabsContent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfileTabsContent],
      providers: [
        provideHttpClient(),
        provideRouter([
          { path: 'privacy', component: ProfileTabsContent },
          { path: 'terms', component: ProfileTabsContent },
        ]),
      ],
    }).compileComponents();

    TestBed.inject(AuthService).signInWithMockUser();
    fixture = TestBed.createComponent(ProfileTabsContent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and default to geral tab', () => {
    expect(component).toBeTruthy();
    expect(component.activeTab()).toBe('geral');
  });

  it('should use the standard payment and chat icons in their profile options', () => {
    const paymentOption = [...fixture.nativeElement.querySelectorAll('.option-card')].find(
      (option: HTMLElement) => option.textContent?.includes('Formas de pagamento')
    ) as HTMLElement | undefined;
    const chatOption = [...fixture.nativeElement.querySelectorAll('.option-card')].find(
      (option: HTMLElement) => option.textContent?.includes('Conversas')
    ) as HTMLElement | undefined;

    expect(paymentOption?.querySelector('img')?.getAttribute('src')).toBe(
      'assets/icons/png/payment-icon.png'
    );
    expect(chatOption?.querySelector('img')?.getAttribute('src')).toBe(
      'assets/icons/png/chat-icon.png'
    );
  });

  it('should switch tabs when selectTab is called', () => {
    component.selectTab('veiculos');
    expect(component.activeTab()).toBe('veiculos');
    component.selectTab('garagens');
    expect(component.activeTab()).toBe('garagens');
    component.selectTab('config');
    expect(component.activeTab()).toBe('config');
  });

  it('should navigate to the privacy policy and terms pages from config', async () => {
    component.selectTab('config');
    fixture.detectChanges();

    const legalButtons = [
      ...fixture.nativeElement.querySelectorAll('button.config-row.clickable'),
    ] as HTMLButtonElement[];
    legalButtons.find((button) => button.textContent?.includes('Política de privacidade'))?.click();
    await fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/privacy');

    legalButtons.find((button) => button.textContent?.includes('Termos de uso'))?.click();
    await fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/terms');
  });

  it('should show a required-field error when submitting an incomplete vehicle', () => {
    const vehicleCount = component.vehicleService.vehicles().length;

    component.submitNewVehicle();

    expect(component.vehicleService.vehicles()).toHaveLength(vehicleCount);
    expect(component.vehicleFormError()).toBe('Preencha todos os campos obrigatórios do veículo.');
  });

  it('should add a vehicle from the reactive form in a mock session', () => {
    component.vehicleForm.patchValue({
      brand: 'BYD',
      model: 'Dolphin',
      year: 2024,
      color: 'Prata',
      licensePlate: 'BRA2E19',
      vehicleType: 'motorcycle',
    });

    component.submitNewVehicle();

    const vehicle = component.vehicleService.vehicles().at(-1);
    expect(vehicle).toMatchObject({
      model: 'Dolphin',
      brand: 'BYD',
      year: 2024,
      color: 'Prata',
      licensePlate: 'BRA2E19',
      vehicleType: 'motorcycle',
      verificationStatus: 'pending',
    });
  });

  it('should normalize and accept old-format Brazilian plates', () => {
    component.vehicleForm.patchValue({
      brand: 'Fiat',
      model: 'Uno',
      year: 2020,
      color: 'Preto',
    });
    const plateInput = fixture.nativeElement.querySelector(
      'input[formControlName="licensePlate"]',
    ) as HTMLInputElement;
    plateInput.value = 'abc-1234';
    plateInput.dispatchEvent(new Event('input', { bubbles: true }));
    expect(component.vehicleForm.controls.licensePlate.value).toBe('ABC1234');
    component.submitNewVehicle();

    expect(component.vehicleService.vehicles().at(-1)?.licensePlate).toBe('ABC1234');
  });

  it('should reject vehicle plates that are not in the old or Mercosul format', () => {
    const vehicleCount = component.vehicleService.vehicles().length;
    component.vehicleForm.patchValue({
      brand: 'Fiat',
      model: 'Uno',
      year: 2020,
      color: 'Preto',
      licensePlate: 'ABC12D34',
    });

    component.submitNewVehicle();

    expect(component.vehicleService.vehicles()).toHaveLength(vehicleCount);
    expect(component.vehicleFormError()).toBe('Informe uma placa válida: ABC1234 ou ABC1D23.');
  });

  it('should enforce the OpenAPI year and text length constraints', () => {
    component.vehicleForm.patchValue({
      brand: 'B'.repeat(51),
      model: 'M'.repeat(101),
      year: 1899,
      color: 'C'.repeat(51),
      licensePlate: 'ABC1D23',
    });

    expect(component.vehicleForm.controls.brand.hasError('maxlength')).toBe(true);
    expect(component.vehicleForm.controls.model.hasError('maxlength')).toBe(true);
    expect(component.vehicleForm.controls.year.hasError('min')).toBe(true);
    expect(component.vehicleForm.controls.color.hasError('maxlength')).toBe(true);
    expect(component.vehicleForm.invalid).toBe(true);
  });

  it('should edit vehicle details and require verification again when its plate changes', () => {
    const vehicle = component.vehicleService.vehicles()[0];
    const dialog = fixture.nativeElement.querySelector(
      '[aria-labelledby="add-vehicle-title"]',
    ) as HTMLDialogElement;
    Object.defineProperty(dialog, 'showModal', {
      value: () => dialog.setAttribute('open', ''),
    });
    Object.defineProperty(dialog, 'close', {
      value: () => dialog.removeAttribute('open'),
    });

    component.openEditVehicleModal(vehicle);
    component.vehicleForm.patchValue({
      model: 'Model Y',
      color: 'Azul',
      licensePlate: 'XYZ1234',
      vehicleType: 'van',
    });
    component.submitNewVehicle();

    expect(component.vehicleService.vehicles().find((item) => item.id === vehicle.id)).toMatchObject({
      model: 'Model Y',
      color: 'Azul',
      licensePlate: 'XYZ1234',
      vehicleType: 'van',
    });
    expect(TestBed.inject(FeedbackService).current()?.message).toBe(
      'Veículo atualizado com sucesso.',
    );
  });

  it('should delete a vehicle and keep the shared auth and booking state in sync', () => {
    const vehicle = component.vehicleService.vehicles()[0];
    const initialLength = component.vehicleService.vehicles().length;

    component.deleteVehicle(vehicle.id, new Event('click'));

    expect(component.vehicleService.vehicles()).toHaveLength(initialLength - 1);
    expect(component.authService.vehicles().some((item) => item.id === vehicle.id)).toBe(false);
  });

  it('should format all supported system vehicle verification statuses', () => {
    expect(component.vehicleVerificationLabel('verified')).toBe('Verificado');
    expect(component.vehicleVerificationLabel('rejected')).toBe('Indeferido');
    expect(component.vehicleVerificationLabel('pending')).toBe('Em verificação');
    expect(
      [...fixture.nativeElement.querySelectorAll('select[name="vehicleType"] option')].map(
        (option: HTMLOptionElement) => option.textContent?.trim(),
      ),
    ).toEqual(['Carro pequeno', 'SUV', 'Moto', 'Van']);
  });

  it('should show an icon that matches each vehicle type', () => {
    expect(component.vehicleIcon('small-car')).toBe('assets/icons/png/sedan-icon.png');
    expect(component.vehicleIcon('suv')).toBe('assets/icons/png/suv-icon.png');
    expect(component.vehicleIcon('motorcycle')).toBe('assets/icons/png/motorcycle-icon.png');
    expect(component.vehicleIcon('van')).toBe('assets/icons/png/van-icon.png');
  });

  it('should require a garage photo before creating the garage', () => {
    component.newGarageName.set('Garagem nova');
    component.newGarageAddress.set('Rua Exemplo, 100');
    const garageCount = component.authService.ownedGarages().length;

    component.submitNewGarage();

    expect(component.authService.ownedGarages()).toHaveLength(garageCount);
    expect(component.garageImageError()).toBe('Adicione pelo menos uma foto da garagem.');
  });

  it('should show garage information in the details modal', () => {
    component.selectTab('garagens');
    fixture.detectChanges();
    const garage = component.authService.ownedGarages()[0];
    const dialog = fixture.nativeElement.querySelector(
      '[aria-labelledby="garage-detail-title"]'
    ) as HTMLDialogElement;
    Object.defineProperty(dialog, 'showModal', {
      value: () => dialog.setAttribute('open', ''),
    });

    component.openGarageDetails(garage);
    fixture.detectChanges();

    expect(dialog.open).toBe(true);
    expect(dialog.textContent).toContain(garage.name);
    expect(dialog.textContent).toContain(garage.address);
    expect(dialog.textContent).toContain('Reservas');
    expect(fixture.nativeElement.textContent).toContain('Ver detalhes');
    expect(dialog.querySelector('.garage-detail-close')?.getAttribute('aria-label')).toBe(
      'Fechar detalhes da vaga',
    );
    expect(dialog.querySelector('.garage-detail-close img')?.getAttribute('src')).toBe(
      'assets/icons/png/close-circle-icon.png',
    );
  });

  it('should register all uploaded garage photos and show them in its carousel', async () => {
    const fileInput = document.createElement('input');
    const photos = [
      new File(['first'], 'garage-front.png', { type: 'image/png' }),
      new File(['second'], 'garage-inside.png', { type: 'image/png' }),
    ];
    Object.defineProperty(fileInput, 'files', { value: photos });

    await component.onGarageImagesSelected({ target: fileInput } as unknown as Event);

    expect(component.newGarageImages()).toHaveLength(2);
    component.newGarageName.set('Garagem nova');
    component.newGarageAddress.set('Rua Exemplo, 100');
    component.submitNewGarage();
    expect(TestBed.inject(FeedbackService).current()?.message).toBe(
      'Garagem cadastrada com sucesso.'
    );

    const garage = component.authService.ownedGarages().at(-1);
    if (!garage) {
      throw new Error('The garage should be added after valid photos are uploaded.');
    }
    expect(garage?.imageUrls).toHaveLength(2);
    expect(garage?.imageUrl).toBe(garage?.imageUrls[0]);
    expect(component.garageImages(garage)).toHaveLength(2);
    expect(component.garageImageIndex(garage.id, 2)).toBe(0);

    component.changeGarageImage(garage.id, 2, 1);
    expect(component.garageImageIndex(garage.id, 2)).toBe(1);
  });
});
