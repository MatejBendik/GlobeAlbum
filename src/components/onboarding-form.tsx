"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { ArrowRight, Loader2, LockKeyhole } from "lucide-react";
import { onboardingAction, previewProfileAction } from "@/app/actions";
import { Button } from "./ui/button";

export function OnboardingForm({ baseUrl }: { baseUrl: string }) {
  const [state, action, pending] = useActionState(onboardingAction, {});
  const [ready, setReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [dismissedState, setDismissedState] = useState(state);
  const usernameRef = useRef<HTMLInputElement>(null);
  useEffect(() => setReady(true), []);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [checking, setChecking] = useState(false);
  const [addressError, setAddressError] = useState("");
  const failedState = state.error ? state : null;
  const submitError = !pending && dismissedState !== state ? state.error : "";
  const nameError =
    name.length > 0 && !name.trim() ? "Enter a display name." : "";
  const origin = baseUrl.replace(/\/+$/, "");

  useEffect(() => {
    let active = true;
    setUsername("");
    setAddressError("");
    if (!name.trim()) {
      setChecking(false);
      return;
    }
    setChecking(true);
    const timer = setTimeout(async () => {
      try {
        const result = await previewProfileAction(name);
        if (!active) return;
        if (result?.username) {
          setUsername(result.username);
        } else {
          setAddressError(
            result?.error || "Could not check your address. Please try again.",
          );
        }
      } catch {
        if (active)
          setAddressError("Could not check your address. Please try again.");
      } finally {
        if (active) setChecking(false);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [name, failedState, attempt]);

  const nameDescribedBy =
    [
      nameError ? "displayName-error" : "",
      submitError ? "onboarding-error" : "",
    ]
      .filter(Boolean)
      .join(" ") || undefined;
  const usernameDescribedBy = [
    "address-preview",
    "address-hint",
    addressError ? "address-error" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <form
      action={action}
      className="form-stack"
      aria-busy={pending || undefined}
      onSubmit={(event) => {
        if (!ready || pending || checking || !username || !name.trim()) {
          event.preventDefault();
        }
      }}
    >
      <div className="field">
        <label htmlFor="displayName">What should we call you?</label>
        <input
          id="displayName"
          name="displayName"
          placeholder="Your display name"
          maxLength={60}
          required
          autoComplete="nickname"
          disabled={!ready || pending}
          value={name}
          aria-invalid={Boolean(nameError || submitError) || undefined}
          aria-describedby={nameDescribedBy}
          onChange={(event) => {
            setDismissedState(state);
            setName(event.target.value);
          }}
        />
        {nameError && (
          <p id="displayName-error" role="alert" className="form-error">
            {nameError}
          </p>
        )}
      </div>
      <div className="field">
        <label htmlFor="username">Your globe address</label>
        <input
          ref={usernameRef}
          id="username"
          name="username"
          value={username}
          readOnly
          placeholder="your-name"
          aria-invalid={Boolean(addressError) || undefined}
          aria-busy={checking || undefined}
          aria-describedby={usernameDescribedBy}
        />
        <p
          id="address-preview"
          className="field-hint profile-address"
          aria-live="polite"
          aria-atomic="true"
        >
          {checking
            ? "Checking your address…"
            : username
              ? `${origin}/u/${username}`
              : "Your globe link will appear here."}
        </p>
        <p id="address-hint" className="field-hint">
          Generated from your name. Your address stays fixed after creation.
        </p>
        {addressError && (
          <div>
            <p id="address-error" role="alert" className="form-error">
              {addressError}
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setDismissedState(state);
                setAttempt((value) => value + 1);
                usernameRef.current?.focus();
              }}
            >
              Retry address check
            </Button>
          </div>
        )}
      </div>
      <div className="privacy-note">
        <LockKeyhole size={16} aria-hidden="true" />
        <p>Your globe starts private. You decide when to share it.</p>
      </div>
      {submitError && (
        <p id="onboarding-error" role="alert" className="form-error">
          {submitError}
        </p>
      )}
      <Button
        size="lg"
        disabled={pending || checking || !username}
        aria-busy={pending || undefined}
        type="submit"
      >
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        Create my globe
        {!pending && <ArrowRight aria-hidden="true" />}
      </Button>
    </form>
  );
}
