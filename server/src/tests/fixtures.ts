// Petits fichiers de test, construits en mémoire : leurs premiers octets sont ceux de vrais fichiers.

/** Un PDF minimal (signature « %PDF »). */
export const PDF_BYTES = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n',
);

/** Une image PNG de 1 × 1 pixel. */
export const PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

/** Le début d'une image JPEG (marqueurs SOI et APP0 « JFIF »). */
export const JPEG_BYTES = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01,
  0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
]);

/** Un simple texte renommé en .pdf : doit être refusé. */
export const FAKE_PDF_BYTES = Buffer.from('Ceci est un texte, pas un PDF.\n');
