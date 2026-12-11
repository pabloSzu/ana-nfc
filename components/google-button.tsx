"use client";

// "Continuar con Google" con el botón oficial de Google (Google Identity Services). El cartel de
// Google dice "bionfc.com" porque el pedido sale de esta página, no de Supabase. Google devuelve un
// token y signInWithGoogle abre la sesión. Sin NEXT_PUBLIC_GOOGLE_CLIENT_ID no se muestra nada.
//
// tagCode: en /activar, el código de la tarjetita (la cuenta se crea solo si es válido). En
// "Entrar" va null: el Gmail tiene que tener cuenta.
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { signInWithGoogle } from "@/app/mi/auth-actions";

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
const OFFLINE = "No pudimos conectarnos. Revisá tu internet y probá de nuevo.";

type GoogleId = {
  initialize: (options: Record<string, unknown>) => void;
  renderButton: (element: HTMLElement, options: Record<string, unknown>) => void;
  prompt: () => void;
  cancel: () => void;
};
declare global { interface Window { google?: { accounts: { id: GoogleId } } } }

// Un nonce por intento: Google firma su hash dentro del token y Supabase controla que coincida
// con el original. Así un token robado no sirve para abrir otra sesión.
async function newNonce() {
  const raw = Array.from(crypto.getRandomValues(new Uint8Array(24)), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  return { raw, hashed: Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("") };
}

export default function GoogleButton({ title, tagCode = null, onDone }: { title: string; tagCode?: string | null; onDone: () => void | Promise<void> }) {
  const slot = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // El callback de Google queda fijo al inicializar: lee siempre el código y onDone actuales.
  const latest = useRef({ tagCode, onDone });
  useEffect(() => { latest.current = { tagCode, onDone }; });

  useEffect(() => {
    const google = window.google?.accounts.id;
    const element = slot.current;
    if (!ready || !google || !element) return;
    let cancelled = false;
    newNonce().then(({ raw, hashed }) => {
      if (cancelled) return;
      google.initialize({
        client_id: CLIENT_ID,
        nonce: hashed,
        context: "use",
        itp_support: true,
        // One Tap: en el celular aparece abajo "Continuar como …" con su cuenta de Google. Si lo
        // cierra, Google no lo vuelve a mostrar por un tiempo; el botón queda siempre.
        use_fedcm_for_prompt: true,
        cancel_on_tap_outside: true,
        auto_select: false,
        callback: async ({ credential }: { credential: string }) => {
          setBusy(true); setError("");
          const result = await signInWithGoogle(credential, raw, latest.current.tagCode).catch(() => ({ ok: false as const, error: OFFLINE }));
          if (!result.ok) { setBusy(false); setError(result.error); return; }
          await latest.current.onDone();
          setBusy(false);
        },
      });
      element.replaceChildren();
      google.renderButton(element, { type: "standard", theme: "outline", size: "large", shape: "pill", text: "continue_with", logo_alignment: "center", locale: "es", width: Math.min(400, element.offsetWidth || 320) });
      google.prompt();
    });
    return () => { cancelled = true; google.cancel(); };
  }, [ready]);

  if (!CLIENT_ID) return null;
  return <div className="mi-google">
    <span className="mi-google-title">{title}</span>
    <Script src="https://accounts.google.com/gsi/client" onReady={() => setReady(true)} />
    <div ref={slot} className={`mi-google-slot${busy ? " is-busy" : ""}`} aria-busy={busy} />
    {busy && <p className="mi-hint"><i className="spin" aria-hidden="true" /> Entrando con Google…</p>}
    {error && <p className="mi-error" role="alert">{error}</p>}
    <p className="mi-or"><span>o con tu email</span></p>
  </div>;
}
