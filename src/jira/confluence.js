import api, { route } from '@forge/api';
import { READ_HEADERS } from './headers.js';

export async function searchConfluencePages(keywords) {
  try {
    if (!keywords.length) return { pages: [], ok: true };
    const text = keywords.join(' ').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const cql = `type=page AND text~"${text}"`;
    const response = await api.asUser().requestConfluence(
      route`/wiki/rest/api/search?cql=${cql}&limit=5`,
      { headers: READ_HEADERS },
    );
    if (!response.ok) throw new Error(`Confluence search failed with status ${response.status}`);
    const data = await response.json();
    const pages = (data.results ?? []).map((result) => ({
      title: result.title,
      url: `${result._links?.base ?? ''}${result._links?.webui ?? ''}`,
      excerpt: (result.excerpt ?? '').replace(/<[^>]*>/g, ''),
      lastModified: result.lastModified,
    }));
    return { pages, ok: true };
  } catch {
    return { pages: [], ok: false };
  }
}
