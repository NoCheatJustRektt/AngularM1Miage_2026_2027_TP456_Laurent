/**
 * Lance le téléchargement d'un fichier à partir d'un lien temporaire. Le serveur de fichiers
 * répond avec « Content-Disposition: attachment » : la page courante reste affichée.
 */
export function triggerDownload(url: string, document: Document = globalThis.document): void {
  const link = document.createElement('a');
  link.href = url;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.append(link);
  link.click();
  link.remove();
}
