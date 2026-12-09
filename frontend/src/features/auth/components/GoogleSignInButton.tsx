import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (options: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: "outline" | "filled_blue" | "filled_black";
              size?: "large" | "medium" | "small";
              text?: "signin_with" | "signup_with" | "continue_with";
              width?: number;
              shape?: "rectangular" | "pill";
            }
          ) => void;
        };
      };
    };
  }
}

const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() ?? "";

let googleScriptPromise: Promise<void> | null = null;

function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser window unavailable"));
  }
  if (window.google?.accounts?.id) {
    return Promise.resolve();
  }
  if (googleScriptPromise) {
    return googleScriptPromise;
  }

  googleScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Failed to load Google Sign-In")),
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Google Sign-In"));
    document.head.appendChild(script);
  });

  return googleScriptPromise;
}

interface GoogleSignInButtonProps {
  mode?: "continue" | "signup";
  disabled?: boolean;
  onCredential: (idToken: string) => void | Promise<void>;
}

export default function GoogleSignInButton({
  mode = "continue",
  disabled = false,
  onCredential,
}: GoogleSignInButtonProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onCredentialRef = useRef(onCredential);
  const [scriptFailed, setScriptFailed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onCredentialRef.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) {
      return;
    }

    let cancelled = false;
    loadGoogleIdentityScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.google?.accounts?.id) {
          return;
        }
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => {
            if (response.credential) {
              void onCredentialRef.current(response.credential);
            }
          },
        });
        containerRef.current.innerHTML = "";
        const width = Math.min(containerRef.current.clientWidth || 360, 400);
        window.google.accounts.id.renderButton(containerRef.current, {
          theme: "outline",
          size: "large",
          text: mode === "signup" ? "signup_with" : "continue_with",
          width,
          shape: "rectangular",
        });
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          setScriptFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [mode]);

  if (!GOOGLE_CLIENT_ID || scriptFailed) {
    return (
      <Button
        type="button"
        variant="outline"
        className="h-11 w-full gap-2"
        disabled={disabled}
        onClick={() =>
          toast.info(
            "Google Sign-In is not configured yet. Set VITE_GOOGLE_CLIENT_ID and GOOGLE_CLIENT_ID to enable it."
          )
        }
      >
        <GoogleLogo />
        Continue with Google
      </Button>
    );
  }

  return (
    <div className={disabled ? "pointer-events-none opacity-60" : undefined}>
      <div
        ref={containerRef}
        className="flex min-h-11 w-full items-center justify-center"
        aria-label="Continue with Google"
      />
      {!ready && (
        <Button type="button" variant="outline" className="h-11 w-full gap-2" disabled>
          <GoogleLogo />
          Loading Google Sign-In...
        </Button>
      )}
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12Z"
      />
    </svg>
  );
}
