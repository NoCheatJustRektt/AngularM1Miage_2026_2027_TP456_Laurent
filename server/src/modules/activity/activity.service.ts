// Fil d'activité : ce que mes amis ont fait récemment, filtré par la règle d'accès.
import mongoose from 'mongoose';

import {
  type Activity,
  ACTIVITY_RETENTION_DAYS,
  type ActivityType,
  type Paginated,
} from '@studyshare/shared';

import { listFriendIds } from '../friends/friend.service.js';
import { GroupModel } from '../groups/group.model.js';
import { findMyGroupIds, findSharedSheetIds } from '../shares/share-access.js';
import { SheetModel } from '../sheets/sheet.model.js';
import { buildVisibleSheetsFilter } from '../sheets/sheet.policy.js';
import { summarizeSheets } from '../sheets/sheet-search.service.js';
import { toPublicUser } from '../users/user.mapper.js';
import type { UserDocument } from '../users/user.model.js';
import { findUsersByIds } from '../users/user.service.js';
import { type ActivityDocument, ActivityModel } from './activity.model.js';

const DAY_MS = 24 * 60 * 60 * 1000;

// trusted() : opérateurs voulus par le code, à ne pas neutraliser par sanitizeFilter (core/db.ts).
const anyOf = (ids: unknown[]) => mongoose.trusted({ $in: ids });

/**
 * Filtre des activités que je peux voir :
 * - une fiche publiée par un ami, seulement si elle m'est visible aujourd'hui (règle d'accès) ;
 * - une nouvelle amitié dont l'un des deux est mon ami (sauf la mienne, que je connais) ;
 * - un ajout à un groupe par un ami, seulement si je fais partie de ce groupe.
 */
async function buildFeedFilter(me: UserDocument): Promise<Record<string, unknown>> {
  const friendIds = await listFriendIds(me);
  const [sharedSheetIds, myGroupIds] = await Promise.all([
    findSharedSheetIds(me.id),
    findMyGroupIds(me.id),
  ]);
  const friendSheetsFilter: Record<string, unknown> = {
    ...buildVisibleSheetsFilter(me, { sharedSheetIds }),
    owner: anyOf(friendIds),
  };
  const visibleSheetIds = await SheetModel.distinct('_id', friendSheetsFilter);

  return {
    createdAt: mongoose.trusted({ $gte: new Date(Date.now() - ACTIVITY_RETENTION_DAYS * DAY_MS) }),
    $or: [
      { type: 'sheet.published', actor: anyOf(friendIds), sheet: anyOf(visibleSheetIds) },
      { type: 'friendship.accepted', actor: anyOf(friendIds) },
      {
        type: 'friendship.accepted',
        targetUser: anyOf(friendIds),
        actor: mongoose.trusted({ $ne: me._id }),
      },
      { type: 'group.member_added', actor: anyOf(friendIds), group: anyOf(myGroupIds) },
    ],
  };
}

/** Activités pour l'API ; une activité dont la fiche, l'auteur ou le groupe a disparu est ignorée. */
async function toActivities(activities: ActivityDocument[]): Promise<Activity[]> {
  const userIds = activities.flatMap((activity) =>
    [activity.actor, activity.targetUser].flatMap((id) => (id ? [id.toString()] : [])),
  );
  const sheetIds = activities.flatMap((activity) => (activity.sheet ? [activity.sheet] : []));
  const groupIds = activities.flatMap((activity) => (activity.group ? [activity.group] : []));
  const [users, sheets, groups] = await Promise.all([
    findUsersByIds(userIds),
    summarizeSheets(sheetIds),
    GroupModel.find({ _id: anyOf(groupIds) }),
  ]);
  const groupsById = new Map(groups.map((group) => [group.id, { id: group.id, name: group.name }]));

  return activities.flatMap((activity): Activity[] => {
    const actor = users.get(activity.actor.toString());
    const targetUser = activity.targetUser ? users.get(activity.targetUser.toString()) : undefined;
    const sheet = activity.sheet ? sheets.get(activity.sheet.toString()) : undefined;
    const group = activity.group ? groupsById.get(activity.group.toString()) : undefined;
    const type = activity.type as ActivityType;
    const complete =
      actor &&
      (type !== 'sheet.published' || sheet) &&
      (type === 'sheet.published' || targetUser) &&
      (type !== 'group.member_added' || group);
    if (!complete) return [];
    return [
      {
        id: activity.id,
        type,
        actor: toPublicUser(actor),
        sheet: sheet ?? null,
        targetUser: targetUser ? toPublicUser(targetUser) : null,
        group: group ?? null,
        createdAt: activity.createdAt.toISOString(),
      },
    ];
  });
}

/** Activités de mes amis des 90 derniers jours, les plus récentes d'abord. */
export async function getFeed(
  me: UserDocument,
  { page, limit }: { page: number; limit: number },
): Promise<Paginated<Activity>> {
  const filter = await buildFeedFilter(me);
  const [activities, total] = await Promise.all([
    ActivityModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    ActivityModel.countDocuments(filter),
  ]);
  return { items: await toActivities(activities), page, limit, total };
}
