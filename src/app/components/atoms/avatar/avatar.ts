import { Component, computed, input, signal } from '@angular/core';

export type AvatarStatus = 'online' | 'busy' | 'away';

@Component({
  selector: 'app-avatar',
  standalone: true,
  templateUrl: './avatar.html',
  styleUrl: './avatar.scss',
  host: {
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
  },
})
export class Avatar {
  src = input<string | null | undefined>('');
  alt = input<string>('');
  name = input<string>('');
  size = input<number>(48);
  status = input<AvatarStatus | null>(null);
  verified = input<boolean>(false);

  private readonly failedSrc = signal<string | null>(null);

  protected readonly normalizedSrc = computed(() => this.src()?.trim() ?? '');

  protected readonly hasImage = computed(() => {
    const src = this.normalizedSrc();
    return src.length > 0 && this.failedSrc() !== src;
  });

  protected readonly accessibleLabel = computed(
    () => this.alt().trim() || this.name().trim() || 'Avatar do usuário',
  );

  protected readonly initials = computed(() => {
    const rawName = (this.name().trim() || this.alt().trim())
      .replace(/^Foto de\s+/i, '')
      .trim();
    if (!rawName) {
      return '?';
    }
    const parts = rawName.split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  });

  protected readonly fallbackFontSize = computed(() =>
    Math.max(12, Math.round(this.size() * 0.38)),
  );

  protected onImageError(): void {
    this.failedSrc.set(this.normalizedSrc());
  }
}
