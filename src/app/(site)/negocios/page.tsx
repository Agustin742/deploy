import { pageMetadata, serviceStructuredData } from "@/features/site/domain/seo";
import { BusinessPage } from "@/features/site/ui/business/business-page";
import { StructuredData } from "@/features/site/ui/shell/structured-data";

export const metadata = pageMetadata("/negocios");

export default function Page() {
  return (
    <>
      <StructuredData data={serviceStructuredData("/negocios")} />
      <BusinessPage />
    </>
  );
}
