import { AlbumPrint } from "@/components/album-print";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { authConfigured, currentIdentity } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { AuthLegalNotice } from "@/components/auth-legal-notice";
import { SignInButton } from "@/components/sign-in-button";
import { EmailAuthForm } from "@/components/email-auth-form";
import { OAuthNotice } from "@/components/oauth-notice";
import { Button } from "@/components/ui/button";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const { user, deleted } = await currentIdentity();
  if (user) redirect("/studio");
  const { error } = await searchParams;
  return (
    <main className="auth-page account-page">
      <PageHeader>
        <Button asChild variant="ghost">
          <Link href="/">
            <ArrowLeft /> Back home
          </Link>
        </Button>
      </PageHeader>
      <AlbumPrint placeId="venice" />
      <section className="auth-content">
        <h1>Sign in</h1>
        <p>Your globe stays private until you publish it.</p>
        <OAuthNotice error={deleted ? "account_deleted" : error} />
        <AuthLegalNotice />
        <SignInButton
          enabled={authConfigured()}
          restartDeletedAccount={deleted}
        />
        <span className="muted text-xs">or use your email</span>
        <EmailAuthForm mode="sign-in" enabled={authConfigured()} />
        <p className="text-sm">
          New here? <Link href="/sign-up">Create an account</Link>
        </p>
        <Link href="/demo" className="auth-example">
          Just looking? Explore an example →
        </Link>
      </section>
    </main>
  );
}
