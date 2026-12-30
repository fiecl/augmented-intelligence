import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './services/auth.service';
import { Theme, ThemeService } from './services/theme.service';
import { StreakService } from './services/streak.service';
import { ToastHostComponent } from './components/toast-host/toast-host.component';
import { ScrollToTopComponent } from './components/scroll-to-top/scroll-to-top.component';
import { KeyboardShortcutsComponent } from './components/keyboard-shortcuts/keyboard-shortcuts.component';
import { HamburgerMenuComponent } from './components/hamburger-menu/hamburger-menu.component';
import { QuickAddFabComponent } from './components/quick-add-fab/quick-add-fab.component';
import { UnfinishedExamBannerComponent } from './components/unfinished-exam-banner/unfinished-exam-banner.component';
import { GlobalSearchComponent } from './components/global-search/global-search.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterOutlet, RouterLink, RouterLinkActive, ToastHostComponent, ScrollToTopComponent, KeyboardShortcutsComponent, GlobalSearchComponent, QuickAddFabComponent, UnfinishedExamBannerComponent, HamburgerMenuComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  constructor() {
    // Refresh streak whenever we know we're logged in
    if (this.auth.getToken()) this.streak.refresh();
  }

  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  readonly streak = inject(StreakService);

  readonly themeOptions: { value: Theme; label: string; icon: string }[] = [
    { value: 'light',  label: 'Light',  icon: '☀️' },
    { value: 'dark',   label: 'Dark',   icon: '🌙' },
    { value: 'galaxy', label: 'Galaxy', icon: '🌌' }
  ];

  logout(): void { this.auth.logout(); }

  setTheme(t: Theme): void { this.theme.set(t); }
}
