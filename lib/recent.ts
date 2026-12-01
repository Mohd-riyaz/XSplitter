/** Recently opened group links, kept client-side only. These ids are the ONLY
 *  thing an anonymous visitor can use to list groups (share-link model). */
const RECENT_KEY = 'xsplitter.recent';
const MAX = 8;

export function getRecentGroupIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const ids = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
    return Array.isArray(ids) ? ids.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function rememberGroup(id: string): void {
  if (typeof window === 'undefined') return;
  try {
    const ids = getRecentGroupIds().filter((x) => x !== id);
    ids.unshift(id);
    localStorage.setItem(RECENT_KEY, JSON.stringify(ids.slice(0, MAX)));
  } catch { /* storage full/blocked — ignore */ }
}
