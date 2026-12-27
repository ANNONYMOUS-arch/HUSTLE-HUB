import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { normalizePathname } from './router';
import { buildRouteJsonLd, buildRouteSeoMetadata, serializeJsonLd } from './seo';

interface RouterContextValue {
  pathname: string;
  search: string;
  navigate: (to: string, options?: { replace?: boolean }) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string | null) {
  const matches = Array.from(document.head.querySelectorAll(`meta[${attr}="${key}"]`));
  if (content === null) {
    for (const el of matches) {
      el.remove();
    }
    return;
  }
  let target = matches[0] as HTMLMetaElement | undefined;
  for (let i = 1; i < matches.length; i += 1) {
    matches[i].remove();
  }
  if (!target) {
    target = document.createElement('meta');
    target.setAttribute(attr, key);
    document.head.appendChild(target);
  }
  target.setAttribute('content', content);
}

function upsertCanonicalLink(href: string | null) {
  const matches = Array.from(document.head.querySelectorAll('link[rel="canonical"]'));
  if (href === null) {
    for (const el of matches) {
      el.remove();
    }
    return;
  }
  let target = matches[0] as HTMLLinkElement | undefined;
  for (let i = 1; i < matches.length; i += 1) {
    matches[i].remove();
  }
  if (!target) {
    target = document.createElement('link');
    target.setAttribute('rel', 'canonical');
    document.head.appendChild(target);
  }
  target.setAttribute('href', href);
}

function upsertJsonLdScript(data: Record<string, unknown> | null) {
  const matches = Array.from(document.head.querySelectorAll('script#hh-jsonld'));
  if (!data) {
    for (const el of matches) {
      el.remove();
    }
    return;
  }
  let target = matches[0] as HTMLScriptElement | undefined;
  for (let i = 1; i < matches.length; i += 1) {
    matches[i].remove();
  }
  if (!target) {
    target = document.createElement('script');
    target.id = 'hh-jsonld';
    target.type = 'application/ld+json';
    document.head.appendChild(target);
  }
  target.textContent = serializeJsonLd(data);
}

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [locationState, setLocationState] = useState(() => ({
    pathname: normalizePathname(window.location.pathname),
    search: window.location.search,
  }));

  useEffect(() => {
    const handlePopState = () => {
      setLocationState({
        pathname: normalizePathname(window.location.pathname),
        search: window.location.search,
      });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const origin = window.location.origin;
    // Preserve server-injected APP_URL canonical origin when present
    const existingCanonical = document.head.querySelector('link[rel="canonical"]')?.getAttribute('href');
    let canonicalOrigin = origin;
    if (existingCanonical) {
      try {
        canonicalOrigin = new URL(existingCanonical).origin;
      } catch {
        canonicalOrigin = origin;
      }
    }
    const meta = buildRouteSeoMetadata(locationState.pathname, canonicalOrigin);

    document.title = meta.title;
    upsertMetaTag('name', 'description', meta.description);
    upsertMetaTag('name', 'robots', meta.robots);
    upsertCanonicalLink(meta.canonicalUrl);
    upsertMetaTag('property', 'og:type', meta.ogType);
    upsertMetaTag('property', 'og:site_name', meta.ogSiteName);
    upsertMetaTag('property', 'og:locale', meta.ogLocale);
    upsertMetaTag('property', 'og:title', meta.ogTitle);
    upsertMetaTag('property', 'og:description', meta.ogDescription);
    upsertMetaTag('property', 'og:url', meta.ogUrl);
    upsertMetaTag('property', 'og:image', meta.ogImage);
    upsertMetaTag('property', 'og:image:alt', meta.ogImageAlt);
    upsertMetaTag('name', 'twitter:card', meta.twitterCard);
    upsertMetaTag('name', 'twitter:title', meta.twitterTitle);
    upsertMetaTag('name', 'twitter:description', meta.twitterDescription);
    upsertMetaTag('name', 'twitter:image', meta.twitterImage);
    upsertMetaTag('name', 'twitter:image:alt', meta.twitterImageAlt);

    const jsonLd = buildRouteJsonLd(locationState.pathname, canonicalOrigin);
    upsertJsonLdScript(jsonLd);
  }, [locationState.pathname]);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    const [rawPathAndQuery, hashFragment] = to.split('#');
    const [rawPath, rawSearch] = rawPathAndQuery.split('?');
    const normalizedPath = normalizePathname(rawPath || window.location.pathname);
    const nextSearch = rawSearch ? `?${rawSearch}` : '';
    const targetUrl = `${normalizedPath}${nextSearch}${hashFragment ? `#${hashFragment}` : ''}`;

    if (options?.replace) {
      window.history.replaceState({}, '', targetUrl);
    } else {
      window.history.pushState({}, '', targetUrl);
    }

    setLocationState({
      pathname: normalizedPath,
      search: nextSearch,
    });

    if (hashFragment) {
      requestAnimationFrame(() => {
        const el = document.getElementById(hashFragment);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  return (
    <RouterContext.Provider value={{ pathname: locationState.pathname, search: locationState.search, navigate }}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) {
    throw new Error('useRouter must be used inside RouterProvider');
  }
  return ctx;
}

interface LinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  to: string;
  replace?: boolean;
}

export function Link({ to, replace, onClick, children, ...rest }: LinkProps) {
  const { navigate } = useRouter();

  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (onClick) {
      onClick(event);
    }
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.altKey ||
      event.ctrlKey ||
      event.shiftKey ||
      rest.target === '_blank'
    ) {
      return;
    }
    event.preventDefault();
    navigate(to, { replace });
  };

  return (
    <a href={to} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
