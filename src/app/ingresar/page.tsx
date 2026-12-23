import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EMAIL_NOT_ALLOWED } from "@/features/access/domain/access-error";
import { APP_PATH } from "@/features/auth/domain/route-guard";
import { isGoogleEnabled } from "@/features/auth/infrastructure/auth";
import { getAccess } from "@/features/auth/infrastructure/session";
import { SignInContainer } from "@/features/auth/ui/sign-in-container";
import { PRIVACY_PATH } from "@/features/legal/domain/privacy";
import { readEndedAccess } from "@/features/payments/infrastructure/ended-access";
import { EndedAccessContainer } from "@/features/payments/ui/ended-access-container";
import { getDb } from "@/shared/db/get-db";
import { PageHeader } from "@/shared/ui/page-header";

export const metadata: Metadata = { title: "Ingresar · Deploy your Career" };

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

/** Allowed visitors skip the form. Reads the session, the error param and env per request. */
async function SignIn({ searchParams }: { searchParams: SearchParams }) {
  const access = await getAccess();
  if (access.state === "allowed") redirect(APP_PATH);
  const { error } = await searchParams;
  if (access.state === "denied") {
    const ended = await readEndedAccess(getDb(), access.email, new Date());
    if (ended) return <EndedAccessContainer email={access.email} initial={ended} />;
  }
  // Someone removed may still have a session cookie: they get the same "no access" message.
  const noAccess = access.state === "denied" || error === EMAIL_NOT_ALLOWED;
  return <SignInContainer googleEnabled={isGoogleEnabled()} initialNoAccess={noAccess} />;
}

export default function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader href="/" label="Deploy your Career, inicio" />
      <div className="px-4 pb-12">
        <Suspense fallback={<p className="pt-12 text-center text-muted">Cargando…</p>}>
          <SignIn searchParams={searchParams} />
        </Suspense>
        <p className="mt-8 text-center text-small text-muted">
          Al ingresar aceptás que tus datos se traten según la{" "}
          <Link href={PRIVACY_PATH} className="font-semibold text-ink underline underline-offset-2 hover:text-accent">
            política de privacidad
          </Link>
          .
        </p>
      </div>
    </>
  );
}
