import { Suspense } from "react";
import type { Metadata } from "next";
import { pricesPathOf, readReturn } from "@/features/payments/domain/paths";
import { returnKind } from "@/features/site/domain/pricing-content";
import { ReturnPage } from "@/features/site/ui/career/return-page";
import { confirmReturn, enterAfterPaying } from "./actions";

export const metadata: Metadata = { title: "Tu pago · Somos Deploy", robots: { index: false } };

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const single = (value: string | string[] | undefined) => (Array.isArray(value) ? value.at(-1) : value);

async function Return({ searchParams }: { searchParams: SearchParams }) {
  const { plan, status, collection_status, payment_id, preapproval_id } = await searchParams;
  const back = readReturn(single(plan), single(preapproval_id));
  return (
    <ReturnPage
      kind={returnKind(back.plan, single(status) ?? single(collection_status))}
      pricesPath={pricesPathOf(back.plan)}
      confirm={confirmReturn.bind(null, single(payment_id), back.subscriptionId)}
      enter={enterAfterPaying}
    />
  );
}

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense>
      <Return searchParams={searchParams} />
    </Suspense>
  );
}
