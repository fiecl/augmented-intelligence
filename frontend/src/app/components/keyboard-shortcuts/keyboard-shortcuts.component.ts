import { Component, HostListener, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

interface Shortcut { keys: string; description: string; context: string; }

@Component({
  selector: 'app-keyboard-shortcuts',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './keyboard-shortcuts.component.html',
  styleUrl: './keyboard-shortcuts.component.scss'
})
export class KeyboardShortcutsComponent {
  open = signal(false);

  readonly shortcuts: Shortcut[] = [
    { keys: '?',       description: 'Show/hide this cheatsheet',             context: 'Global' },
    { keys: '/',       description: 'Open global question search',            context: 'Global' },
    { keys: 'Ctrl+K',  description: 'Open global question search',            context: 'Global' },
    { keys: 'Ctrl+Shift+N', description: 'Quick-add a new question',          context: 'Global' },
    { keys: 'Esc',     description: 'Close dialogs / exit fullscreen',        context: 'Global' },
    { keys: '1 – 9',   description: 'Pick answer choice by number',          context: 'Exam (MC/MS)' },
    { keys: 'T / F',   description: 'Pick True or False',                     context: 'Exam (True/False)' },
    { keys: 'Enter',   description: 'Submit answer / advance',                context: 'Exam' },
    { keys: '←  →',    description: 'Previous / Next image in carousel',    context: 'Exam / Flashcards' },
    { keys: 'Space',   description: 'Flip card',                              context: 'Flashcards' },
    { keys: 'Click row', description: 'Open per-session detail',             context: 'QuickFire stats' },
    { keys: 'Scroll',  description: 'Zoom map',                               context: 'Geography' },
    { keys: 'Drag',    description: 'Pan map / rotate globe',                 context: 'Geography' },
    { keys: '+ / −',   description: 'Zoom in / out',                          context: 'Geography' },
    { keys: '↑',       description: 'Jump to top of page',                    context: 'Any page (via FAB)' },
  ];

  @HostListener('window:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement;
    const isInInput = target.matches('input, textarea, [contenteditable]');
    if (!isInInput && e.key === '?' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      this.toggle();
    } else if (e.key === 'Escape' && this.open()) {
      this.open.set(false);
    }
  }

  toggle(): void { this.open.update(v => !v); }
  close(): void { this.open.set(false); }
}
