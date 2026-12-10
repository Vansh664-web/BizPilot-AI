import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

const LINKS = [
  { label: 'Features', href: '#features' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'FAQ', href: '#faq' },
  { label: 'Demo', href: '/demo' },
] as const;

/**
 * Floating pill navbar. Sits above the page with a glass surface that gains a
 * border + shadow once the page scrolls, so the hero stays edge-to-edge.
 */
export function LandingNavbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const close = () => setOpen(false);

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-6">
      <nav
        aria-label="Main"
        className={`mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 rounded-full px-3 pl-4 transition-all duration-200 sm:px-4 sm:pl-5 ${
          scrolled || open
            ? 'border border-border/80 bg-background/85 shadow-[var(--elevation-2)] backdrop-blur-xl'
            : 'border border-transparent bg-background/40 backdrop-blur-md'
        }`}
      >
        <Link
          to="/"
          className="flex min-w-0 items-center gap-2.5"
          onClick={close}
          aria-label="BizPilot AI home"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <span className="text-[10px] font-extrabold tracking-tight">BP</span>
          </span>
          <span className="min-w-0 truncate font-heading text-[15px] font-semibold tracking-tight">
            BizPilot AI
          </span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) =>
            link.href.startsWith('/') ? (
              <Link
                key={link.href}
                to={link.href}
                className="rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
              >
                {link.label}
              </Link>
            ) : (
              <a
                key={link.href}
                href={link.href}
                className="rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
              >
                {link.label}
              </a>
            ),
          )}
        </div>

        <div className="hidden items-center gap-1.5 md:flex">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/login">Login</Link>
          </Button>
          <Button size="sm" className="rounded-full px-4" asChild>
            <Link to="/signup">
              Start free <ArrowRight className="ml-1 size-3.5" />
            </Link>
          </Button>
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="rounded-full md:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </Button>
      </nav>

      {open && (
        <div className="mx-auto mt-2 max-w-6xl rounded-2xl border border-border/80 bg-background/95 p-2 shadow-[var(--elevation-3)] backdrop-blur-xl md:hidden">
          <div className="flex flex-col gap-0.5">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-hover hover:text-foreground"
                onClick={close}
              >
                {link.label}
              </a>
            ))}
          </div>
          <div className="mt-2 flex flex-col gap-2 border-t border-border/60 p-2 pt-3">
            <Button variant="outline" asChild onClick={close}>
              <Link to="/login">Login</Link>
            </Button>
            <Button asChild onClick={close}>
              <Link to="/signup">Start free</Link>
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
