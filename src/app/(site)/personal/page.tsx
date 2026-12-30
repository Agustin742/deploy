import { pageMetadata, serviceStructuredData } from "@/features/site/domain/seo";
import { YourselfPage } from "@/features/site/ui/yourself/yourself-page";
import { StructuredData } from "@/features/site/ui/shell/structured-data";

export const metadata = pageMetadata("/personal");

export default function Page() {
  return (
    <>
      <StructuredData data={serviceStructuredData("/personal")} />
      <YourselfPage />
    </>
  );
}
