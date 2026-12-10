import { ChevronDown } from 'lucide-react';

const FAQS = [
  {
    q: 'Who is BizPilot AI built for?',
    a: 'BizPilot AI is designed for Indian shop owners, wholesalers, distributors, and small manufacturers who want to move beyond registers and spreadsheets to track sales, inventory, expenses, and profit accurately.',
  },
  {
    q: 'Is my data secure?',
    a: 'Yes. Each business gets a private workspace. Your staff and other businesses cannot see your records. Sensitive keys never live in the browser, and access is checked on every request.',
  },
  {
    q: 'Can I export my data?',
    a: 'Yes. From the Reports & Export Center you can download any report as Excel or PDF anytime — your numbers stay yours, even if you stop using BizPilot.',
  },
  {
    q: 'Can I delete my account?',
    a: 'Yes. You can delete records inside the app whenever you want. For full account or workspace deletion, contact support and we will remove your data from active systems within a reasonable period.',
  },
  {
    q: 'How is my data backed up?',
    a: 'Your data lives in an encrypted, managed cloud database. Deleted data is removed from active systems within a reasonable period, with backups retained only as long as operationally required.',
  },
  {
    q: 'Is my data used to train AI?',
    a: 'No. We never train public AI models on your private business data. Your data is only sent to our AI provider to answer your request, and it is not used to build or improve shared models.',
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
      <div className="mx-auto max-w-3xl px-6">
        <div className="mb-10 text-center">
          <p className="text-eyebrow">FAQ</p>
          <h2 className="mt-2 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            Frequently asked questions
          </h2>
          <p className="mt-4 text-base text-muted-foreground">
            Quick answers to help you get started with confidence.
          </p>
        </div>

        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {FAQS.map((item, index) => (
            <details key={item.q} className="group" open={index === 0}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium transition-colors hover:bg-surface-hover [&::-webkit-details-marker]:hidden">
                {item.q}
                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <div className="px-5 pb-4">
                <p className="text-[13.5px] leading-relaxed text-muted-foreground">{item.a}</p>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
