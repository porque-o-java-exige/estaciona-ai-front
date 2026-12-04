import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Avatar } from './avatar';

describe('Avatar', () => {
  let fixture: ComponentFixture<Avatar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Avatar],
    }).compileComponents();

    fixture = TestBed.createComponent(Avatar);
    fixture.componentRef.setInput('src', 'https://example.com/avatar.jpg');
    fixture.componentRef.setInput('alt', 'Pessoa');
    fixture.componentRef.setInput('size', 64);
    fixture.componentRef.setInput('status', 'online');
    fixture.detectChanges();
  });

  it('should render the avatar and status at the requested size', () => {
    const host: HTMLElement = fixture.nativeElement;

    expect(host.querySelector('.avatar-image')?.getAttribute('alt')).toBe('Pessoa');
    expect(host.querySelector('.avatar-status')).toBeTruthy();
    expect(host.style.width).toBe('64px');
    expect(host.style.height).toBe('64px');
  });

  it('should render the verified badge from the available image asset', () => {
    fixture.componentRef.setInput('verified', true);
    fixture.detectChanges();

    const badge: HTMLImageElement | null =
      fixture.nativeElement.querySelector('.avatar-verified');

    expect(badge?.getAttribute('src')).toBe('assets/icons/svg/check-circle-icon.svg');
  });

  it('should render initials fallback without an img element when src is empty', () => {
    fixture.componentRef.setInput('src', '');
    fixture.componentRef.setInput('name', 'Ana Souza');
    fixture.detectChanges();

    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('.avatar-image')).toBeNull();
    expect(host.querySelector('.avatar-fallback')?.textContent?.trim()).toBe('AS');
  });

  it('should fall back to initials when the image fails to load and recover on a new src', () => {
    const host: HTMLElement = fixture.nativeElement;
    const img = host.querySelector('.avatar-image') as HTMLImageElement | null;
    expect(img).not.toBeNull();

    img?.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(host.querySelector('.avatar-image')).toBeNull();
    expect(host.querySelector('.avatar-fallback')?.textContent?.trim()).toBe('PE');

    fixture.componentRef.setInput('src', 'https://example.com/recovered.jpg');
    fixture.detectChanges();

    expect(host.querySelector('.avatar-image')?.getAttribute('src')).toBe(
      'https://example.com/recovered.jpg',
    );
  });
});
