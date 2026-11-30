// Enregistre les activités à partir des événements du bus (ADR-011).
import { on } from '../../core/events.js';
import { ActivityModel } from './activity.model.js';

let registered = false;

/** Abonne le fil d'activité aux événements ; sans effet si c'est déjà fait. */
export function registerActivityListeners(): void {
  if (registered) return;
  registered = true;

  on('sheet.published', async ({ actorId, sheetId }) => {
    // Une seule activité par fiche : une republication remplace la précédente.
    await ActivityModel.deleteMany({ type: 'sheet.published', sheet: sheetId });
    await ActivityModel.create({ type: 'sheet.published', actor: actorId, sheet: sheetId });
  });

  on('sheet.deleted', async ({ sheetId }) => {
    await ActivityModel.deleteMany({ sheet: sheetId });
  });

  on('friendship.accepted', async ({ actorId, targetUserId }) => {
    await ActivityModel.create({
      type: 'friendship.accepted',
      actor: actorId,
      targetUser: targetUserId,
    });
  });

  on('friendship.removed', async ({ userId, otherUserId }) => {
    // « Sont maintenant amis » n'est plus vrai.
    await ActivityModel.deleteMany({
      type: 'friendship.accepted',
      $or: [
        { actor: userId, targetUser: otherUserId },
        { actor: otherUserId, targetUser: userId },
      ],
    });
  });

  on('group.member_added', async ({ actorId, targetUserId, groupId }) => {
    await ActivityModel.create({
      type: 'group.member_added',
      actor: actorId,
      targetUser: targetUserId,
      group: groupId,
    });
  });

  on('group.deleted', async ({ groupId }) => {
    await ActivityModel.deleteMany({ group: groupId });
  });
}
