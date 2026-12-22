"use client";

import { useEffect, useRef, useState } from "react";
import { DEMO_EMBED_USERNAME, EMBED_SANDBOX, embedPath } from "@/lib/embed";

export function LandingEmbed({ title }: { title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [load, setLoad] = useState(false);
  useEffect(() => {
    // Native lazy loading can start a second WebGL renderer during hero startup.
    if (!frame.current || !("IntersectionObserver" in window)) {
      setLoad(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        setLoad(true);
      },
      { rootMargin: "300px 0px" },
    );
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);
  return (
    <iframe
      ref={frame}
      id="embedded-globe"
      src={load ? embedPath(DEMO_EMBED_USERNAME, "light") : undefined}
      title={title}
      loading="lazy"
      sandbox={EMBED_SANDBOX}
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}
