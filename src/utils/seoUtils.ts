import { Ad } from '../types';

/**
 * Updates dynamic document head metadata for SEO, Open Graph, Twitter Cards, and Schema.org JSON-LD
 */
export function updateSeoMetadata(ad?: Ad | null): void {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://souq.iq';

  if (ad) {
    const isJob = ad.type === 'job';
    const pageTitle = `${ad.title} — ${ad.province} | سوق الشغل`;
    const rawDesc = (ad.description || '')
      .replace(/[\r\n\t]+/g, ' ')
      .trim();
    // Strip any phone numbers from public metadata preview
    const cleanDesc = rawDesc
      .replace(/(?:\+?964|00964)?0?7[3-9]\d{8}/g, '')
      .slice(0, 140);
    const metaDesc = `${isJob ? 'فرصة عمل شاغرة:' : 'باحث عن عمل:'} ${ad.title} في محافظة ${ad.province} (${ad.district}). ${cleanDesc}...`;
    const canonicalUrl = `${origin}/job/${ad.id}`;

    // Document Title
    document.title = pageTitle;

    // Helper to set or create meta tag
    const setMeta = (nameOrProperty: 'name' | 'property', attrValue: string, content: string) => {
      let el = document.querySelector(`meta[${nameOrProperty}="${attrValue}"]`) as HTMLMetaElement;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(nameOrProperty, attrValue);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    // Standard Meta
    setMeta('name', 'description', metaDesc);

    // OpenGraph
    setMeta('property', 'og:type', isJob ? 'article' : 'profile');
    setMeta('property', 'og:title', pageTitle);
    setMeta('property', 'og:description', metaDesc);
    setMeta('property', 'og:url', canonicalUrl);
    setMeta('property', 'og:site_name', 'سوق الشغل');

    // Twitter Card
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', pageTitle);
    setMeta('name', 'twitter:description', metaDesc);

    // Canonical link
    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    // Dynamic Schema.org JSON-LD
    let scriptTag = document.getElementById('ad-structured-data') as HTMLScriptElement;
    if (!scriptTag) {
      scriptTag = document.createElement('script');
      scriptTag.id = 'ad-structured-data';
      scriptTag.type = 'application/ld+json';
      document.head.appendChild(scriptTag);
    }

    if (isJob) {
      const jobPosting = {
        '@context': 'https://schema.org',
        '@type': 'JobPosting',
        'title': ad.title,
        'description': ad.description,
        'datePosted': new Date(ad.publishedAt || ad.createdAt).toISOString(),
        'validThrough': new Date(ad.expiresAt || (Date.now() + 14 * 24 * 60 * 60 * 1000)).toISOString(),
        'jobLocation': {
          '@type': 'Place',
          'address': {
            '@type': 'PostalAddress',
            'addressLocality': ad.district,
            'addressRegion': ad.province,
            'addressCountry': 'IQ'
          }
        },
        'hiringOrganization': {
          '@type': 'Organization',
          'name': ad.organizationName || 'سوق الشغل'
        },
        'employmentType': ad.workType || 'FULL_TIME'
      };
      scriptTag.textContent = JSON.stringify(jobPosting);
    } else {
      const profile = {
        '@context': 'https://schema.org',
        '@type': 'ProfilePage',
        'name': `${ad.title} — ${ad.province}`,
        'description': ad.description
      };
      scriptTag.textContent = JSON.stringify(profile);
    }

  } else {
    // Reset to platform defaults
    const defaultTitle = 'سوق الشغل — وظائف وفرص عمل في العراق';
    const defaultDesc = 'سوق الشغل منصة عراقية لربط الباحثين عن عمل بأصحاب العمل في جميع محافظات العراق. دور على شغلك، أو لَگى موظفك.';
    const defaultUrl = origin;

    document.title = defaultTitle;

    const setMeta = (nameOrProperty: 'name' | 'property', attrValue: string, content: string) => {
      let el = document.querySelector(`meta[${nameOrProperty}="${attrValue}"]`) as HTMLMetaElement;
      if (el) el.setAttribute('content', content);
    };

    setMeta('name', 'description', defaultDesc);
    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:title', defaultTitle);
    setMeta('property', 'og:description', defaultDesc);
    setMeta('property', 'og:url', defaultUrl);
    setMeta('property', 'og:site_name', 'سوق الشغل');
    setMeta('name', 'twitter:title', defaultTitle);
    setMeta('name', 'twitter:description', defaultDesc);

    const canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement;
    if (canonical) canonical.setAttribute('href', defaultUrl);

    const scriptTag = document.getElementById('ad-structured-data');
    if (scriptTag) scriptTag.remove();
  }
}
