import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { combineLatest } from 'rxjs';
import { ChatConversationList } from '../../components/organisms/chat-conversation-list/chat-conversation-list';
import { ChatMessageThread } from '../../components/organisms/chat-message-thread/chat-message-thread';
import { ChatService } from '../../services/chat.service';

@Component({
  selector: 'app-chat-page',
  standalone: true,
  imports: [ChatConversationList, ChatMessageThread],
  templateUrl: './chat-page.html',
  styleUrl: './chat-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatPage implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  readonly chatService = inject(ChatService);

  ngOnInit(): void {
    this.chatService.loadRooms();
    this.chatService.startPolling();

    combineLatest([this.route.paramMap, this.route.queryParamMap])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([paramMap, queryParamMap]) => {
        const bookingId = queryParamMap.get('bookingId');
        const idParam = paramMap.get('id');
        const isMessagesRoute = this.route.snapshot.routeConfig?.path?.includes('mensagens');

        if (bookingId) {
          this.chatService.openRoomForBooking(bookingId).subscribe();
        } else if (idParam) {
          this.chatService.selectConversation(idParam);
        } else if (isMessagesRoute) {
          this.chatService.mobileThreadOpen.set(true);
        } else {
          this.chatService.mobileThreadOpen.set(false);
        }
      });
  }

  ngOnDestroy(): void {
    this.chatService.stopPolling();
  }

  onSelectConversation = (conversationId: string): void => {
    this.chatService.selectConversation(conversationId);
  };

  onBackToList = (): void => {
    this.chatService.closeMobileThread();
  };

  onRetryLoad = (): void => {
    this.chatService.loadRooms(false);
  };

  onSendMessage = (text: string): void => {
    this.chatService.sendMessage(text).subscribe();
  };
}
