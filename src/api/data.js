const COUNTRIES_URL =
  'https://cdn.jsdelivr.net/npm/world-countries@5.1.0/countries.json';
const WIKI_SUMMARY_URL =
  'https://ru.wikipedia.org/api/rest_v1/page/summary/';

let countriesCache = null;
let countriesPromise = null;
const wikiCache = new Map();

/**
 * Load the world-countries dataset once per session.
 * Concurrent or repeated calls share the same cached Promise / result.
 */
export async function loadCountries() {
  if (countriesCache) return countriesCache;
  if (!countriesPromise) {
    countriesPromise = fetch(COUNTRIES_URL)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Ошибка загрузки стран: HTTP ${res.status}`);
        }
        return res.json();
      })
      .then((data) => {
        countriesCache = data;
        return data;
      })
      .catch((err) => {
        countriesPromise = null;
        throw err;
      });
  }
  return countriesPromise;
}

/**
 * Fetch Wikipedia REST API summary for `title` with in-memory Map caching.
 * Handles 404 and `type === "disambiguation"` gracefully.
 */
export async function getSummary(title) {
  if (!title) {
    return { status: 'missing', title: '', extract: '', url: null, thumbnail: null };
  }

  const key = title.trim();
  if (wikiCache.has(key)) {
    return wikiCache.get(key);
  }

  try {
    const res = await fetch(`${WIKI_SUMMARY_URL}${encodeURIComponent(key)}`);
    if (res.status === 404) {
      const missing = {
        status: 'not_found',
        title: key,
        extract: 'Статья в русской Википедии не найдена.',
        url: null,
        thumbnail: null,
      };
      wikiCache.set(key, missing);
      return missing;
    }
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = await res.json();
    const result = {
      status: data.type === 'disambiguation' ? 'disambiguation' : 'ok',
      type: data.type,
      title: data.title || key,
      extract:
        data.type === 'disambiguation'
          ? `Неоднозначное название («${data.title || key}»). Откройте статью в Википедии для уточнения.`
          : data.extract || 'Описание отсутствует.',
      url: data.content_urls?.desktop?.page || null,
      thumbnail: data.thumbnail?.source || null,
    };

    wikiCache.set(key, result);
    return result;
  } catch (err) {
    return {
      status: 'error',
      title: key,
      extract: `Не удалось загрузить справку: ${err.message}`,
      url: null,
      thumbnail: null,
    };
  }
}

/**
 * Return flag image URL (80px wide) from flagcdn.com using lowercase cca2.
 */
export function flagUrl(cca2) {
  if (!cca2 || typeof cca2 !== 'string') return '';
  return `https://flagcdn.com/w80/${cca2.toLowerCase()}.png`;
}
