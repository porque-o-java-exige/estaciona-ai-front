import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { BookingPage } from './booking-page';
import { AuthService } from '../../services/auth.service';

describe('BookingPage', () => {
  let component: BookingPage;
  let fixture: ComponentFixture<BookingPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BookingPage],
      providers: [provideHttpClient(), provideRouter([])],
    }).compileComponents();

    TestBed.inject(AuthService).signInWithMockUser();
    fixture = TestBed.createComponent(BookingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and list bookings', () => {
    expect(component).toBeTruthy();
    expect(component.bookings().length).toBeGreaterThan(0);
  });

  afterEach(() => {
    TestBed.inject(AuthService).clearSession();
  });
});

