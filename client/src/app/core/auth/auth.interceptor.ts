import type { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';

import { environment } from '../../../environments/environment';
import { TokenStorage } from './token.storage';

/**
 * Ajoute « Authorization: Bearer <jeton> » aux requêtes vers l'API, et uniquement à celles-ci :
 * le jeton ne doit jamais partir vers un autre site (stockage, polices…).
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const token = inject(TokenStorage).get();
  if (!token || !request.url.startsWith(environment.apiUrl)) {
    return next(request);
  }
  return next(request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
