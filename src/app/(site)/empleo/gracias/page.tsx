import { Suspense } from "react";
import type { Metadata } from "next";
import { returnKind } from "@/features/site/domain/pricing-content";
import { ReturnPage } from "@/features/site/ui/career/return-page";

export const metadata: Metadata = { title: "Tu pago · Somos Deploy", robots: { index: false } };

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const single = (value: string | string[] | undefined) => (Array.isArray(value) ? value.at(-1) : value);

async function Return({ searchParams }: { searchParams: SearchParams }) {
  const { plan, status, collection_status } = await searchParams;
  return <ReturnPage kind={returnKind(single(plan), single(status) ?? single(collection_status))} />;
}

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense>
      <Return searchParams={searchParams} />
    </Suspense>
  );
}
