import type { Metadata } from "next";
import { PrivacyPolicy } from "@/features/legal/ui/privacy-policy";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Política de privacidad · Deploy your Career" };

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
