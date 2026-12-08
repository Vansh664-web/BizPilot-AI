import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Shield, Lock, Database } from 'lucide-react';

const POINTS = [
  {
    icon: Lock,
    title: 'Secure sign-in',
    desc: 'Account access is protected with modern authentication practices.',
  },
  {
    icon: Database,
    title: 'Your data, your workspace',
    desc: 'Business records are stored for your account with access controls in place.',
  },
  {
    icon: Shield,
    title: 'Transparent policies',
    desc: 'Read our Privacy, Security, and Terms pages anytime.',
  },
];

export function SecuritySection() {
  return (
    <section className="px-6 py-20 lg:py-28">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary-2">Security</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Built with care for your business data</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            We take security and privacy seriously so you can focus on running your business.
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {POINTS.map((p) => (
            <Card key={p.title} className="border-border/70">
              <CardContent className="pt-6">
                <p.icon className="size-8 text-primary-2" />
                <h3 className="mt-4 text-lg font-semibold">{p.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{p.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <p className="mt-8 text-center text-sm text-muted-foreground">
          Learn more in our{' '}
          <Link to="/security" className="text-primary-2 underline-offset-4 hover:underline">
            Security
          </Link>{' '}
          and{' '}
          <Link to="/privacy" className="text-primary-2 underline-offset-4 hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
