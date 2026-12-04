import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from './auth.service';
import { CHAT_POLLING_INTERVAL_MS, ChatService } from './chat.service';

const API_URL = 'https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net';

describe('ChatService', () => {
  let service: ChatService;
  let authService: AuthService;
  let httpTesting: HttpTestingController;

  function loginApiUser(userId = 'driver-1'): void {
    authService.login({ email: 'driver@estaciona.ai', password: 'secret' }).subscribe();
    httpTesting.expectOne(`${API_URL}/auth/login`).flush({
      token: 'jwt-chat-test',
      userId,
      name: 'Motorista Teste',
      email: 'driver@estaciona.ai',
    });
  }

  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    authService = TestBed.inject(AuthService);
    service = TestBed.inject(ChatService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    service.stopPolling();
    authService.clearSession();
    httpTesting.verify();
    window.localStorage.clear();
    vi.useRealTimers();
  });

  it('loads and enriches rooms from API with peer profiles, messages, and local unread counts', () => {
    loginApiUser('driver-1');
    service.loadRooms();

    httpTesting.expectOne(`${API_URL}/chat/rooms`).flush([
      {
        roomId: 'room-1',
        bookingId: 'booking-1',
        driverId: 'driver-1',
        ownerId: 'owner-1',
        createdAt: '2026-12-04T10:00:00Z',
      },
      {
        roomId: 'room-2',
        bookingId: 'booking-2',
        driverId: 'driver-1',
        ownerId: 'owner-1',
        createdAt: '2026-12-04T09:00:00Z',
      },
    ]);

    const userReq = httpTesting.expectOne(`${API_URL}/users/owner-1`);
    userReq.flush({
      id: 'owner-1',
      name: 'Carlos Proprietário',
      email: 'carlos@estaciona.ai',
      photoUrl: 'https://blob.example/carlos.jpg',
    });

    httpTesting.expectOne(`${API_URL}/chat/rooms/room-1/messages`).flush([
      {
        messageId: 'm-1',
        roomId: 'room-1',
        senderId: 'driver-1',
        content: 'Estou chegando',
        createdAt: '2026-12-04T10:05:00Z',
      },
      {
        messageId: 'm-2',
        roomId: 'room-1',
        senderId: 'owner-1',
        content: 'Portão aberto!',
        createdAt: '2026-12-04T10:06:00Z',
      },
    ]);

    httpTesting.expectOne(`${API_URL}/chat/rooms/room-2/messages`).flush([]);

    expect(service.usingMockChat()).toBe(false);
    expect(service.conversations()).toHaveLength(2);
    expect(service.conversations()[0]).toMatchObject({
      id: 'room-1',
      bookingId: 'booking-1',
      contactName: 'Carlos Proprietário',
      avatarUrl: 'https://blob.example/carlos.jpg',
      lastMessage: 'Portão aberto!',
      unreadCount: 1,
    });
    expect(service.unreadMessagesCount()).toBe(1);

    service.selectConversation('room-1');
    httpTesting.expectOne(`${API_URL}/chat/rooms/room-1/messages`).flush([
      {
        messageId: 'm-1',
        roomId: 'room-1',
        senderId: 'driver-1',
        content: 'Estou chegando',
        createdAt: '2026-12-04T10:05:00Z',
      },
      {
        messageId: 'm-2',
        roomId: 'room-1',
        senderId: 'owner-1',
        content: 'Portão aberto!',
        createdAt: '2026-12-04T10:06:00Z',
      },
    ]);

    expect(service.unreadMessagesCount()).toBe(0);
    expect(window.localStorage.getItem('estaciona-ai-chat-seen:driver-1')).toContain('m-2');
  });

  it('keeps real empty list and surfaces API errors without mock fallback in API session', () => {
    loginApiUser('driver-2');
    service.loadRooms();

    httpTesting.expectOne(`${API_URL}/chat/rooms`).flush([]);
    expect(service.conversations()).toEqual([]);
    expect(service.activeConversation()).toBeNull();
    expect(service.errorMessage()).toBeNull();

    service.loadRooms();
    httpTesting
      .expectOne(`${API_URL}/chat/rooms`)
      .flush({ message: 'Falha no serviço de chat' }, { status: 500, statusText: 'Server Error' });

    expect(service.conversations()).toEqual([]);
    expect(service.errorMessage()).toBe('Falha no serviço de chat');
  });

  it('uses local mock conversations only in mock demo session', async () => {
    authService.signInWithMockUser();
    service.loadRooms();

    expect(service.usingMockChat()).toBe(true);
    expect(service.conversations().length).toBeGreaterThan(0);

    const activeBefore = service.activeConversation()!;
    const ok = await firstValueFrom(service.sendMessage('Mensagem local demo'));
    expect(ok).toBe(true);
    expect(service.activeConversation()?.messages.length).toBe(activeBefore.messages.length + 1);
  });

  it('opens or creates a room via POST /chat/booking/{bookingId}', async () => {
    loginApiUser('driver-3');

    const roomPromise = firstValueFrom(service.openRoomForBooking('booking-99'));
    const postReq = httpTesting.expectOne(`${API_URL}/chat/booking/booking-99`);
    expect(postReq.request.method).toBe('POST');
    postReq.flush({
      roomId: 'room-99',
      bookingId: 'booking-99',
      driverId: 'driver-3',
      ownerId: 'owner-99',
      createdAt: '2026-12-04T12:00:00Z',
    });

    httpTesting.expectOne(`${API_URL}/users/owner-99`).flush({
      id: 'owner-99',
      name: 'Marina Dona',
      email: 'marina@estaciona.ai',
    });
    httpTesting.expectOne(`${API_URL}/chat/rooms/room-99/messages`).flush([]);

    const room = await roomPromise;
    expect(room?.roomId).toBe('room-99');
    expect(service.activeConversation()?.id).toBe('room-99');
    expect(service.activeConversation()?.contactName).toBe('Marina Dona');
    expect(service.mobileThreadOpen()).toBe(true);
  });

  it('sends messages optimistically via POST /chat/messages and rolls back on failure', async () => {
    loginApiUser('driver-4');
    service.loadRooms();
    httpTesting.expectOne(`${API_URL}/chat/rooms`).flush([
      {
        roomId: 'room-4',
        bookingId: 'booking-4',
        driverId: 'driver-4',
        ownerId: 'owner-4',
        createdAt: '2026-12-04T10:00:00Z',
      },
    ]);
    httpTesting.expectOne(`${API_URL}/users/owner-4`).flush({
      id: 'owner-4',
      name: 'Pedro',
      email: 'pedro@estaciona.ai',
    });
    httpTesting.expectOne(`${API_URL}/chat/rooms/room-4/messages`).flush([]);

    const sendOkPromise = firstValueFrom(service.sendMessage('Olá Pedro!'));
    expect(service.activeConversation()?.messages).toHaveLength(1);
    expect(service.activeConversation()?.messages[0].pending).toBe(true);

    const postMsgReq = httpTesting.expectOne(`${API_URL}/chat/messages`);
    expect(postMsgReq.request.method).toBe('POST');
    expect(postMsgReq.request.body).toEqual({
      roomId: 'room-4',
      content: 'Olá Pedro!',
      senderId: 'driver-4',
    });
    postMsgReq.flush({
      messageId: 'msg-real-1',
      roomId: 'room-4',
      senderId: 'driver-4',
      content: 'Olá Pedro!',
      createdAt: '2026-12-04T10:15:00Z',
    });

    expect(await sendOkPromise).toBe(true);
    expect(service.activeConversation()?.messages[0]).toMatchObject({
      id: 'msg-real-1',
      text: 'Olá Pedro!',
      isMine: true,
    });

    const sendFailPromise = firstValueFrom(service.sendMessage('Vai falhar'));
    expect(service.activeConversation()?.messages).toHaveLength(2);
    httpTesting
      .expectOne(`${API_URL}/chat/messages`)
      .flush(null, { status: 500, statusText: 'Server Error' });

    expect(await sendFailPromise).toBe(false);
    expect(service.activeConversation()?.messages).toHaveLength(1);
    expect(service.sendErrorMessage()).toBe(
      'Não foi possível enviar a mensagem agora. Tente novamente.',
    );
  });

  it('polls active room messages every 10s and stops polling cleanly', () => {
    vi.useFakeTimers();
    loginApiUser('driver-5');
    service.loadRooms();

    httpTesting.expectOne(`${API_URL}/chat/rooms`).flush([
      {
        roomId: 'room-5',
        bookingId: 'booking-5',
        driverId: 'driver-5',
        ownerId: 'owner-5',
        createdAt: '2026-12-04T10:00:00Z',
      },
    ]);
    httpTesting.expectOne(`${API_URL}/users/owner-5`).flush({
      id: 'owner-5',
      name: 'Ana',
      email: 'ana@estaciona.ai',
    });
    httpTesting.expectOne(`${API_URL}/chat/rooms/room-5/messages`).flush([]);

    service.startPolling();
    vi.advanceTimersByTime(CHAT_POLLING_INTERVAL_MS);

    const pollReq = httpTesting.expectOne(`${API_URL}/chat/rooms/room-5/messages`);
    pollReq.flush([
      {
        messageId: 'm-poll-1',
        roomId: 'room-5',
        senderId: 'owner-5',
        content: 'Chegou!',
        createdAt: '2026-12-04T10:20:00Z',
      },
    ]);

    expect(service.activeConversation()?.messages).toHaveLength(1);
    expect(service.activeConversation()?.unreadCount).toBe(0);

    service.stopPolling();
    vi.advanceTimersByTime(CHAT_POLLING_INTERVAL_MS * 3);
    httpTesting.expectNone(`${API_URL}/chat/rooms/room-5/messages`);
  });
});
