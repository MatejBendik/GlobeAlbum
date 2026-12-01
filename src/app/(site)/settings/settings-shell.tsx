import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import type { NavigationViewer } from "@/lib/navigation-viewer";

export function SettingsShell({
  children,
  viewer,
}: {
  children: ReactNode;
  viewer?: NavigationViewer;
}) {
  return (
    <div className="settings-page">
      <PageHeader viewer={viewer}>
        <Button asChild variant="ghost" className="compact-nav-action">
          <Link href="/studio" aria-label="Back to my globe">
            <ArrowLeft />
            <span>My globe</span>
          </Link>
        </Button>
      </PageHeader>
      <main className="settings-content">
        <div className="settings-heading">
          <h1>Profile settings</h1>
          <p>
            Choose how you appear on your globe and manage access to your
            account.
          </p>
        </div>
        {children}
      </main>
    </div>
  );
}
