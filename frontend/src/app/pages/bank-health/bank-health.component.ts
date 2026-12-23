import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ExtrasService } from '../../services/extras.service';
import { BankHealth } from '../../models/bank-health.model';

@Component({
  selector: 'app-bank-health',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './bank-health.component.html',
  styleUrl: './bank-health.component.scss'
})
export class BankHealthComponent implements OnInit {
  private readonly extras = inject(ExtrasService);
  data = signal<BankHealth | null>(null);
  loading = signal(true);

  ngOnInit(): void {
    this.extras.bankHealth().subscribe({
      next: d => { this.data.set(d); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }

  pct(part: number, whole: number): string {
    if (whole === 0) return '0%';
    return Math.round((part / whole) * 100) + '%';
  }
}
