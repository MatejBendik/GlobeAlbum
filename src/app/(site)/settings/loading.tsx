import { SettingsShell } from "./settings-shell";

export default function LoadingSettings() {
  return (
    <SettingsShell>
      <p className="sr-only" role="status">
        Loading profile settings…
      </p>
      <div className="settings-skeleton" aria-hidden="true">
        <div className="settings-identity">
          <span className="settings-avatar settings-skeleton-avatar" />
          <div className="settings-skeleton-lines">
            <span />
            <span />
          </div>
        </div>
        <div className="settings-section-nav settings-skeleton-nav">
          <span />
          <span />
          <span />
        </div>
        <div className="settings-section">
          <div className="settings-skeleton-lines">
            <span />
            <span />
          </div>
          <div className="settings-form settings-skeleton-fields">
            <span />
            <span />
          </div>
        </div>
      </div>
    </SettingsShell>
  );
}
