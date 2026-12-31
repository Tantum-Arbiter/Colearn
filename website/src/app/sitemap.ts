import type { MetadataRoute } from 'next';

const SITE = 'https://earlyroots.co.uk';
const PATHS = ['/', '/educators', '/contact', '/privacy', '/terms', '/support/delete-account'];

export default function sitemap(): MetadataRoute.Sitemap {
  return PATHS.map((path) => ({
    url: `${SITE}${path}`,
    changeFrequency: path === '/' ? 'weekly' : 'monthly',
    priority: path === '/' ? 1 : 0.5,
  }));
}
