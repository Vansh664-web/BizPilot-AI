export interface NewsHeadline {
  title?: string;
  link?: string;
  published?: string;
  source?: string;
  summary?: string;
  [key: string]: unknown;
}

export interface NewsResult {
  query: string | null;
  country: string;
  language: string;
  source: 'Google News RSS';
  feed?: string;
  fetched_at?: string;
  headlines: NewsHeadline[];
  message?: string;
  error?: string;
  [key: string]: unknown;
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .trim();
}

function extractXmlTag(block: string, tag: string): string | undefined {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match?.[1] ? decodeXmlEntities(match[1]) : undefined;
}

function parseRssItems(xml: string, limit: number): NewsHeadline[] {
  const items: NewsHeadline[] = [];
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];
  for (const itemXml of itemMatches.slice(0, limit)) {
    const title = extractXmlTag(itemXml, 'title');
    const link = extractXmlTag(itemXml, 'link');
    const pubDate = extractXmlTag(itemXml, 'pubDate');
    const source = extractXmlTag(itemXml, 'source');
    const description = extractXmlTag(itemXml, 'description');
    if (!title && !link) continue;
    const entry: NewsHeadline = {};
    if (title) entry.title = title;
    if (link) entry.link = link;
    if (pubDate) entry.published = pubDate;
    if (source) entry.source = source;
    if (description) entry.summary = description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 280);
    items.push(entry);
  }
  return items;
}

export async function fetchNews(args: {
  query?: unknown;
  country?: unknown;
  language?: unknown;
  limit?: unknown;
}): Promise<NewsResult> {
  const query = typeof args.query === 'string' ? args.query.trim() : '';
  const countryRaw = typeof args.country === 'string' ? args.country.trim().toUpperCase() : 'IN';
  const languageRaw = typeof args.language === 'string' ? args.language.trim().toLowerCase() : 'en';
  const country = /^[A-Z]{2}$/.test(countryRaw) ? countryRaw : 'IN';
  const language = /^[a-z]{2}$/.test(languageRaw) ? languageRaw : 'en';
  const limitRaw = typeof args.limit === 'number' ? args.limit : Number(args.limit ?? 5);
  const limit = Math.max(1, Math.min(10, Number.isFinite(limitRaw) ? Math.round(limitRaw) : 5));
  const ceid = `${country}:${language}`;

  try {
    const params = new URLSearchParams({ hl: `${language}-${country}`, gl: country, ceid });
    const endpoint = query
      ? `https://news.google.com/rss/search?${new URLSearchParams({ q: query, ...Object.fromEntries(params) })}`
      : `https://news.google.com/rss?${params}`;

    const response = await fetch(endpoint, {
      headers: {
        'User-Agent': 'BizPilot-AI/1.0 (+news-feed)',
        Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
      },
    });

    if (!response.ok) {
      return { query: query || null, country, language, source: 'Google News RSS', headlines: [], error: 'The news service is unavailable right now. Please try again in a moment.' };
    }

    const xml = await response.text();
    const feedTitle = extractXmlTag(xml, 'title');
    const headlines = parseRssItems(xml, limit);

    if (headlines.length === 0) {
      return {
        query: query || null,
        country,
        language,
        source: 'Google News RSS',
        headlines: [],
        message: query ? `No recent news found for "${query}".` : 'No recent headlines found right now.',
      };
    }

    return {
      query: query || null,
      country,
      language,
      source: 'Google News RSS',
      feed: feedTitle,
      fetched_at: new Date().toISOString(),
      headlines,
    };
  } catch {
    return { query: query || null, country, language, source: 'Google News RSS', headlines: [], error: 'The news service is unavailable right now. Please try again in a moment.' };
  }
}
