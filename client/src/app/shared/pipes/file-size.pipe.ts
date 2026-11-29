import { Pipe, type PipeTransform } from '@angular/core';

const KILOBYTE = 1024;
const MEGABYTE = KILOBYTE * 1024;

/** Taille en octets → texte lisible en français : « 350 o », « 12 Ko », « 1,5 Mo ». */
export function formatFileSize(bytes: number): string {
  if (bytes < KILOBYTE) {
    return `${bytes} o`;
  }
  if (bytes < MEGABYTE) {
    return `${Math.round(bytes / KILOBYTE)} Ko`;
  }
  return `${(bytes / MEGABYTE).toFixed(1).replace('.', ',')} Mo`;
}

@Pipe({ name: 'fileSize' })
export class FileSizePipe implements PipeTransform {
  transform(bytes: number | null | undefined): string {
    return formatFileSize(bytes ?? 0);
  }
}
