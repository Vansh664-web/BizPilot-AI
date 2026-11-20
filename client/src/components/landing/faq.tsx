import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const FAQS = [
  {
    q: 'Who is BizPilot AI built for?',
    a: 'BizPilot AI is designed for Indian shop owners, wholesalers, distributors, and small manufacturers who want to move beyond registers and spreadsheets to track sales, inventory, expenses, and profit accurately.',
  },
  {
    q: 'Is my data secure?',
    a: 'Yes. Your data is stored securely with tenant isolation, and sensitive keys never live in the browser. Row-level security ensures each business can only access its own records.',
  },
  {
    q: 'Do I need accounting knowledge to use it?',
    a: 'No. BizPilot AI is built to be simple and practical — you record everyday transactions and the system calculates revenue, COGS, gross and net profit, and receivables for you in ₹.',
  },
  {
    q: 'Can I start on the Free plan?',
    a: 'Absolutely. The Free plan lets you explore the dashboard with up to 50 records. You can upgrade anytime as your business grows to unlock full inventory, AI features, and reports.',
  },
  {
    q: 'Does it support GST and Indian invoicing?',
    a: 'Yes. BizPilot AI is GST-aware and built around Indian business workflows, with amounts formatted in the Indian numbering system (e.g., ₹1,25,000).',
  },
];

export function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-24 py-20 lg:py-28">
      <div className="mx-auto max-w-4xl px-6">
        <div className="mb-12 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">FAQ</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Frequently asked questions</h2>
          <p className="mt-4 text-lg text-muted-foreground">Quick answers to help you get started with confidence.</p>
        </div>

        <div className="grid gap-4">
          {FAQS.map((item) => (
            <Card key={item.q} className="border-border/70">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold leading-snug">{item.q}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted-foreground">{item.a}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
