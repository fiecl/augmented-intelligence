import { Routes } from '@angular/router';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'categories', pathMatch: 'full' },

  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'register',
    loadComponent: () => import('./pages/register/register.component').then(m => m.RegisterComponent)
  },

  {
    path: 'categories',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/categories/categories.component').then(m => m.CategoriesComponent)
  },
  {
    path: 'import',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/import/import.component').then(m => m.ImportComponent)
  },
  {
    path: 'flashcards/:categoryId',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/flashcards/flashcards.component').then(m => m.FlashcardsComponent)
  },
  {
    path: 'manage/:categoryId',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/manage/manage.component').then(m => m.ManageComponent)
  },
  {
    path: 'exam/:categoryId/:mode',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/exam/exam.component').then(m => m.ExamComponent)
  },
  {
    path: 'history',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/history/history.component').then(m => m.HistoryComponent)
  },
  {
    path: 'stats',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/stats/stats.component').then(m => m.StatsComponent)
  },
  {
    path: 'history/:sessionId',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/history-detail/history-detail.component').then(m => m.HistoryDetailComponent)
  },
  {
    path: 'import-csv',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/import-csv/import-csv.component').then(m => m.ImportCsvComponent)
  },
  {
    path: 'reports',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/reports/reports.component').then(m => m.ReportsComponent)
  },
  {
    path: 'geography',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/geography/geography.component').then(m => m.GeographyComponent)
  },
  {
    path: 'question-analytics',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/question-analytics/question-analytics.component').then(m => m.QuestionAnalyticsComponent)
  },

  { path: '**', redirectTo: 'categories' }
];
