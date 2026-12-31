import { useEffect, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { useLocation } from 'react-router-dom';
import { legacyPages } from '../legacy/pages';
import { legacyHead } from '../legacy/head';
import { initLegacyPage } from '../legacy/script';

const routeToFile: Record<string, keyof typeof legacyPages> = {
  '/': 'index.html',
  '/about-us': 'about-us.html',
  '/application': 'application.html',
  '/contact': 'contact.html',
  '/data-deletion': 'data-deletion.html',
  '/documents-upload': 'documents-upload.html',
  '/emi-calculator': 'emi-calculator.html',
  '/join-us': 'join-us.html',
  '/privacy-policy': 'privacy-policy.html',
  '/refer-and-earn': 'refer-and-earn.html',
  '/terms-of-services': 'terms-of-services.html',
};

const pageTitles: Record<string, string> = {
  '/': 'Fortune Loan Services | Your Trusted Financial Partner',
  '/about-us': 'About Us | Fortune Loan Services',
  '/application': 'Loan Application | Fortune Loan Services',
  '/contact': 'Contact Us | Fortune Loan Services',
  '/data-deletion': 'Data Deletion Instructions | Fortune Loan Services',
  '/documents-upload': 'Documents Upload | Fortune Loan Services',
  '/emi-calculator': 'EMI Calculator | Fortune Loan Services',
  '/join-us': 'Join Us | Fortune Loan Services',
  '/privacy-policy': 'Privacy Policy | Fortune Loan Services',
  '/refer-and-earn': 'Refer and Earn | Fortune Loan Services',
  '/terms-of-services': 'Terms of Service | Fortune Loan Services',
};

export default function LegacyPage() {
  const location = useLocation();
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const file = routeToFile[path] ?? 'index.html';
  const page = legacyPages[file];
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = pageTitles[path] ?? pageTitles['/'];
    // Replace page-specific SEO metadata with the exact tags from the source page.
    document.head.querySelectorAll(
      'meta[name="description"], meta[name="theme-color"], meta[name^="twitter:"], meta[property^="og:"], link[rel="canonical"], script[type="application/ld+json"]'
    ).forEach((node) => node.remove());
    const headTemplate = document.createElement('template');
    headTemplate.innerHTML = legacyHead[file].join('\n');
    Array.from(headTemplate.content.children).forEach((node) => {
      document.head.appendChild(node.cloneNode(true));
    });
    if (location.hash) {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          document.querySelector(location.hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [path, file, location.hash]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    // Re-run inline scripts that were part of the original page (for example,
    // the homepage preloader fallback and structured-data script).
    const injected: HTMLScriptElement[] = [];
    page.scripts.forEach((item) => {
      const script = document.createElement('script');
      if (item.type) script.type = item.type;
      script.textContent = item.content;
      root.appendChild(script);
      injected.push(script);
    });

    // The original DOM behavior is initialized after React has mounted the
    // original page markup. This keeps the existing form and integration flows.
    initLegacyPage();

    return () => {
      injected.forEach((script) => script.remove());
    };
  }, [file, page, path]);

  const markup = useMemo(() => {
    const template = document.createElement('template');
    template.innerHTML = page.html;
    template.content
      .querySelectorAll<HTMLAnchorElement>('a[href="/book-appointment"]')
      .forEach((link) => link.remove());
    template.content.querySelector('.floating-apply-now')?.remove();
    template.content.querySelector('.floating-contact')?.remove();
    return template.innerHTML;
  }, [page]);

  return (
    <motion.div
      className="react-page-transition"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
    >
      <div ref={rootRef} dangerouslySetInnerHTML={{ __html: markup }} />
    </motion.div>
  );
}
