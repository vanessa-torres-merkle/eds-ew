const HUB = {
  ref: 'main', site: 'eds-ew', org: 'vanessa-torres-merkle',
};
const LOCALE = /^[a-z]{2}(-[a-z]{2})?$/i;

function isLocal() {
  const { hostname } = window.location;
  return hostname === 'localhost' || hostname === '127.0.0.1';
}

// Parse ref--site--org from an AEM hostname
function parseAemHost(hostname) {
  const m = hostname.match(/^([^-]+(?:-[^-]+)*?)--([^-]+(?:-[^-]+)*?)--([^.]+)\.aem\.(page|live)$/);
  return m ? {
    ref: m[1], site: m[2], org: m[3], tld: m[4],
  } : null;
}

// Current satellite: ?brand on localhost, hostname on preview/live
function getSite() {
  if (isLocal()) {
    return new URLSearchParams(window.location.search).get('brand');
  }
  return parseAemHost(window.location.hostname)?.site || null;
}

function buildOrigin(site) {
  const { hostname } = window.location;
  const parsed = parseAemHost(hostname);
  const isPreview = isLocal() || parsed?.tld === 'page';
  const ref = parsed?.ref || HUB.ref;
  const org = parsed?.org || HUB.org;
  return `https://${ref}--${site}--${org}.${isPreview ? 'aem.page' : 'aem.live'}`;
}

// Origins to try, in order: local server, satellite, hub (no duplicates)
function getOrigins() {
  const site = getSite();
  const origins = [];
  if (isLocal()) origins.push(window.location.origin);
  if (site) origins.push(buildOrigin(site));
  origins.push(buildOrigin(HUB.site));
  return [...new Set(origins)];
}

// Locale folders to try, most specific first
function getLocaleRoots() {
  const parts = window.location.pathname.split('/').filter(Boolean);
  if (parts[0] === 'languages' && LOCALE.test(parts[1] || '')) {
    return [...new Set([`/languages/${parts[1].toLowerCase()}`, '/languages/en'])];
  }
  if (LOCALE.test(parts[0] || '')) {
    const locale = parts[0].toLowerCase(); // e.g. de-de
    const lang = locale.split('-')[0]; // e.g. de
    return [...new Set([`/${locale}`, `/languages/${lang}`, '/languages/en'])];
  }
  return ['/languages/en'];
}

// Authored link -> language-neutral path (/fragments/xyz).
// Removes any origin (.page/.live/localhost) and any locale prefix.
function toNeutralPath(path) {
  const { pathname } = new URL(path, window.location.origin);
  return pathname.replace(/^(\/languages)?\/[a-z]{2}(-[a-z]{2})?(?=\/fragments\/)/i, '');
}

export default async function fetchFragment(path) {
  const clean = toNeutralPath(path);
  const origins = getOrigins();
  const brand = getSite();

  // eslint-disable-next-line no-restricted-syntax
  for (const root of getLocaleRoots()) {
    // eslint-disable-next-line no-restricted-syntax
    for (const origin of origins) {
      const base = `${origin}${root}${clean}`;
      // ?brand is only meaningful for the local dev server
      const query = isLocal() && brand && origin === window.location.origin
        ? `?brand=${encodeURIComponent(brand)}` : '';
      try {
        // eslint-disable-next-line no-await-in-loop
        const resp = await fetch(`${base}.plain.html${query}`);
        if (resp.ok) {
          // eslint-disable-next-line no-await-in-loop
          return { html: await resp.text(), base };
        }
      } catch (e) {
        // network/CORS error: try the next origin
      }
    }
  }
  return null;
}
