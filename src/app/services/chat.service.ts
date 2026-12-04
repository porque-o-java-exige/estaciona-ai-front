import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import {
  Observable,
  Subscription,
  catchError,
  finalize,
  forkJoin,
  map,
  of,
  switchMap,
  tap,
} from 'rxjs';
import {
  ChatConversation,
  ChatMessage,
  ChatMessageResponse,
  ChatRoomResponse,
  SendChatMessageRequest,
} from '../interfaces/chat.interface';
import { ApiUserResponse } from '../interfaces/user.interface';
import { API_BASE_URL } from './api-base-url';
import { AuthService } from './auth.service';
import { GarageService } from './garage.service';
import { UserService } from './user-service';

export const CHAT_POLLING_INTERVAL_MS = 10_000;
const ROOMS_REFRESH_EVERY_TICKS = 3;
const CHAT_SEEN_STORAGE_PREFIX = 'estaciona-ai-chat-seen:';
const DEFAULT_CHAT_AVATAR_URL =
  'https://estacionaaistorage.blob.core.windows.net/estaciona-ai-images/users/user.png';
const EMPTY_ROOM_PREVIEW = 'Toque para iniciar a conversa...';

interface SeenRoomRecord {
  lastSeenAt: string;
  lastSeenMessageId?: string;
}

const INITIAL_CONVERSATIONS: ChatConversation[] = [
  {
    id: 'conv-01',
    contactName: 'Francisco',
    avatarUrl: 'assets/images/png/chat-francisco-avatar.png',
    status: 'online',
    lastMessage: 'Combinado, obrigado! Até mais.',
    lastTime: '14:36',
    unreadCount: 0,
    messages: [
      {
        id: 'msg-101',
        senderId: 'contact',
        text: 'Oi! Confirmei sua reserva para hoje, das 15h às 17h.',
        timestamp: '14:26',
        isMine: false,
      },
      {
        id: 'msg-102',
        senderId: 'me',
        text: 'Perfeito, obrigado. A entrada é pela Rua Haddock Lobo?',
        timestamp: '14:28',
        isMine: true,
      },
      {
        id: 'msg-103',
        senderId: 'contact',
        text: 'Isso mesmo. O portão tem uma placa azul; me chama quando estiver chegando.',
        timestamp: '14:30',
        isMine: false,
      },
      {
        id: 'msg-104',
        senderId: 'me',
        text: 'Obrigado! Te aviso quando chegar.',
        timestamp: '14:32',
        isMine: true,
      },
      {
        id: 'msg-105',
        senderId: 'contact',
        text: 'Pode me chamar por aqui assim que estiver chegando.',
        timestamp: '14:34',
        isMine: false,
      },
      {
        id: 'msg-106',
        senderId: 'me',
        text: 'Combinado, obrigado! Até mais.',
        timestamp: '14:36',
        isMine: true,
      },
    ],
  },
  {
    id: 'conv-02',
    contactName: 'Camila Rocha',
    avatarUrl: 'assets/images/png/chat-woman-avatar.png',
    status: 'online',
    lastMessage: 'Perfeito, obrigada!',
    lastTime: '13:53',
    unreadCount: 0,
    messages: [
      {
        id: 'msg-201',
        senderId: 'contact',
        text: 'Olá! Vi sua reserva para amanhã. Você precisa de uma vaga coberta?',
        timestamp: '13:39',
        isMine: false,
      },
      {
        id: 'msg-202',
        senderId: 'me',
        text: 'Sim, por favor. Vou chegar por volta das 9h.',
        timestamp: '13:41',
        isMine: true,
      },
      {
        id: 'msg-203',
        senderId: 'contact',
        text: 'Sem problema! A entrada fica na Alameda Santos, ao lado da guarita.',
        timestamp: '13:44',
        isMine: false,
      },
      {
        id: 'msg-204',
        senderId: 'me',
        text: 'Ótimo. Preciso avisar alguém quando chegar?',
        timestamp: '13:46',
        isMine: true,
      },
      {
        id: 'msg-205',
        senderId: 'contact',
        text: 'Vou deixar o controle na portaria. É só informar seu nome.',
        timestamp: '13:48',
        isMine: false,
      },
      {
        id: 'msg-206',
        senderId: 'me',
        text: 'Perfeito, obrigada!',
        timestamp: '13:49',
        isMine: true,
      },
      {
        id: 'msg-207',
        senderId: 'contact',
        text: 'Isso mesmo. É só informar seu nome na portaria.',
        timestamp: '13:51',
        isMine: false,
      },
      {
        id: 'msg-208',
        senderId: 'me',
        text: 'Perfeito, obrigada!',
        timestamp: '13:53',
        isMine: true,
      },
    ],
  },
];

function formatMessageTime(iso?: string): string {
  if (!iso) {
    return '';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function toTimestampMs(iso?: string): number {
  if (!iso) {
    return 0;
  }
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

@Injectable({
  providedIn: 'root',
})
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly apiBaseUrl = inject(API_BASE_URL).replace(/\/+$/, '');
  private readonly authService = inject(AuthService);
  private readonly userService = inject(UserService);
  private readonly garageService = inject(GarageService);

  readonly conversations = signal<ChatConversation[]>([]);
  readonly selectedConversationId = signal<string | null>(null);
  readonly mobileThreadOpen = signal<boolean>(false);
  readonly loading = signal<boolean>(false);
  readonly messagesLoading = signal<boolean>(false);
  readonly sending = signal<boolean>(false);
  readonly errorMessage = signal<string | null>(null);
  readonly sendErrorMessage = signal<string | null>(null);

  readonly usingMockChat = computed(() => this.authService.isMockSession());

  readonly totalConversations = computed(() => this.conversations().length);

  readonly unreadMessagesCount = computed(() =>
    this.conversations().reduce((total, conversation) => total + conversation.unreadCount, 0),
  );

  readonly activeConversation = computed<ChatConversation | null>(() => {
    const list = this.conversations();
    if (list.length === 0) {
      return null;
    }
    const selectedId = this.selectedConversationId();
    return list.find((conv) => conv.id === selectedId) ?? list[0] ?? null;
  });

  private readonly userProfileCache = new Map<string, ApiUserResponse>();
  private seenRooms: Record<string, SeenRoomRecord> = {};
  private lastSessionKey = '';
  private roomsRequestSub: Subscription | null = null;
  private messagesRequestSub: Subscription | null = null;
  private pollingTimer: ReturnType<typeof setInterval> | null = null;
  private pollingActive = false;
  private pollingTickCount = 0;

  private readonly handleVisibilityChange = (): void => {
    if (
      !this.pollingActive ||
      typeof document === 'undefined' ||
      document.visibilityState !== 'visible'
    ) {
      return;
    }
    this.refreshActiveRoomMessages(true);
    this.loadRooms(true);
  };

  constructor() {
    this.syncSessionIfNeeded(false);
    effect(() => {
      this.authService.authMode();
      this.authService.authenticatedUser();
      this.syncSessionIfNeeded(true);
    });
  }

  loadRooms = (silent = false): void => {
    this.syncSessionIfNeeded(false);

    if (this.authService.isMockSession()) {
      if (this.conversations().length === 0) {
        this.loadMockConversations();
      }
      return;
    }

    if (this.authService.authMode() !== 'api') {
      return;
    }

    if (!silent) {
      this.loading.set(true);
      this.errorMessage.set(null);
    }

    this.roomsRequestSub?.unsubscribe();
    this.roomsRequestSub = this.http
      .get<ChatRoomResponse[]>(`${this.apiBaseUrl}/chat/rooms`)
      .pipe(
        switchMap((rooms) => this.enrichRooms(Array.isArray(rooms) ? rooms : [])),
        finalize(() => {
          if (!silent) {
            this.loading.set(false);
          }
        }),
      )
      .subscribe({
        next: (enriched) => {
          this.errorMessage.set(null);
          this.conversations.set(enriched);
          const currentSelected = this.selectedConversationId();
          if (enriched.length === 0) {
            this.selectedConversationId.set(null);
          } else if (!currentSelected || !enriched.some((conv) => conv.id === currentSelected)) {
            this.selectedConversationId.set(enriched[0].id);
          }
        },
        error: (error: unknown) => {
          if (!silent || this.conversations().length === 0) {
            this.errorMessage.set(this.getErrorMessage(error, 'load'));
          }
        },
      });
  };

  openRoomForBooking = (
    bookingId: string,
    options: { selectRoom?: boolean } = {},
  ): Observable<ChatRoomResponse | null> => {
    this.syncSessionIfNeeded(false);
    const shouldSelect = options.selectRoom ?? true;
    const cleanBookingId = bookingId.trim();
    if (!cleanBookingId) {
      return of(null);
    }

    if (this.authService.isMockSession() || cleanBookingId.startsWith('mock-booking-')) {
      if (this.conversations().length === 0) {
        this.loadMockConversations();
      }
      if (shouldSelect) {
        const existing =
          this.conversations().find((conv) => conv.bookingId === cleanBookingId) ??
          this.conversations()[0];
        if (existing) {
          this.selectConversation(existing.id);
        }
      }
      return of(null);
    }

    if (this.authService.authMode() !== 'api') {
      return of(null);
    }

    if (shouldSelect) {
      this.errorMessage.set(null);
      this.messagesLoading.set(true);
    }

    return this.http
      .post<ChatRoomResponse>(
        `${this.apiBaseUrl}/chat/booking/${encodeURIComponent(cleanBookingId)}`,
        null,
      )
      .pipe(
        switchMap((room) =>
          this.enrichRooms([room]).pipe(
            tap(([enriched]) => {
              if (!enriched) {
                return;
              }
              const nextConversation: ChatConversation = shouldSelect
                ? { ...enriched, unreadCount: 0 }
                : enriched;
              if (shouldSelect) {
                this.markConversationSeen(nextConversation);
              }
              this.upsertConversation(nextConversation);
              if (shouldSelect) {
                this.selectedConversationId.set(nextConversation.id);
                this.mobileThreadOpen.set(true);
              }
            }),
            map(() => room),
          ),
        ),
        catchError((error: unknown) => {
          if (shouldSelect) {
            this.errorMessage.set(this.getErrorMessage(error, 'open'));
          }
          return of(null);
        }),
        finalize(() => {
          if (shouldSelect) {
            this.messagesLoading.set(false);
          }
        }),
      );
  };

  selectConversation = (conversationId: string): void => {
    const target = this.conversations().find((conv) => conv.id === conversationId);
    this.selectedConversationId.set(conversationId);
    this.mobileThreadOpen.set(true);
    this.sendErrorMessage.set(null);

    if (target) {
      this.markConversationSeen(target);
      this.conversations.update((list) =>
        list.map((conv) => (conv.id === conversationId ? { ...conv, unreadCount: 0 } : conv)),
      );
    }

    if (this.authService.authMode() === 'api' && target) {
      this.refreshRoomMessages(conversationId, false);
    }
  };

  closeMobileThread = (): void => {
    this.mobileThreadOpen.set(false);
  };

  startPolling = (): void => {
    this.syncSessionIfNeeded(false);
    if (this.pollingActive) {
      return;
    }
    this.pollingActive = true;
    this.pollingTickCount = 0;

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }

    if (this.authService.authMode() !== 'api') {
      return;
    }

    this.pollingTimer = setInterval(() => {
      if (!this.pollingActive || this.authService.authMode() !== 'api') {
        return;
      }
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      this.pollingTickCount += 1;
      if (this.activeConversation()) {
        this.refreshActiveRoomMessages(true);
      }
      if (this.pollingTickCount % ROOMS_REFRESH_EVERY_TICKS === 0 || !this.activeConversation()) {
        this.loadRooms(true);
      }
    }, CHAT_POLLING_INTERVAL_MS);
  };

  stopPolling = (): void => {
    this.pollingActive = false;
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
      this.pollingTimer = null;
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    this.messagesRequestSub?.unsubscribe();
    this.messagesRequestSub = null;
  };

  refreshActiveRoomMessages = (silent = true): void => {
    const active = this.activeConversation();
    if (!active || this.authService.authMode() !== 'api') {
      return;
    }
    this.refreshRoomMessages(active.id, silent);
  };

  sendMessage = (text: string): Observable<boolean> => {
    const cleanText = text.trim();
    const active = this.activeConversation();
    if (!cleanText || !active) {
      return of(false);
    }

    this.sendErrorMessage.set(null);

    if (this.authService.isMockSession()) {
      const now = new Date();
      const timeStr = formatMessageTime(now.toISOString());
      const newMessage: ChatMessage = {
        id: `msg-${Date.now()}`,
        senderId: 'me',
        text: cleanText,
        timestamp: timeStr,
        isMine: true,
        createdAt: now.toISOString(),
      };

      this.conversations.update((list) =>
        list.map((conv) =>
          conv.id === active.id
            ? {
                ...conv,
                lastMessage: cleanText,
                lastTime: timeStr,
                messages: [...conv.messages, newMessage],
              }
            : conv,
        ),
      );
      return of(true);
    }

    if (this.authService.authMode() !== 'api' || this.sending()) {
      return of(false);
    }

    const currentUserId = this.authService.authenticatedUser()?.userId ?? '';
    const nowIso = new Date().toISOString();
    const tempId = `temp-${Date.now()}`;
    const optimisticMessage: ChatMessage = {
      id: tempId,
      senderId: currentUserId,
      text: cleanText,
      timestamp: formatMessageTime(nowIso),
      isMine: true,
      createdAt: nowIso,
      pending: true,
    };

    this.conversations.update((list) =>
      this.sortConversations(
        list.map((conv) =>
          conv.id === active.id
            ? {
                ...conv,
                lastMessage: cleanText,
                lastTime: optimisticMessage.timestamp,
                lastMessageCreatedAt: nowIso,
                messages: [...conv.messages, optimisticMessage],
              }
            : conv,
        ),
      ),
    );

    const payload: SendChatMessageRequest = {
      roomId: active.id,
      content: cleanText,
      ...(currentUserId ? { senderId: currentUserId } : {}),
    };

    this.sending.set(true);
    return this.http
      .post<ChatMessageResponse>(`${this.apiBaseUrl}/chat/messages`, payload)
      .pipe(
        tap((saved) => {
          const savedMsg = this.mapMessage(saved, currentUserId);
          this.conversations.update((list) =>
            this.sortConversations(
              list.map((conv) => {
                if (conv.id !== active.id) {
                  return conv;
                }
                const withoutTemp = conv.messages.filter((msg) => msg.id !== tempId);
                const merged = withoutTemp.some((msg) => msg.id === savedMsg.id)
                  ? withoutTemp
                  : [...withoutTemp, savedMsg];
                const updated: ChatConversation = {
                  ...conv,
                  messages: merged,
                  lastMessage: savedMsg.text,
                  lastTime: savedMsg.timestamp,
                  lastMessageId: savedMsg.id,
                  lastMessageCreatedAt: savedMsg.createdAt,
                  unreadCount: 0,
                };
                this.markConversationSeen(updated);
                return updated;
              }),
            ),
          );
        }),
        map(() => true),
        catchError((error: unknown) => {
          this.sendErrorMessage.set(this.getErrorMessage(error, 'send'));
          this.conversations.update((list) =>
            this.sortConversations(
              list.map((conv) => {
                if (conv.id !== active.id) {
                  return conv;
                }
                const remaining = conv.messages.filter((msg) => msg.id !== tempId);
                const last = remaining[remaining.length - 1];
                return {
                  ...conv,
                  messages: remaining,
                  lastMessage: last?.text ?? EMPTY_ROOM_PREVIEW,
                  lastTime: last?.timestamp ?? formatMessageTime(conv.createdAt),
                  lastMessageId: last?.id,
                  lastMessageCreatedAt: last?.createdAt,
                };
              }),
            ),
          );
          return of(false);
        }),
        finalize(() => this.sending.set(false)),
      );
  };

  private syncSessionIfNeeded(autoLoadRooms: boolean): void {
    const mode = this.authService.authMode();
    const userId = this.authService.authenticatedUser()?.userId ?? null;
    const sessionKey = `${mode ?? 'none'}:${userId ?? ''}`;
    if (sessionKey === this.lastSessionKey) {
      return;
    }
    this.lastSessionKey = sessionKey;
    this.handleSessionChange(mode, userId, autoLoadRooms);
  }

  private handleSessionChange(
    mode: 'api' | 'mock' | null,
    userId: string | null,
    autoLoadRooms: boolean,
  ): void {
    this.roomsRequestSub?.unsubscribe();
    this.roomsRequestSub = null;
    this.messagesRequestSub?.unsubscribe();
    this.messagesRequestSub = null;
    this.userProfileCache.clear();
    this.loading.set(false);
    this.messagesLoading.set(false);
    this.sending.set(false);
    this.errorMessage.set(null);
    this.sendErrorMessage.set(null);

    if (mode === 'mock') {
      this.seenRooms = {};
      this.loadMockConversations();
      return;
    }

    if (mode === 'api' && userId) {
      this.seenRooms = this.readSeenRooms(userId);
      this.conversations.set([]);
      this.selectedConversationId.set(null);
      if (autoLoadRooms) {
        this.loadRooms();
      }
      return;
    }

    this.stopPolling();
    this.seenRooms = {};
    this.conversations.set([]);
    this.selectedConversationId.set(null);
    this.mobileThreadOpen.set(false);
  }

  private loadMockConversations(): void {
    const mocks = this.createInitialConversations();
    this.conversations.set(mocks);
    this.selectedConversationId.set(mocks[1]?.id ?? mocks[0]?.id ?? null);
  }

  private refreshRoomMessages(roomId: string, silent: boolean): void {
    if (!silent) {
      this.messagesLoading.set(true);
    }

    const currentUserId = this.authService.authenticatedUser()?.userId ?? '';
    this.messagesRequestSub?.unsubscribe();
    this.messagesRequestSub = this.http
      .get<ChatMessageResponse[]>(
        `${this.apiBaseUrl}/chat/rooms/${encodeURIComponent(roomId)}/messages`,
      )
      .pipe(
        finalize(() => {
          if (!silent) {
            this.messagesLoading.set(false);
          }
        }),
      )
      .subscribe({
        next: (responses) => {
          const remoteMessages = (Array.isArray(responses) ? responses : []).map((msg) =>
            this.mapMessage(msg, currentUserId),
          );
          this.conversations.update((list) =>
            this.sortConversations(
              list.map((conv) => {
                if (conv.id !== roomId) {
                  return conv;
                }
                const merged = this.mergePendingMessages(remoteMessages, conv.messages);
                const last = merged[merged.length - 1];
                const isViewingRoom = this.isRoomActivelyViewed(roomId);
                const updated: ChatConversation = {
                  ...conv,
                  messages: merged,
                  lastMessage: last?.text ?? EMPTY_ROOM_PREVIEW,
                  lastTime: last?.timestamp ?? formatMessageTime(conv.createdAt),
                  lastMessageId: last?.id,
                  lastMessageCreatedAt: last?.createdAt,
                  unreadCount: isViewingRoom
                    ? 0
                    : this.computeUnreadCount(roomId, merged, currentUserId),
                };
                if (isViewingRoom) {
                  this.markConversationSeen(updated);
                }
                return updated;
              }),
            ),
          );
        },
        error: () => {
          // Keep existing messages visible during background polling failures
        },
      });
  }

  private enrichRooms(rooms: ChatRoomResponse[]): Observable<ChatConversation[]> {
    if (rooms.length === 0) {
      return of([]);
    }

    const currentUserId = this.authService.authenticatedUser()?.userId ?? '';
    const roomsWithPeer = rooms.map((room) => ({
      room,
      otherUserId: room.driverId === currentUserId ? room.ownerId : room.driverId,
    }));

    const missingPeerIds = Array.from(
      new Set(
        roomsWithPeer
          .map((item) => item.otherUserId)
          .filter((id) => Boolean(id) && !this.userProfileCache.has(id)),
      ),
    );

    const peerRequests$: Observable<Array<{ id: string; profile: ApiUserResponse | null }>> =
      missingPeerIds.length > 0
        ? forkJoin(
            missingPeerIds.map((userId) =>
              this.userService.getUserById(userId).pipe(
                tap((profile) => this.userProfileCache.set(userId, profile)),
                map((profile) => ({ id: userId, profile })),
                catchError(() => of({ id: userId, profile: null })),
              ),
            ),
          )
        : of([]);

    const messageRequests$ = forkJoin(
      roomsWithPeer.map(({ room }) =>
        this.http
          .get<ChatMessageResponse[]>(
            `${this.apiBaseUrl}/chat/rooms/${encodeURIComponent(room.roomId)}/messages`,
          )
          .pipe(
            map((msgs) => (Array.isArray(msgs) ? msgs : [])),
            catchError(() => of([] as ChatMessageResponse[])),
          ),
      ),
    );

    return forkJoin({
      peers: peerRequests$,
      messagesByRoom: messageRequests$,
    }).pipe(
      map(({ messagesByRoom }) => {
        const existingById = new Map(
          this.conversations().map((conv) => [conv.id, conv] as const),
        );

        const conversations = roomsWithPeer.map(({ room, otherUserId }, index) => {
          const profile = this.userProfileCache.get(otherUserId);
          const remoteMessages = (messagesByRoom[index] ?? []).map((msg) =>
            this.mapMessage(msg, currentUserId),
          );
          const existing = existingById.get(room.roomId);
          const messages = existing
            ? this.mergePendingMessages(remoteMessages, existing.messages)
            : remoteMessages;
          const last = messages[messages.length - 1];
          const isViewingRoom = this.isRoomActivelyViewed(room.roomId);

          const conversation: ChatConversation = {
            id: room.roomId,
            bookingId: room.bookingId,
            otherUserId,
            contactName: profile?.name?.trim() || `Usuário #${otherUserId.slice(0, 6)}`,
            avatarUrl: profile?.photoUrl?.trim() || DEFAULT_CHAT_AVATAR_URL,
            status: 'online',
            lastMessage: last?.text ?? EMPTY_ROOM_PREVIEW,
            lastTime: formatMessageTime(last?.createdAt || room.createdAt),
            unreadCount: isViewingRoom
              ? 0
              : this.computeUnreadCount(room.roomId, messages, currentUserId),
            messages,
            createdAt: room.createdAt,
            lastMessageId: last?.id,
            lastMessageCreatedAt: last?.createdAt,
          };

          if (isViewingRoom) {
            this.markConversationSeen(conversation);
          }

          return conversation;
        });

        return this.sortConversations(conversations);
      }),
    );
  }

  private mergePendingMessages(
    remoteMessages: ChatMessage[],
    existingMessages: ChatMessage[],
  ): ChatMessage[] {
    const pending = existingMessages.filter(
      (msg) =>
        msg.pending &&
        !remoteMessages.some(
          (remote) => remote.senderId === msg.senderId && remote.text === msg.text,
        ),
    );
    return pending.length > 0 ? [...remoteMessages, ...pending] : remoteMessages;
  }

  private mapMessage(response: ChatMessageResponse, currentUserId: string): ChatMessage {
    return {
      id: response.messageId,
      senderId: response.senderId,
      text: response.content,
      timestamp: formatMessageTime(response.createdAt),
      isMine: Boolean(currentUserId) && response.senderId === currentUserId,
      createdAt: response.createdAt,
    };
  }

  private upsertConversation(conversation: ChatConversation): void {
    this.conversations.update((list) => {
      const exists = list.some((item) => item.id === conversation.id);
      const next = exists
        ? list.map((item) => (item.id === conversation.id ? conversation : item))
        : [conversation, ...list];
      return this.sortConversations(next);
    });
  }

  private sortConversations(list: ChatConversation[]): ChatConversation[] {
    return [...list].sort((a, b) => {
      const aTime = toTimestampMs(a.lastMessageCreatedAt || a.createdAt);
      const bTime = toTimestampMs(b.lastMessageCreatedAt || b.createdAt);
      return bTime - aTime;
    });
  }

  private isRoomActivelyViewed(roomId: string): boolean {
    if (!this.pollingActive || this.selectedConversationId() !== roomId) {
      return false;
    }
    return typeof document === 'undefined' || document.visibilityState !== 'hidden';
  }

  private computeUnreadCount(
    roomId: string,
    messages: ChatMessage[],
    currentUserId: string,
  ): number {
    if (messages.length === 0) {
      return 0;
    }

    const seen = this.seenRooms[roomId];
    if (seen) {
      if (seen.lastSeenMessageId) {
        const seenIndex = messages.findIndex((msg) => msg.id === seen.lastSeenMessageId);
        if (seenIndex >= 0) {
          return messages
            .slice(seenIndex + 1)
            .filter((msg) => msg.senderId !== currentUserId).length;
        }
      }
      const seenMs = toTimestampMs(seen.lastSeenAt);
      return messages.filter(
        (msg) => msg.senderId !== currentUserId && toTimestampMs(msg.createdAt) > seenMs,
      ).length;
    }

    let unread = 0;
    for (let idx = messages.length - 1; idx >= 0; idx -= 1) {
      if (messages[idx].senderId === currentUserId) {
        break;
      }
      unread += 1;
    }
    return unread;
  }

  private markConversationSeen(conversation: ChatConversation): void {
    const userId = this.authService.authenticatedUser()?.userId;
    if (!userId || this.authService.authMode() !== 'api') {
      return;
    }

    const lastMessage = conversation.messages[conversation.messages.length - 1];
    const lastSeenAt =
      lastMessage?.createdAt ?? conversation.createdAt ?? new Date().toISOString();

    this.seenRooms[conversation.id] = {
      lastSeenAt,
      ...(lastMessage && !lastMessage.pending ? { lastSeenMessageId: lastMessage.id } : {}),
    };
    this.writeSeenRooms(userId, this.seenRooms);
  }

  private readSeenRooms(userId: string): Record<string, SeenRoomRecord> {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {};
    }
    try {
      const raw = window.localStorage.getItem(`${CHAT_SEEN_STORAGE_PREFIX}${userId}`);
      if (!raw) {
        return {};
      }
      const parsed: unknown = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, SeenRoomRecord>) : {};
    } catch {
      return {};
    }
  }

  private writeSeenRooms(userId: string, data: Record<string, SeenRoomRecord>): void {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    try {
      window.localStorage.setItem(`${CHAT_SEEN_STORAGE_PREFIX}${userId}`, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }
  }

  private getErrorMessage(error: unknown, action: 'load' | 'open' | 'send'): string {
    if (error instanceof HttpErrorResponse) {
      const apiMessage =
        typeof error.error === 'object' &&
        error.error !== null &&
        'message' in error.error &&
        typeof error.error.message === 'string'
          ? error.error.message.trim()
          : '';
      if (apiMessage) {
        return apiMessage;
      }

      if (error.status === 401) {
        return 'Sessão expirada. Faça login novamente.';
      }
      if (error.status === 403) {
        return 'Você não tem permissão para acessar esta conversa.';
      }
      if (error.status === 404) {
        return action === 'open'
          ? 'Reserva não encontrada para abrir o chat.'
          : 'Sala de chat não encontrada.';
      }
      if (error.status === 0) {
        return 'Não foi possível conectar ao servidor de chat. Verifique sua conexão.';
      }
    }

    switch (action) {
      case 'open':
        return 'Não foi possível abrir o chat desta reserva.';
      case 'send':
        return 'Não foi possível enviar a mensagem agora. Tente novamente.';
      default:
        return 'Não foi possível carregar suas conversas. Tente novamente.';
    }
  }

  private createInitialConversations(): ChatConversation[] {
    const conversations = INITIAL_CONVERSATIONS.map((conv) => ({
      ...conv,
      messages: [...conv.messages],
    }));
    const knownContacts = new Set(conversations.map((conversation) => conversation.contactName));

    for (const garage of this.garageService.garages()) {
      if (knownContacts.has(garage.ownerName)) {
        continue;
      }

      const id = `catalog-${garage.ownerName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      const lastMessage = `Na ${garage.name}, avise-me quando estiver chegando.`;
      conversations.push({
        id,
        contactName: garage.ownerName,
        avatarUrl: garage.ownerAvatarUrl,
        status: 'away',
        lastMessage,
        lastTime: 'Agora',
        unreadCount: 1,
        messages: [
          {
            id: `${id}-welcome`,
            senderId: 'contact',
            text: `Olá! Posso ajudar com sua reserva na ${garage.name}.`,
            timestamp: '14:10',
            isMine: false,
          },
          {
            id: `${id}-availability-question`,
            senderId: 'me',
            text: 'Oi! Gostaria de saber se há vaga disponível hoje.',
            timestamp: '14:12',
            isMine: true,
          },
          {
            id: `${id}-availability-answer`,
            senderId: 'contact',
            text: `Sim, temos vagas. O valor por hora é R$${garage.hourlyPrice}.`,
            timestamp: '14:14',
            isMine: false,
          },
          {
            id: `${id}-access-question`,
            senderId: 'me',
            text: 'A vaga é coberta? Como faço para entrar?',
            timestamp: '14:16',
            isMine: true,
          },
          {
            id: `${id}-access-answer`,
            senderId: 'contact',
            text: `A garagem fica em ${garage.address}. A entrada é bem sinalizada.`,
            timestamp: '14:18',
            isMine: false,
          },
          {
            id: `${id}-booking-confirmation`,
            senderId: 'me',
            text: 'Perfeito! Vou fazer a reserva pelo aplicativo.',
            timestamp: '14:20',
            isMine: true,
          },
          {
            id: `${id}-arrival-help`,
            senderId: 'contact',
            text: lastMessage,
            timestamp: 'Agora',
            isMine: false,
          },
        ],
      });
      knownContacts.add(garage.ownerName);
    }

    return conversations;
  }
}
