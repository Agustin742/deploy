import Image from "next/image";

/**
 * The brand mark: the frog from the hero illustration on a lime badge.
 * Decorative: the link or button around it carries the accessible name.
 */
export function BrandMark({ className }: { className?: string }) {
  return <Image src="/brand-mark.webp" width={144} height={144} alt="" aria-hidden="true" className={className} />;
}
