import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="grid size-12 place-items-center rounded-xl border border-border bg-card shadow-xs">
        <Compass className="size-6 text-muted-foreground" />
      </div>
      <Badge variant="outline" className="mt-4">
        404
      </Badge>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">This page doesn’t exist</h1>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">
        The link may be outdated, or the module hasn’t shipped yet. Everything available today is in
        the sidebar.
      </p>
      <Button asChild className="mt-5">
        <Link to="/app/dashboard">
          <ArrowLeft className="size-4" />
          Back to dashboard
        </Link>
      </Button>
    </div>
  );
}
