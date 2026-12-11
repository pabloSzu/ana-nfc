"use client";

// Activar en dos pantallas: 1) el código de la tarjetita, el email y los términos (se aceptan al
// seguir, sin casilla); 2) el código de 6 números que llegó al mail. Después activateTag lleva al
// editor (o "Continuar con Google", que saltea el mail). Si ya entró antes, la 1 no pide email y se confirma con qué cuenta queda.
import { useState, type FormEvent } from "react";
import { CodeStep, EmailRow } from "../mi/email-code-login";
import TermsSheet from "./terms-sheet";
import GoogleButton from "@/components/google-button";
import { activateTag, checkTagCode, sendLoginCode, switchAccount } from "../mi/auth-actions";
import { formatCode } from "@/lib/pet-tags";

const OFFLINE = "No pudimos conectarnos. Revisá tu internet y probá de nuevo.";

export default function ActivateFlow({ initialCode, signedInEmail }: { initialCode: string; signedInEmail: string }) {
  const cameFromPackagingQr = Boolean(initialCode);
  const [code, setCode] = useState(initialCode ? formatCode(initialCode) : "");
  const [email, setEmail] = useState("");
  const [termsOpen, setTermsOpen] = useState(false);
  const [showPublic, setShowPublic] = useState(false);
  // Si el código vino del QR del packaging se muestra en una línea; "Cambiar" abre el campo.
  const [editingCode, setEditingCode] = useState(!cameFromPackagingQr);
  const [step, setStep] = useState<"start" | "mail" | "confirm">("start");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Si ya entró con su email y la activación falló, al reintentar no se le vuelve a pedir el mail.
  const [signedIn, setSignedIn] = useState(Boolean(signedInEmail));
  const progress = <ol className="mi-progress" aria-label="Pasos para activar la chapita">
    <li className={step === "start" ? "is-current" : "is-done"}><span>{step === "start" ? "1" : "✓"}</span>Tu cuenta</li>
    <li className={step !== "start" ? "is-current" : ""}><span>2</span>Confirmar</li>
    <li><span>3</span>Datos</li>
  </ol>;

  async function activate() {
    setBusy(true); setError("");
    // Seguir con el aviso de términos a la vista es aceptarlos. Si sale bien, activateTag redirige
    // al editor; si vuelve, es que falló. Next avisa la redirección como un error (NEXT_REDIRECT):
    // ese se deja pasar, no es falta de conexión.
    const result = await activateTag(code, true).catch((error) => {
      if (String((error as { digest?: string })?.digest).startsWith("NEXT_REDIRECT")) throw error;
      return { ok: false as const, error: OFFLINE };
    });
    setBusy(false);
    if (!result.ok) { setError(result.error); setStep("start"); }
  }

  async function submitStart(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    if (!signedIn) {
      // sendLoginCode revisa el código de la chapita antes de mandar el mail.
      const result = await sendLoginCode(email, code).catch(() => ({ ok: false as const, error: OFFLINE }));
      setBusy(false);
      if (result.ok) setStep("mail"); else setError(result.error);
      return;
    }
    // Si se corta internet o el servidor no responde, mejor un aviso que "Revisando…" para siempre.
    const result = await checkTagCode(code).catch(() => ({ ok: false as const, error: OFFLINE }));
    setBusy(false);
    if (!result.ok) { setError(result.error); return; }
    // Una sesión vieja puede pertenecer a otra persona o al dueño de otra chapita. No activamos
    // con un solo toque: mostramos el email en grande y exigimos una confirmación explícita.
    if (signedInEmail) setStep("confirm"); else await activate();
  }

  if (step === "confirm") return <>{progress}<div className="mi-card">
    <p className="mi-success">Esta chapita quedará a nombre de <strong>{signedInEmail}</strong>.</p>
    <p className="mi-hint">Después vas a usar ese email para editar los datos de tu mascota.</p>
    {error && <p className="mi-error" role="alert">{error}</p>}
    <button className="mi-button" type="button" disabled={busy} onClick={activate}>{busy ? <><i className="spin" aria-hidden="true" />Activando…</> : "Sí, activar con este email"}</button>
    <button className="mi-link" type="button" disabled={busy} onClick={() => switchAccount(code)}>No es mi email · usar otro</button>
  </div></>;

  if (step === "mail") return <>{progress}<div className="mi-card">
    <CodeStep email={email} tagCode={code} submitLabel="Activar mi chapita" onChangeEmail={() => { setStep("start"); setError(""); }} onDone={async () => { setSignedIn(true); await activate(); }} />
    {error && <p className="mi-error" role="alert">{error}</p>}
  </div></>;

  return <>{progress}<form className="mi-card mi-form" onSubmit={submitStart}>
    {editingCode
      ? <label className="mi-field"><span>Código de la tarjetita</span><input className="mi-code-input" required autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={12} value={code} placeholder="ABCD-2346" onChange={(event) => setCode(event.target.value.toUpperCase())} /></label>
      : <div className="mi-code-found" role="status"><span aria-hidden="true">✓</span><p><strong>Chapita encontrada</strong><small>Código <b>{code}</b> · <button type="button" className="mi-inline-link" onClick={() => setEditingCode(true)}>Cambiar</button></small></p></div>}
    {signedIn
      ? <>
          {error && <p className="mi-error" role="alert">{error}</p>}
          <button className="mi-button" type="submit" disabled={busy}>{busy ? <><i className="spin" aria-hidden="true" />Revisando…</> : "Seguir"}</button>
        </>
      : <>
          <GoogleButton title="Activala con" tagCode={code} onDone={async () => { setSignedIn(true); await activate(); }} />
          <EmailRow email={email} onChange={setEmail} busy={busy} />
          {error && <p className="mi-error" role="alert">{error}</p>}
          <p className="mi-hint mi-email-hint">Te mandamos un código de 6 números. Sin contraseña.</p>
        </>}
    <p className="mi-terms-note">Al seguir aceptás los <button type="button" className="mi-inline-link" onClick={() => setTermsOpen(true)}>términos</button> y que la ficha de tu mascota sea pública · <button type="button" className="mi-inline-link is-soft" aria-expanded={showPublic} onClick={() => setShowPublic(!showPublic)}>Qué se muestra</button></p>
    {showPublic && <p className="mi-public-note">Solo lo que cargues en la ficha: foto, nombre, información de la mascota y los teléfonos elegidos para que puedan avisarte. Tu email no se publica.</p>}
    <TermsSheet open={termsOpen} onClose={() => setTermsOpen(false)} onAccept={() => {}} />
    {signedInEmail && <p className="mi-hint">Vas a activarla con <strong>{signedInEmail}</strong>. <button type="button" className="mi-link" onClick={() => switchAccount(code)}>No soy yo, usar otro email</button></p>}
  </form></>;
}
