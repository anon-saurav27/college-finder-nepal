import type { MetadataRoute } from 'next';
import { API_BASE_URL } from '@/lib/api-data';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  const now = new Date();

  const staticPaths = [
    '',
    '/search',
    '/matcher',
    '/scholarships',
    '/compare/colleges',
    '/universities',
    '/colleges',
    '/map',
    '/programs',
    '/exams',
    '/compare',
  ];

  const entries: MetadataRoute.Sitemap = staticPaths.map((p) => ({
    url: `${baseUrl}${p}`,

    changeFrequency: p === '' ? 'daily' : 'weekly',
    priority: p === '' ? 1.0 : 0.8,
  }));

  await Promise.all(['universities','colleges','programs'].map(async directory => {
    for (let page = 1; ; page++) {
      const response = await fetch(API_BASE_URL + '/' + directory + '?limit=100&page=' + page, {
        next:{revalidate:3600}, signal:AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error('Cannot load sitemap directory');
      const {data, meta} = await response.json();
      for (const item of data) entries.push({
        url: baseUrl + '/' + directory + '/' + encodeURIComponent(item.slug),
        ...(item.updatedAt ? {lastModified:item.updatedAt} : {}),
      });
      if (!meta?.hasNextPage && !(meta?.totalPages > page)) break;
    }
  }));
  return [...new Map(entries.map(e => [e.url,e])).values()];
}
