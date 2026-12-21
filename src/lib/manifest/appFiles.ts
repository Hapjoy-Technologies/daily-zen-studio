/**
 * Studio month manifest -> the two files the apps read, byte for byte in the
 * format the Kotlin DailyZen tool shipped:
 *   <year>/<mm>/en_exp_2.json      (v1 apps)
 *   v2/<year>/<mm>/en.json         (v2 apps)
 * Golden-checked against shipped months by `npm run check:app-files`.
 * Keep this file free of runtime imports so the check can load it on its own.
 */
import type { MonthManifest } from './types';

/** Theme order inside each day of the app files (Kotlin Config.themeOrder). */
const APP_ORDER = [
  'Quote',
  'Affn',
  'Think this instead of that',
  'Spread Gratitude',
  'Blog post',
  'Gratitude stories',
] as const;
type AppTheme = (typeof APP_ORDER)[number];

/** Per-theme fields exactly as every shipped month has them (cards in the library can differ). */
const THEME_FIELDS: Record<AppTheme, { type: string; dzType: string; themeTitle: string; primaryCTAText: string; sharePrefix: string }> = {
  Quote: {
    type: 'quote', dzType: 'share', themeTitle: 'Quote of the Day', primaryCTAText: 'Share With Friends',
    sharePrefix: "Here's a beautiful quote from my Gratitude app to brighten your day 😇 https://links.gratefulness.me/DailyZen",
  },
  Affn: {
    type: 'affn', dzType: 'add_affn', themeTitle: 'Affirmation for you', primaryCTAText: 'Add Affirmation',
    sharePrefix: "Here's a lovely affirmation from my Gratitude app 🌻 https://links.gratefulness.me/DailyZen",
  },
  'Think this instead of that': {
    type: '', dzType: 'share', themeTitle: 'Think Better', primaryCTAText: 'Share With Friends',
    sharePrefix: 'I found an idea on thinking more positively on my Gratitude app. What do you think? https://links.gratefulness.me/DailyZen',
  },
  'Spread Gratitude': {
    type: '', dzType: 'send', themeTitle: 'Spread Gratitude', primaryCTAText: 'Send To A Friend',
    sharePrefix: "Here's a thank you card for you! Sent from my Gratitude app 💌 https://links.gratefulness.me/DailyZen",
  },
  'Blog post': {
    type: '', dzType: 'read', themeTitle: 'Practicing Gratitude', primaryCTAText: 'Read Full Post',
    sharePrefix: 'I recommend you to read this blog post I found on my Gratitude App ',
  },
  'Gratitude stories': {
    type: '', dzType: 'read', themeTitle: 'Gratitude stories', primaryCTAText: 'Read Full Post',
    sharePrefix: 'You should definitely read this inspiring story I found on the Gratitude app ',
  },
};

const V2_TYPE: Record<AppTheme, string> = {
  Quote: 'quote',
  Affn: 'affirmation',
  'Think this instead of that': 'think',
  'Spread Gratitude': 'letter',
  'Blog post': 'blog',
  'Gratitude stories': 'story',
};

const ARTICLE_THEMES: readonly AppTheme[] = ['Blog post', 'Gratitude stories'];
const BG_COUNT = 36;
const KOTLIN_SLOTS = 7; // Kotlin rotated backgrounds over 7 themes a day (incl. retired motivation)

// 34 and 35 also exist as .jpeg (used up to Nov 2026); since Dec 2026 every month uses .jpg.
const bgUrl = (n: number) => `https://static.gratefulness.me/daily-zen-bgimages/exp/dz_bg_${n}.jpg`;

export const BG_URLS = Array.from({ length: BG_COUNT }, (_, i) => bgUrl(i + 1));

const ws =(s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

export type AppFile = { path: string; downloadName: string; json: string };

/** Throws with a readable message when the month can't ship (wrong themes, missing image). */
export function buildAppFiles(year: number, month: number, manifest: MonthManifest): AppFile[] {
  const mm = String(month).padStart(2, '0');
  const v1: Record<string, unknown[]> = {};
  const v2: Record<string, unknown[]> = {};

  Object.keys(manifest).sort().forEach((day, dayIdx) => {
    const entries = manifest[day];
    const byTheme = new Map(entries.map((e) => [e.theme, e]));
    if (entries.length !== APP_ORDER.length || !APP_ORDER.every((t) => byTheme.has(t))) {
      throw new Error(`${day}: expected one card per theme, got ${entries.map((e) => e.theme).join(', ')}`);
    }
    v1[day] = [];
    v2[`${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}`] = [];

    APP_ORDER.forEach((theme, p) => {
      const e = byTheme.get(theme)!;
      if (!e.dzImageUrl) throw new Error(`${day} ${theme}: no image`);
      const f = THEME_FIELDS[theme];
      const text = ws(e.text);
      const author = ws(e.author).replace(/^-+/, '').trim();
      const articleUrl = e.articleUrl ?? '';
      // Key order is what the apps have always received.
      v1[day].push({
        text, author, uniqueId: e.uniqueId, type: f.type, dzType: f.dzType, language: 'en',
        bgImageUrl: bgUrl(((dayIdx * KOTLIN_SLOTS + p) % BG_COUNT) + 1),
        theme, themeTitle: f.themeTitle, articleUrl, dzImageUrl: e.dzImageUrl,
        primaryCTAText: f.primaryCTAText, sharePrefix: f.sharePrefix,
      });
      const row: Record<string, string> = { cardId: e.uniqueId, type: V2_TYPE[theme], dzImageUrl: e.dzImageUrl };
      if (ARTICLE_THEMES.includes(theme)) {
        if (articleUrl.trim()) row.articleUrl = articleUrl.trim();
      } else {
        if (text) row.text = text;
        if (author) row.author = author;
      }
      v2[Object.keys(v2).at(-1)!].push(row);
    });
  });

  const dump = (data: unknown) => JSON.stringify(data, null, 2) + '\n';
  return [
    { path: `${year}/${mm}/en_exp_2.json`, downloadName: `${year}_${mm}_en_exp_2.json`, json: dump(v1) },
    {
      path: `v2/${year}/${mm}/en.json`,
      downloadName: `${year}_${mm}_v2_en.json`,
      json: dump({ month: `${year}-${mm}`, language: 'en', days: v2 }),
    },
  ];
}
