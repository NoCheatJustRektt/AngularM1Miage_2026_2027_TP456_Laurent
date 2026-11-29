import type { Request, Response } from 'express';

import type { AuthResponse } from '@studyshare/shared';

import { getAuthenticatedUser } from '../../core/middlewares/auth.middleware.js';
import { validated } from '../../core/middlewares/validate.middleware.js';
import { toUser } from '../users/user.mapper.js';
import { loginSchema, registerSchema } from './auth.schemas.js';
import * as authService from './auth.service.js';

export async function register(req: Request, res: Response): Promise<void> {
  const { token, user } = await authService.register(validated(registerSchema, req.body));
  const body: AuthResponse = { token, user: toUser(user) };
  res.status(201).json(body);
}

export async function login(req: Request, res: Response): Promise<void> {
  const { token, user } = await authService.login(validated(loginSchema, req.body));
  const body: AuthResponse = { token, user: toUser(user) };
  res.json(body);
}

export function me(req: Request, res: Response): void {
  res.json(toUser(getAuthenticatedUser(req)));
}
