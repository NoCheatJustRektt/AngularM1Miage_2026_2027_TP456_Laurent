import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject, Injector } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { AuthStore } from '../auth/auth.store';
import { NotificationService } from '../notifications/notification.service';

/**
 * Erreurs communes à toute l'application. Les erreurs métier (400, 403, 404, 409…) sont laissées
 * aux pages, qui affichent un message adapté au formulaire.
 */
export const errorInterceptor: HttpInterceptorFn = (request, next) => {
  // Injection différée : AuthStore dépend lui-même de HttpClient.
  const injector = inject(Injector);

  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        const notifications = injector.get(NotificationService);
        if (error.status === 401 && request.headers.has('Authorization')) {
          injector.get(AuthStore).logout();
          notifications.error('Votre session a expiré. Reconnectez-vous.');
        } else if (error.status === 0) {
          notifications.error('Impossible de joindre le serveur. Vérifiez votre connexion.');
        } else if (error.status >= 500) {
          notifications.error('Une erreur est survenue sur le serveur. Réessayez plus tard.');
        }
      }
      return throwError(() => error);
    }),
  );
};
