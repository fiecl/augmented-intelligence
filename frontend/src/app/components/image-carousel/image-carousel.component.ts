import { Component, Input, HostListener, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AssetUrlPipe } from '../../pipes/asset-url.pipe';

/**
 * Rotatable image carousel.
 * - Shows one image at a time
 * - Previous / Next buttons + dots
 * - ← / → arrow keys when focused
 * - Click a dot to jump
 * - Gracefully handles 0, 1, or N images
 */
@Component({
  selector: 'app-image-carousel',
  standalone: true,
  imports: [CommonModule, AssetUrlPipe],
  templateUrl: './image-carousel.component.html',
  styleUrl: './image-carousel.component.scss'
})
export class ImageCarouselComponent {
  @Input({ required: true }) set images(urls: string[] | null | undefined) {
    this._images = urls ?? [];
    if (this.index() >= this._images.length) this.index.set(0);
  }
  get images(): string[] { return this._images; }
  private _images: string[] = [];

  @Input() alt = 'Question image';
  @Input() maxHeight = 320;

  index = signal(0);

  readonly current = computed(() => this._images[this.index()] ?? null);
  readonly hasMultiple = computed(() => this._images.length > 1);
  readonly count = computed(() => this._images.length);

  next(): void {
    if (this._images.length === 0) return;
    this.index.update(i => (i + 1) % this._images.length);
  }

  prev(): void {
    if (this._images.length === 0) return;
    this.index.update(i => (i - 1 + this._images.length) % this._images.length);
  }

  jumpTo(i: number): void {
    if (i < 0 || i >= this._images.length) return;
    this.index.set(i);
  }

  @HostListener('keydown.arrowleft')
  onLeftKey(): void { this.prev(); }

  @HostListener('keydown.arrowright')
  onRightKey(): void { this.next(); }
}
