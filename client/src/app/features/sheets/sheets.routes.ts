import type { Routes } from '@angular/router';

/** /my-sheets */
export const MY_SHEETS_ROUTES: Routes = [
  {
    path: '',
    title: 'Mes fiches · StudyShare',
    loadComponent: () => import('./pages/my-sheets/my-sheets.page').then((m) => m.MySheetsPage),
  },
];

/** /sheets/… (les chemins fixes comme « new » avant « :sheetId ») */
export const SHEETS_ROUTES: Routes = [
  {
    path: 'new',
    title: 'Nouvelle fiche · StudyShare',
    loadComponent: () => import('./pages/sheet-form/sheet-form.page').then((m) => m.SheetFormPage),
  },
  {
    path: ':sheetId',
    title: 'Fiche · StudyShare',
    loadComponent: () =>
      import('./pages/sheet-detail/sheet-detail.page').then((m) => m.SheetDetailPage),
  },
  {
    path: ':sheetId/edit',
    title: 'Modifier la fiche · StudyShare',
    loadComponent: () => import('./pages/sheet-form/sheet-form.page').then((m) => m.SheetFormPage),
  },
];
