import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { SignInPage } from './sign-in-page';

describe('SignInPage', () => {
  let component: SignInPage;
  let fixture: ComponentFixture<SignInPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SignInPage],
      providers: [provideHttpClient(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(SignInPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the sign-in page', () => {
    expect(component).toBeTruthy();
  });

  it('marks required credentials as invalid without calling the API', () => {
    component.handleSubmit();

    expect(component.form.controls.email.touched).toBe(true);
    expect(component.form.controls.password.touched).toBe(true);
    expect(component.form.invalid).toBe(true);
  });

  it('starts the mock session from the Google option', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    component.handleGoogleSignIn();

    expect(TestBed.inject(AuthService).isMockSession()).toBe(true);
    expect(navigate).toHaveBeenCalledWith(['/home']);
  });
});

