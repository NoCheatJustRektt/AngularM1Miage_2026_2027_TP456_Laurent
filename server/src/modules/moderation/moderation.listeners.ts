// Tient les signalements à jour à partir des événements du bus (ADR-011).
import { on } from '../../core/events.js';
import { deleteSheetReports } from './moderation.service.js';

let registered = false;

/** Abonne la modération aux événements ; sans effet si c'est déjà fait. */
export function registerModerationListeners(): void {
  if (registered) return;
  registered = true;

  on('sheet.deleted', ({ sheetId }) => deleteSheetReports(sheetId));
}
