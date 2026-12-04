import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { GarageService } from '../../services/garage.service';
import { ChatPage } from './chat-page';

const API_URL = 'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net';

describe('ChatPage', () => {
  let component: ChatPage;
  let fixture: ComponentFixture<ChatPage>;
  let authService: AuthService;
  let httpTesting: HttpTestingController;
  let paramMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let queryParamMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  beforeEach(async () => {
    window.localStorage.clear();
    paramMap$ = new BehaviorSubject(convertToParamMap({}));
    queryParamMap$ = new BehaviorSubject(convertToParamMap({}));

    await TestBed.configureTestingModule({
      imports: [ChatPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: paramMap$.asObservable(),
            queryParamMap: queryParamMap$.asObservable(),
            snapshot: { routeConfig: { path: 'chat' } },
          },
        },
      ],
    }).compileComponents();

    authService = TestBed.inject(AuthService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    fixture?.destroy();
    authService.clearSession();
    httpTesting.verify();
    window.localStorage.clear();
  });

  it('displays mock demo conversations, appends messages, and clears unread badges in mock session', () => {
    authService.signInWithMockUser();
    const garages = TestBed.inject(GarageService);
    garages.garages.set([garages.getGarageById('garagem-paulista-prime')]);

    fixture = TestBed.createComponent(ChatPage);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component).toBeTruthy();
    expect(component.chatService.conversations().length).toBeGreaterThan(0);
    expect(component.chatService.activeConversation()).toBeTruthy();

    const initialCount = component.chatService.activeConversation()!.messages.length;
    component.onSendMessage('Olá, vaga disponível?');
    expect(component.chatService.activeConversation()!.messages.length).toBe(initialCount + 1);

    const unreadConversation = component.chatService
      .conversations()
      .find((conversation) => conversation.unreadCount > 0);
    if (unreadConversation) {
      component.chatService.selectConversation(unreadConversation.id);
      fixture.detectChanges();
      expect(
        fixture.nativeElement.querySelector('.conversation-item.active .unread-badge'),
      ).toBeNull();
    }
  });

  it('shows real empty state and retryable error state in an API session', () => {
    authService.login({ email: 'driver@estaciona.ai', password: 'secret' }).subscribe();
    httpTesting.expectOne(`${API_URL}/auth/login`).flush({
      token: 'jwt-page',
      userId: 'driver-1',
      name: 'Motorista',
      email: 'driver@estaciona.ai',
    });

    fixture = TestBed.createComponent(ChatPage);
    component = fixture.componentInstance;
    fixture.detectChanges();

    httpTesting.expectOne(`${API_URL}/chat/rooms`).flush([]);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Você ainda não possui conversas ativas');

    component.onRetryLoad();
    httpTesting
      .expectOne(`${API_URL}/chat/rooms`)
      .flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.pane-retry-btn')).toBeTruthy();
  });

  it('opens the booking chat room when ?bookingId is provided in query params', () => {
    authService.login({ email: 'driver@estaciona.ai', password: 'secret' }).subscribe();
    httpTesting.expectOne(`${API_URL}/auth/login`).flush({
      token: 'jwt-page',
      userId: 'driver-1',
      name: 'Motorista',
      email: 'driver@estaciona.ai',
    });

    queryParamMap$.next(convertToParamMap({ bookingId: 'booking-abc' }));
    fixture = TestBed.createComponent(ChatPage);
    component = fixture.componentInstance;
    fixture.detectChanges();

    httpTesting.expectOne(`${API_URL}/chat/rooms`).flush([]);
    const openReq = httpTesting.expectOne(`${API_URL}/chat/booking/booking-abc`);
    expect(openReq.request.method).toBe('POST');
    openReq.flush({
      roomId: 'room-abc',
      bookingId: 'booking-abc',
      driverId: 'driver-1',
      ownerId: 'owner-abc',
      createdAt: '2026-12-04T11:00:00Z',
    });
    httpTesting.expectOne(`${API_URL}/users/owner-abc`).flush({
      id: 'owner-abc',
      name: 'João Dono',
      email: 'joao@estaciona.ai',
    });
    httpTesting.expectOne(`${API_URL}/chat/rooms/room-abc/messages`).flush([]);
    fixture.detectChanges();

    expect(component.chatService.activeConversation()?.id).toBe('room-abc');
    expect(fixture.nativeElement.textContent).toContain('João Dono');
  });
});
