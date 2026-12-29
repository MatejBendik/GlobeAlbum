import { AlbumPrint } from "@/components/album-print";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { PageHeader } from "@/components/page-header";
import { toNavigationViewer } from "@/lib/navigation-viewer";
import { OnboardingForm } from "@/components/onboarding-form";

export default async function OnboardingPage() {
  const user = await currentUser();
  if (!user) redirect("/sign-in");
  if (await getDb().globe.findUnique({ where: { userId: user.id } }))
    redirect("/studio");
  return (
    <main className="auth-page account-page">
      <PageHeader viewer={toNavigationViewer(user)} />
      <AlbumPrint placeId="cinque-terre" />
      <section className="onboarding-content">
        <h1>Your display name</h1>
        <p>Your name can change later. Your profile link is permanent.</p>
        <OnboardingForm baseUrl={process.env.APP_ORIGIN || ""} />
      </section>
    </main>
  );
}
