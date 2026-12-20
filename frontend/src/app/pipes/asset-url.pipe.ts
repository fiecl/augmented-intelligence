import { Pipe, PipeTransform } from '@angular/core';
import { environment } from '../../environments/environment';

/**
 * Resolves an asset URL for rendering.
 *
 * - If the URL is empty / null → returns empty string
 * - If the URL is already absolute (http://, https://, data:) → returns as-is
 * - If the URL starts with `/uploads/` or `/api/` → prepends `environment.apiBaseUrl`
 *   so the browser hits the backend directly instead of the frontend's nginx
 * - Other relative URLs (like data: for inline previews) → returns as-is
 *
 * Keeps stored URLs portable: the DB still holds `/uploads/abc.png`, the pipe
 * resolves it to `http://localhost:8080/uploads/abc.png` only at render time.
 */
@Pipe({
  name: 'assetUrl',
  standalone: true,
  pure: true,
})
export class AssetUrlPipe implements PipeTransform {
  transform(url: string | null | undefined): string {
    if (!url) return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    // Already absolute?
    if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
    // Backend-served asset?
    if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/api/')) {
      return environment.apiBaseUrl + trimmed;
    }
    return trimmed;
  }
}
