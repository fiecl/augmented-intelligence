import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ExtrasV2Service } from '../../services/extras-v2.service';
import { AchievementCatalogItem } from '../../models/extras-v2.model';

@Component({
  selector: 'app-achievements',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './achievements.component.html',
  styleUrl: './achievements.component.scss'
})
export class AchievementsComponent implements OnInit {
  private readonly svc = inject(ExtrasV2Service);
  catalog = signal<AchievementCatalogItem[]>([]);
  loading = signal(true);

  ngOnInit(): void {
    this.svc.achievementCatalog().subscribe({
      next: list => { this.catalog.set(list); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }
  earnedCount(): number { return this.catalog().filter(a => a.earned).length; }
}
