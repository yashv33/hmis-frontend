import { Button } from "@/components/ui/button";

/** Placeholder rows while a homepage list loads (same row height as the real ones). */
export function ListSkeleton({ rows, className }: { rows: number; className?: string }) {
  return (
    <ul aria-hidden="true" className={className}>
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="border-b border-pneutral-200 py-4">
          <div className="h-12 animate-pulse rounded-xsm bg-pneutral-100 motion-reduce:animate-none" />
        </li>
      ))}
    </ul>
  );
}

/** A homepage list could not be loaded: say so and offer to try again. */
export function ListError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 py-4">
      <p className="font-paragraph text-typo-md text-pneutral-700">
        We couldn&apos;t load {what} right now. Please try again.
      </p>
      <Button variant="outlined" tone="secondary" size="sm" shape="pill" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
