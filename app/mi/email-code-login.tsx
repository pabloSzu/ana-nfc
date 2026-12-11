"use client";

// Los dos pasos de la entrada sin contraseña: email y después el código de 6 números que llega
// por mail. "Entrar" (/mi/entrar) usa los dos; "Activar" (/activar) pide el email en su propia
// pantalla (junto al código de la chapita) y usa solo CodeStep.
import { useEffect, useState, type FormEvent } from "react";
import { sendLoginCode, verifyLoginCode } from "./auth-actions";
import { CONTACT_EMAIL, CONTACT_WHATSAPP } from "@/lib/terms";
import GoogleButton from "@/components/google-button";

const OFFLINE = "No pudimos conectarnos. Revisá tu internet y probá de nuevo.";

export default function EmailCodeLogin({ onDone }: { onDone: () => void | Promise<void> }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    // Si se corta internet o el servidor no responde, mejor un aviso que "Mandando…" para siempre.
    const result = await sendLoginCode(email).catch(() => ({ ok: false as const, error: OFFLINE }));
    setBusy(false);
    if (result.ok) setSent(true); else setError(result.error);
  }

  return sent
    ? <CodeStep email={email} onDone={onDone} onChangeEmail={() => setSent(false)} />
    : <form className="mi-form" onSubmit={send}>
        <GoogleButton title="Entrá con" onDone={onDone} />
        <EmailRow email={email} onChange={setEmail} busy={busy} />
        {error && <p className="mi-error" role="alert">{error}</p>}
        <p className="mi-hint mi-email-hint">Te mandamos un código de 6 números. Sin contraseña.</p>
      </form>;
}

// La opción del email en una sola fila: el campo y "Enviar código" juntos, del mismo alto que el
// botón de Google, para que se lea "con Google" o "con tu email".
export function EmailRow({ email, onChange, busy }: { email: string; onChange: (email: string) => void; busy: boolean }) {
  return <div className="mi-email-row">
    <input type="email" inputMode="email" autoComplete="email" required aria-label="Tu email" value={email} placeholder="tu@email.com" onChange={(event) => onChange(event.target.value)} />
    <button type="submit" disabled={busy} aria-label={busy ? "Mandando el código" : undefined}>{busy ? <i className="spin" aria-hidden="true" /> : "Enviar código"}</button>
  </div>;
}

// El código que llegó por mail (el primero ya se mandó al llegar acá).
export function CodeStep({ email, tagCode = "", submitLabel = "Entrar", onDone, onChangeEmail }: { email: string; tagCode?: string; submitLabel?: string; onDone: () => void | Promise<void>; onChangeEmail: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sends, setSends] = useState(1);
  // Espera antes de "Mandar otro código": el mail tarda unos segundos y apretarlo de nervios solo
  // gasta envíos (hay un máximo por hora).
  const [wait, setWait] = useState(60);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function resend() {
    setBusy(true); setError("");
    const result = await sendLoginCode(email, tagCode).catch(() => ({ ok: false as const, error: OFFLINE }));
    setBusy(false);
    if (result.ok) { setSends((count) => count + 1); setWait(60); } else setError(result.error);
  }

  async function verify(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    const result = await verifyLoginCode(email, code).catch(() => ({ ok: false as const, error: OFFLINE }));
    if (!result.ok) { setBusy(false); setError(result.error); return; }
    await onDone();
    setBusy(false);
  }

  return <form className="mi-form" onSubmit={verify}>
    <p className="mi-hint">Te mandamos un código a <strong>{email}</strong>. Si no lo ves, fijate en spam o promociones.</p>
    <label className="mi-field"><span>Código del mail</span><input className="mi-code-input" inputMode="numeric" autoComplete="one-time-code" required maxLength={8} value={code} placeholder="123456" onChange={(event) => setCode(event.target.value)} autoFocus /></label>
    {error && <p className="mi-error" role="alert">{error}</p>}
    <button className="mi-button" type="submit" disabled={busy || code.replace(/\D/g, "").length < 6}>{busy ? <><i className="spin" aria-hidden="true" />{submitLabel === "Entrar" ? "Entrando…" : "Activando…"}</> : submitLabel}</button>
    <p className="mi-hint">{wait > 0 ? <span>Podés pedir otro en {wait}s</span> : <button type="button" className="mi-link" onClick={resend} disabled={busy}>Mandar otro código</button>} · <button type="button" className="mi-link" onClick={onChangeEmail}>Cambiar email</button></p>
    {sends >= 2 && <p className="mi-hint">¿Sigue sin llegar? Revisá que el email esté bien escrito y la carpeta de spam. Si no, escribinos por <a className="mi-link" href={CONTACT_WHATSAPP} target="_blank" rel="noopener noreferrer">WhatsApp</a> o a {CONTACT_EMAIL} y te ayudamos.</p>}
  </form>;
}
