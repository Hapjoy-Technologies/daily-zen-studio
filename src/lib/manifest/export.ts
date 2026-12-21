import { buildAppFiles } from './appFiles';
import type { MonthManifest } from './types';

/**
 * Download the month's two app files (v1 en_exp_2.json and v2 en.json).
 * Throws if the month can't ship. Works only in the browser.
 */
export function downloadManifest(year: number, month: number, manifest: MonthManifest): void {
  if (typeof window === 'undefined') return;
  for (const file of buildAppFiles(year, month, manifest)) {
    const url = URL.createObjectURL(new Blob([file.json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = file.downloadName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
}
