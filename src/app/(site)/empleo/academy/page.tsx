import { openPurchase } from "@/features/payments/infrastructure/purchase-actions";
import { pageMetadata, serviceStructuredData } from "@/features/site/domain/seo";
import { AcademyPage } from "@/features/site/ui/academy/academy-page";
import { StructuredData } from "@/features/site/ui/shell/structured-data";

export const metadata = pageMetadata("/empleo/academy");

export default function Page() {
  return (
    <>
      <StructuredData data={serviceStructuredData("/empleo/academy")} />
      <AcademyPage buy={openPurchase} />
    </>
  );
}
