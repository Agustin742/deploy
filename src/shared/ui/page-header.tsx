import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "./brand-mark";

export interface PageHeaderProps {
  /** Where the brand links to. */
  href: string;
  /** Accessible name of the brand link. */
  label: string;
  /** Optional actions at the right end. */
  children?: ReactNode;
  /** Matches the wider pages that carry a side navigation (admin). */
  wide?: boolean;
}

/** Slim header with the brand for pages outside the landing and the app shell (sign-in, admin). */
export function PageHeader({ href, label, children, wide = false }: PageHeaderProps) {
  return (
    <header className="border-b border-line bg-bg">
      <div className={`mx-auto flex h-16 ${wide ? "max-w-[1380px]" : "max-w-[1180px]"} items-center gap-3 px-4`}>
        <Link href={href} className="flex shrink-0 items-center gap-2.5 rounded-control" aria-label={label}>
          <BrandMark className="size-9 shrink-0" />
          <b className="font-display text-section font-extrabold tracking-tight">Deploy your Career</b>
        </Link>
        {children ? <div className="ml-auto flex items-center gap-2">{children}</div> : null}
      </div>
    </header>
  );
}
