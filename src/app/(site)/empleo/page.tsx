import { openPurchase } from "@/features/payments/infrastructure/purchase-actions";
import { pageMetadata, serviceStructuredData } from "@/features/site/domain/seo";
import { CareerPage } from "@/features/site/ui/career/career-page";
import { StructuredData } from "@/features/site/ui/shell/structured-data";

export const metadata = pageMetadata("/empleo");

export default function Page() {
  return (
    <>
      <StructuredData data={serviceStructuredData("/empleo")} />
      <CareerPage buy={openPurchase} />
    </>
  );
}
