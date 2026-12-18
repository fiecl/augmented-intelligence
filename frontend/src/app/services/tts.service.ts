import { Injectable, signal } from '@angular/core';

/** Browser-native text-to-speech. No external deps or network calls. */
@Injectable({ providedIn: 'root' })
export class TtsService {
  readonly speaking = signal(false);
  readonly supported = typeof window !== 'undefined'
                    && 'speechSynthesis' in window;

  speak(text: string): void {
    if (!this.supported || !text) return;
    this.stop();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.0;
    u.pitch = 1.0;
    u.onend = () => this.speaking.set(false);
    u.onerror = () => this.speaking.set(false);
    this.speaking.set(true);
    window.speechSynthesis.speak(u);
  }

  stop(): void {
    if (!this.supported) return;
    window.speechSynthesis.cancel();
    this.speaking.set(false);
  }
}
