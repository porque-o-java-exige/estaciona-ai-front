export type ContactStatus = 'online' | 'busy' | 'away';

export interface ChatRoomResponse {
  roomId: string;
  bookingId: string;
  driverId: string;
  ownerId: string;
  createdAt: string;
}

export interface ChatMessageResponse {
  messageId: string;
  roomId: string;
  senderId: string;
  content: string;
  createdAt: string;
}

export interface SendChatMessageRequest {
  roomId: string;
  content: string;
  senderId?: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  timestamp: string;
  isMine: boolean;
  createdAt?: string;
  pending?: boolean;
}

export interface ChatConversation {
  id: string;
  bookingId?: string;
  otherUserId?: string;
  contactName: string;
  avatarUrl: string;
  status: ContactStatus;
  lastMessage: string;
  lastTime: string;
  unreadCount: number;
  messages: ChatMessage[];
  createdAt?: string;
  lastMessageId?: string;
  lastMessageCreatedAt?: string;
}
