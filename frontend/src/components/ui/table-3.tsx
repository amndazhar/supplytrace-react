import type { ReactNode } from "react";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/* Line-item document table (adapted from the "table-3" block).
   Same layout as the original; the hard-coded invoice data became props so the purchase-order
   page can pass real records. Called with no props it renders the original demo invoice. */

export type LineItem = {
  description: string;
  category?: string;
  qty: number;
  unit: string;
  unitPrice: number;
};

export type TableBlockProps = {
  issuerName?: string;
  issuerSub?: string;
  docRef?: string;
  docMeta?: string;
  caption?: ReactNode;
  lineItems?: LineItem[];
  taxRate?: number;
  /** Extra footer charges between subtotal and tax, e.g. shipping. */
  charges?: { label: string; amount: number }[];
  totalLabel?: string;
  currency?: string;
  /** Number-format locale, e.g. "en-MY" so MYR prints as RM10,840.40. */
  locale?: string;
  /** Custom amount formatter; overrides currency/locale (keeps amounts identical to the host app). */
  formatAmount?: (n: number) => string;
  /** Drop the outer section padding/centering when embedded in a page panel. */
  embedded?: boolean;
};

const DEMO_ITEMS: LineItem[] = [
  { description: "Brand identity design", category: "Design", qty: 1, unit: "project", unitPrice: 3200 },
  { description: "UI component library", category: "Development", qty: 1, unit: "project", unitPrice: 5800 },
  { description: "Content strategy workshop", category: "Consulting", qty: 3, unit: "session", unitPrice: 450 },
  { description: "Copywriting: landing pages", category: "Content", qty: 5, unit: "page", unitPrice: 280 },
  { description: "QA & usability testing", category: "Development", qty: 8, unit: "hour", unitPrice: 95 },
  { description: "Project management", category: "Consulting", qty: 12, unit: "hour", unitPrice: 75 },
];

function SummaryLabel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <>
      <TableCell colSpan={3} className={`pl-3 sm:hidden ${className}`}>
        {children}
      </TableCell>
      <TableCell colSpan={4} className={`hidden pl-3 sm:table-cell md:hidden ${className}`}>
        {children}
      </TableCell>
      <TableCell colSpan={5} className={`hidden pl-3 md:table-cell ${className}`}>
        {children}
      </TableCell>
    </>
  );
}

export default function TableBlock({
  issuerName = "Acme Studio",
  issuerSub = "hello@acmestudio.io",
  docRef = "INV-2026-047",
  docMeta = "Issued Jun 17, 2026, due Jul 17, 2026",
  caption = (
    <>
      Billed to <span className="font-medium text-foreground">Northgate Holdings Ltd.</span> Net 30 payment terms apply.
    </>
  ),
  lineItems = DEMO_ITEMS,
  taxRate = 0.08,
  charges = [],
  totalLabel = "Total Due",
  currency = "USD",
  locale = "en-US",
  formatAmount,
  embedded = false,
}: TableBlockProps) {
  const fmt =
    formatAmount ??
    ((n: number) => new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: 2 }).format(n));

  const subtotal = lineItems.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
  const tax = subtotal * taxRate;
  const total = subtotal + tax + charges.reduce((s, c) => s + c.amount, 0);
  const taxPct = `${+(taxRate * 100).toFixed(2)}%`;

  return (
    <section
      className={
        embedded
          ? "w-full text-foreground"
          : "flex w-full items-center justify-center bg-background px-6 py-12 text-foreground"
      }
    >
      <div className={embedded ? "w-full" : "w-full max-w-2xl"}>
        <div className="flex flex-col gap-1 border-b border-border pb-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-base font-semibold text-foreground">{issuerName}</span>
              <span className="text-xs text-muted-foreground">{issuerSub}</span>
            </div>
            <div className="flex flex-col items-end gap-0.5">
              <span className="font-mono text-xs font-medium text-foreground">{docRef}</span>
              <span className="text-right text-xs text-muted-foreground">{docMeta}</span>
            </div>
          </div>
        </div>

        <div className="mt-6 rounded-xl border border-border bg-card">
          <Table>
            {caption && (
              <TableCaption className="mt-0 border-t border-border px-3 py-2.5 text-left">{caption}</TableCaption>
            )}
            <TableHeader>
              <TableRow>
                <TableHead className="pl-3">Description</TableHead>
                <TableHead className="hidden sm:table-cell">Category</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="hidden text-right md:table-cell">Unit</TableHead>
                <TableHead className="text-right">Unit Price</TableHead>
                <TableHead className="pr-3 text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {lineItems.map((item, i) => (
                <TableRow key={`${item.description}-${i}`}>
                  <TableCell className="pl-3 font-medium">{item.description}</TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">{item.category ?? "—"}</TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums">
                    {item.qty.toLocaleString("en-US")}
                  </TableCell>
                  <TableCell className="hidden text-right text-muted-foreground md:table-cell">{item.unit}</TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums">{fmt(item.unitPrice)}</TableCell>
                  <TableCell className="pr-3 text-right font-medium tabular-nums">
                    {fmt(item.qty * item.unitPrice)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow className="border-0">
                <SummaryLabel className="text-muted-foreground">Subtotal</SummaryLabel>
                <TableCell className="pr-3 text-right tabular-nums">{fmt(subtotal)}</TableCell>
              </TableRow>
              {charges.map((c) => (
                <TableRow key={c.label} className="border-0">
                  <SummaryLabel className="text-muted-foreground">{c.label}</SummaryLabel>
                  <TableCell className="pr-3 text-right tabular-nums">{fmt(c.amount)}</TableCell>
                </TableRow>
              ))}
              <TableRow className="border-0">
                <SummaryLabel className="text-muted-foreground">{`Tax (${taxPct})`}</SummaryLabel>
                <TableCell className="pr-3 text-right tabular-nums">{fmt(tax)}</TableCell>
              </TableRow>
              <TableRow>
                <SummaryLabel className="font-semibold text-foreground">{totalLabel}</SummaryLabel>
                <TableCell className="pr-3 text-right font-semibold text-foreground tabular-nums">
                  {fmt(total)}
                </TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </div>
      </div>
    </section>
  );
}
