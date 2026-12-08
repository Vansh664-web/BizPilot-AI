import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const BASE_URL = 'https://bizpilot-ai-psi-three.vercel.app';
const OG_IMAGE = `${BASE_URL}/og-cover.png`;
const OG_IMAGE_ALT = 'BizPilot AI business dashboard for Indian shops and wholesalers';
const DEFAULT_TITLE = 'BizPilot AI | GST Billing, Inventory & Profit Tracking for Indian Businesses';
const DEFAULT_DESCRIPTION =
  'BizPilot AI helps Indian shop owners, wholesalers and manufacturers manage GST billing, inventory, expenses, receivables and profit with an AI-powered business dashboard.';

const PAGE_META: Record<string, { title: string; description: string }> = {
  '/': { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION },
  '/pricing': {
    title: 'Pricing | BizPilot AI — Start Free, Plans from ₹299/month',
    description: 'Simple plans for Indian shops, wholesalers and distributors. Start free, then choose ₹299, ₹699 or ₹1,499 per month with annual options.',
  },
  '/demo': {
    title: 'Free Demo | BizPilot AI Business Dashboard',
    description: 'Open a seeded demo workspace with sample Indian trade data and try GST billing, inventory, receivables and profit tracking without signing up.',
  },
  '/gst-billing-software-for-shop': {
    title: 'GST Billing Software for Shops | BizPilot AI',
    description: 'Create GST-ready invoices, track payments and keep records organised without spreadsheets. Built for Indian shop owners.',
  },
  '/inventory-management-for-wholesalers': {
    title: 'Inventory Management for Wholesalers | BizPilot AI',
    description: 'Track stock across products, get low-stock alerts and plan reorders for your wholesale or distribution business.',
  },
  '/profit-tracking-software-india': {
    title: 'Profit Tracking Software India | BizPilot AI',
    description: 'Track revenue, costs and real profit in rupees with a clear business dashboard built for Indian traders.',
  },
  '/receivables-management-for-distributors': {
    title: 'Receivables Management for Distributors | BizPilot AI',
    description: 'Track outstanding dues by customer, spot overdue balances early and stay on top of collections.',
  },
  '/ai-business-dashboard-india': {
    title: 'AI Business Dashboard India | BizPilot AI',
    description: 'See sales, stock, expenses and profit in one place, with AI insights that help you decide what to do next.',
  },
  '/privacy': {
    title: 'Privacy Policy | BizPilot AI',
    description: 'How BizPilot AI collects, stores and uses your business data, including Supabase storage, AI processing and deletion requests.',
  },
  '/terms': {
    title: 'Terms of Service | BizPilot AI',
    description: 'The terms that govern your use of BizPilot AI, including accounts, subscriptions, data ownership and acceptable use.',
  },
  '/security': {
    title: 'Security | BizPilot AI',
    description: 'How BizPilot AI protects your business data with tenant isolation, row-level security, encrypted transport and restricted AI access.',
  },
  '/refund-policy': {
    title: 'Refund Policy | BizPilot AI',
    description: 'BizPilot AI offers a 7-day money-back guarantee on your first paid plan plus clear handling for renewals and duplicate charges.',
  },
  '/login': {
    title: 'Sign in | BizPilot AI',
    description: 'Sign in to your BizPilot AI workspace to manage GST billing, inventory, receivables and profit.',
  },
  '/signup': {
    title: 'Create a Free Account | BizPilot AI',
    description: 'Create a free BizPilot AI account and set up your GST billing, inventory and profit dashboard in minutes.',
  },
};

function upsertMeta(attribute: 'name' | 'property', key: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let element = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', 'canonical');
    document.head.appendChild(element);
  }
  element.setAttribute('href', href);
}

/**
 * Keeps the document title, description, canonical and social preview tags in
 * sync with public routes. Static defaults in index.html cover link-unfurl
 * crawlers that do not execute JavaScript.
 */
export function PageMeta() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (pathname.startsWith('/app')) return;

    const meta = PAGE_META[pathname] ?? { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION };
    const url = `${BASE_URL}${pathname === '/' ? '/' : pathname}`;

    document.title = meta.title;
    upsertMeta('name', 'description', meta.description);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:site_name', 'BizPilot AI');
    upsertMeta('property', 'og:locale', 'en_IN');
    upsertMeta('property', 'og:title', meta.title);
    upsertMeta('property', 'og:description', meta.description);
    upsertMeta('property', 'og:url', url);
    upsertMeta('property', 'og:image', OG_IMAGE);
    upsertMeta('property', 'og:image:alt', OG_IMAGE_ALT);
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', meta.title);
    upsertMeta('name', 'twitter:description', meta.description);
    upsertMeta('name', 'twitter:image', OG_IMAGE);
    upsertCanonical(url);
  }, [pathname]);

  return null;
}
