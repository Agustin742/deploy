import type { Metadata } from "next";
import { PRIVACY_PATH } from "@/features/legal/domain/privacy";
import { PrivacyPolicy } from "@/features/legal/ui/privacy-policy";
import { absoluteUrl } from "@/features/site/domain/seo";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = {
  title: "Política de privacidad · Deploy your Career",
  alternates: { canonical: absoluteUrl(PRIVACY_PATH) },
};

export default function PrivacyPage() {
  return (
    <>
      <PageHeader href="/" label="Deploy your Career, inicio" />
      <div className="px-4 pb-16">
        <PrivacyPolicy />
      </div>
    </>
  );
}
