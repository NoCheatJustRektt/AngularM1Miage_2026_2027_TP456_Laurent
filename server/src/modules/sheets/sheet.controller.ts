import type { Request, Response } from 'express';

import { getAuthenticatedUser } from '../../core/middlewares/auth.middleware.js';
import { getUploadedFiles } from '../../core/middlewares/upload.middleware.js';
import { validated } from '../../core/middlewares/validate.middleware.js';
import {
  changeStatusSchema,
  createSheetSchema,
  listMySheetsQuerySchema,
  paginationQuerySchema,
  recentSheetsQuerySchema,
  searchSheetsQuerySchema,
  sheetFileParamsSchema,
  sheetParamsSchema,
  updateSheetSchema,
} from './sheet.schemas.js';
import * as sheetService from './sheet.service.js';
import * as sheetSearchService from './sheet-search.service.js';

function getSheetId(req: Request): string {
  return validated(sheetParamsSchema, req.params).sheetId;
}

export async function create(req: Request, res: Response): Promise<void> {
  const sheet = await sheetService.createSheet(
    getAuthenticatedUser(req),
    validated(createSheetSchema, req.body),
    getUploadedFiles(req),
  );
  res.status(201).json(sheet);
}

export async function listMine(req: Request, res: Response): Promise<void> {
  const query = validated(listMySheetsQuerySchema, req.query);
  res.json(await sheetService.listMySheets(getAuthenticatedUser(req), query));
}

export async function listRecent(req: Request, res: Response): Promise<void> {
  const { limit } = validated(recentSheetsQuerySchema, req.query);
  res.json(await sheetSearchService.listRecentSheets(limit));
}

export async function search(req: Request, res: Response): Promise<void> {
  const query = validated(searchSheetsQuerySchema, req.query);
  res.json(await sheetSearchService.searchSheets(getAuthenticatedUser(req), query));
}

export async function listSharedWithMe(req: Request, res: Response): Promise<void> {
  const query = validated(paginationQuerySchema, req.query);
  res.json(await sheetSearchService.listSharedWithMe(getAuthenticatedUser(req), query));
}

export async function getOne(req: Request, res: Response): Promise<void> {
  res.json(await sheetService.getSheet(getAuthenticatedUser(req), getSheetId(req)));
}

export async function update(req: Request, res: Response): Promise<void> {
  const changes = validated(updateSheetSchema, req.body);
  res.json(await sheetService.updateSheet(getAuthenticatedUser(req), getSheetId(req), changes));
}

export async function remove(req: Request, res: Response): Promise<void> {
  await sheetService.deleteSheet(getAuthenticatedUser(req), getSheetId(req));
  res.status(204).end();
}

export async function changeStatus(req: Request, res: Response): Promise<void> {
  const { status } = validated(changeStatusSchema, req.body);
  res.json(
    await sheetService.changeSheetStatus(getAuthenticatedUser(req), getSheetId(req), status),
  );
}

export async function addFiles(req: Request, res: Response): Promise<void> {
  const sheet = await sheetService.addSheetFiles(
    getAuthenticatedUser(req),
    getSheetId(req),
    getUploadedFiles(req),
  );
  res.status(201).json(sheet);
}

export async function removeFile(req: Request, res: Response): Promise<void> {
  const { sheetId, fileId } = validated(sheetFileParamsSchema, req.params);
  res.json(await sheetService.removeSheetFile(getAuthenticatedUser(req), sheetId, fileId));
}

export async function download(req: Request, res: Response): Promise<void> {
  const { sheetId, fileId } = validated(sheetFileParamsSchema, req.params);
  res.json(await sheetService.createDownloadLink(getAuthenticatedUser(req), sheetId, fileId));
}
