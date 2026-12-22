import { Helmet } from 'react-helmet-async';
import { SITE_URL } from '@/lib/site';
import { englishPair, isHindi } from '@/lib/passenger-paths';

interface SEOProps {
  title: string;
  description: string;
  path?: string;
  noIndex?: boolean;
}

const SEO = ({ title, description, path, noIndex }: SEOProps) => {
  const canonicalUrl = path && `${SITE_URL}${path}`;
  const pair = !noIndex && englishPair(path);

  return (
    <Helmet htmlAttributes={{ lang: path && isHindi(path) ? 'hi' : 'en' }}>
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta name="robots" content={noIndex ? 'noindex' : 'index, follow'} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      {canonicalUrl && <meta property="og:url" content={canonicalUrl} />}
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      {canonicalUrl && <link rel="canonical" href={canonicalUrl} />}
      {pair && <link rel="alternate" hrefLang="en" href={SITE_URL + pair} />}
      {pair && <link rel="alternate" hrefLang="hi" href={SITE_URL + '/hi' + pair} />}
    </Helmet>
  );
};

export default SEO;
