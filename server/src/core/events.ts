// Bus d'événements interne et typé (ADR-011) : les modules annoncent ce qui s'est passé,
// d'autres modules (le fil d'activité) réagissent, sans dépendre les uns des autres.
import { logger } from './logger.js';

/** Événements et leurs données. Les identifiants sont des chaînes (ObjectId sérialisés). */
export interface AppEvents {
  'sheet.published': { actorId: string; sheetId: string };
  'sheet.deleted': { sheetId: string };
  'friendship.accepted': { actorId: string; targetUserId: string };
  'friendship.removed': { userId: string; otherUserId: string };
  'group.member_added': { actorId: string; targetUserId: string; groupId: string };
  'group.deleted': { groupId: string };
}

export type AppEventName = keyof AppEvents;
type Listener<K extends AppEventName> = (payload: AppEvents[K]) => Promise<void> | void;

const listeners = new Map<AppEventName, Listener<never>[]>();

/** Abonne `listener` à un événement ; renvoie une fonction pour se désabonner. */
export function on<K extends AppEventName>(name: K, listener: Listener<K>): () => void {
  const current = (listeners.get(name) ?? []) as Listener<K>[];
  listeners.set(name, [...current, listener] as Listener<never>[]);
  return () => {
    const remaining = ((listeners.get(name) ?? []) as Listener<K>[]).filter(
      (item) => item !== listener,
    );
    listeners.set(name, remaining as Listener<never>[]);
  };
}

/**
 * Annonce un événement et **attend** ses écouteurs avant de rendre la main : l'activité est
 * enregistrée avant la réponse, même si le serveur se met en veille juste après. L'échec
 * d'un écouteur est journalisé mais ne fait jamais échouer l'action qui l'a déclenché.
 */
export async function emit<K extends AppEventName>(name: K, payload: AppEvents[K]): Promise<void> {
  for (const listener of (listeners.get(name) ?? []) as Listener<K>[]) {
    try {
      await listener(payload);
    } catch (error) {
      logger.error(`Écouteur de l'événement « ${name} » en échec`, error);
    }
  }
}

/** Retire tous les écouteurs (tests). */
export function clearListeners(): void {
  listeners.clear();
}
