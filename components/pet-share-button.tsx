"use client";

// Compartir una chapita, según el momento:
//  · En Mis chapitas se puede compartir el retrato sin incluir el enlace a la ficha.
//  · Perdida: la imagen con "¡ESTOY PERDIDO/A!", y el link con el pedido de ayuda.
// Una sola imagen, la vertical: Instagram ya pregunta Historia, Reel o Feed al recibirla (antes
// había "Historia" y "Publicación" y se elegía dos veces), y en el feed la recorta al medio, donde
// está todo lo importante (ver Story en app/api/og/mascota).
// Las imágenes de búsqueda llevan la dirección de su página escrita (un QR no sirve en algo que se mira en el
// mismo celular) y salen de app/api/og/mascota. Se bajan antes de que toquen la opción: el
// celular solo deja abrir su menú de compartir justo después de un toque, así que tienen que estar
// listas. Con ese menú se elige Instagram, WhatsApp, etc.; en la compu se descargan.
//
// PetSharePanel son las opciones (las usa la pantalla "Ahora, difundilo" del editor, al activar el
// modo perdido); PetShareButton es el botón que las abre en una hoja desde abajo.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FiDownload, FiImage, FiLink, FiShare2 } from "react-icons/fi";

type Kind = "historia";
// version: la de petImageVersion (lib/pet.ts). Con ella las imágenes se bajan una sola vez mientras
// no cambie nada; sin ella, se arman de nuevo cada vez.
type Props = { path: string; petName: string; lost: boolean; lostZone?: string; female?: boolean; separateLink?: boolean; version?: string };

// Después de compartir la imagen: una línea y listo. La imagen ya trae la dirección escrita, así
// que sirve igual sin más pasos. Los del sticker "Enlace" (para que el link se pueda tocar en la
// historia; Instagram no deja ponerlo desde una página web) quedan plegados para quien los quiera:
// abiertos de entrada confundían a la mayoría.
function LinkHelp({ linkReady, lost = false }: { linkReady: boolean; lost?: boolean }) {
  return <div className="pet-share-help">
    <p>{linkReady ? "✓ El link de su página quedó copiado." : "La imagen ya tiene la dirección de su página."}</p>
    <details>
      <summary>¿Cómo hago que el link se pueda tocar?</summary>
      <ol className="pet-share-steps">
        <li>En tu historia de Instagram tocá <b>stickers</b> y elegí <b>“Enlace”</b>.</li>
        <li><b>Pegá el link</b> y ponelo sobre la dirección blanca.</li>
        {lost && <li>En Facebook o en un estado de WhatsApp, pegalo en el texto: ahí ya se puede tocar.</li>}
      </ol>
    </details>
  </div>;
}

export function PetSharePanel({ path, petName, lost, lostZone = "", female = false, separateLink = false, version }: Props) {
  const [files, setFiles] = useState<Partial<Record<Kind, { file: File; preview: string }>>>({});
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  // El link para el sticker "Enlace" de Instagram: se copia al tocar una imagen (en el mismo toque).
  const [linkReady, setLinkReady] = useState(false);
  // Los pasos para el sticker de Instagram aparecen recién al tocar "Historia" (antes estorban).
  const [storyTapped, setStoryTapped] = useState(false);
  // Si el navegador no deja copiar: el link a la vista para copiarlo a mano (sin ventanitas).
  const [manual, setManual] = useState("");
  const name = petName.trim() || "mi mascota";
  const slug = path.split("/").pop() || "";
  const pageUrl = () => new URL(path, window.location.origin).toString();
  const canShareFiles = (file: File) => typeof navigator !== "undefined" && Boolean(navigator.canShare?.({ files: [file] }));

  useEffect(() => {
    const urls: string[] = [];
    const controller = new AbortController();
    const stamp = version || String(Date.now());
    for (const kind of ["historia"] as Kind[]) {
      fetch(`/api/og/mascota/${slug}?formato=${separateLink ? "retrato" : kind}&v=${stamp}`, { signal: controller.signal })
        .then((response) => { if (!response.ok) throw new Error(String(response.status)); return response.blob(); })
        .then((blob) => {
          if (controller.signal.aborted) return;
          const file = new File([blob], `${name.replace(/[^\p{L}\p{N}]+/gu, "-")}-${lost ? "perdido" : "bionfc"}-${kind}.jpg`, { type: blob.type || "image/jpeg" });
          const preview = URL.createObjectURL(blob);
          urls.push(preview);
          setFiles((current) => ({ ...current, [kind]: { file, preview } }));
        })
        .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    }
    return () => { controller.abort(); urls.forEach((url) => URL.revokeObjectURL(url)); };
  }, [slug, name, lost, version, separateLink]);

  function shareImage(kind: Kind) {
    const ready = files[kind];
    if (!ready) return;
    if (!separateLink) {
      setStoryTapped(true);
      navigator.clipboard?.writeText(pageUrl()).then(() => setLinkReady(true), () => {});
    }
    if (canShareFiles(ready.file)) {
      // Si cerró el menú, nada; si el navegador no pudo abrirlo, se descarga.
      navigator.share({ files: [ready.file] }).catch((error: Error) => { if (error.name !== "AbortError") download(ready); });
      return;
    }
    // Compu (o un navegador que no comparte archivos): se descarga.
    download(ready);
  }

  function download(ready: { file: File; preview: string }) {
    const link = document.createElement("a");
    link.href = ready.preview;
    link.download = ready.file.name;
    link.click();
  }

  async function shareLink() {
    const url = pageUrl();
    const text = lost
      ? `¡${name} se perdió${lostZone.trim() ? ` en ${lostZone.trim()}` : ""}! Si ${female ? "la" : "lo"} ves, avisá a su familia desde acá 🙏`
      : `Esta es la chapita de ${name} 🐾`;
    if (navigator.share) {
      try { await navigator.share({ title: name, text, url }); return; } catch (error) { if ((error as Error).name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(separateLink ? url : `${text} ${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setManual(url);
    }
  }

  const option = (kind: Kind) => {
    const ready = files[kind];
    const download = ready && !canShareFiles(ready.file);
    return <button type="button" key={kind} className="pet-share-option" disabled={!ready} onClick={() => shareImage(kind)}>
      <span className="pet-share-thumb" data-kind={kind}>{/* eslint-disable-next-line @next/next/no-img-element -- imagen recién generada */}{ready ? <img src={ready.preview} alt="" /> : failed ? "!" : <i className="spin" aria-hidden="true" />}</span>
      <span><strong><FiImage aria-hidden="true" /> Compartir imagen</strong>
        <small>{failed && !ready ? "No pudimos prepararla. Cerrá y probá de nuevo." : !ready ? "Preparando la imagen…" : lost ? "Para historias, estados o grupos de Facebook." : separateLink ? "Para historias y estados, sin enlace ni datos de contacto." : "Para tu historia o tu estado de WhatsApp."}</small></span>
      {download && <FiDownload className="pet-share-go" aria-label="Descargar" />}
    </button>;
  };

  return <>
    {option("historia")}
    {storyTapped && <LinkHelp linkReady={linkReady} lost={lost} />}
    <button type="button" className="pet-share-option" onClick={shareLink}>
      <span className="pet-share-thumb is-icon"><FiLink aria-hidden="true" /></span>
      <span><strong>{copied ? "¡Enlace copiado!" : separateLink ? "Compartir ficha" : "Enviar link"}</strong><small>{lost ? "Por WhatsApp o donde quieras. Se abre con su foto y el aviso." : separateLink ? "El enlace permite ver los contactos públicos de la familia." : "Por WhatsApp o donde quieras. Se ve con su foto."}</small></span>
    </button>
    {manual && <label className="pet-share-manual"><span>Copiá este link:</span><input readOnly value={manual} onFocus={(event) => event.currentTarget.select()} autoFocus /></label>}
  </>;
}

// "Subir a mi historia" (final del recorrido): un toque abre directo el menú del celular con la
// historia lista, sin la hoja de opciones (ahí ya eligió la historia), y en el mismo toque copia el
// link para el sticker "Enlace". Instagram igual pregunta Reel / Publicación / Historia: desde una
// página web no se puede abrir directo su historia, así que después del toque se le dice qué elegir.
// En la compu la descarga (subir historias desde la compu casi no se usa).
export function PetStoryShareButton({ path, petName, version, className = "", label, icon }: { path: string; petName: string; version: string; className?: string; label: string; icon?: ReactNode }) {
  const [file, setFile] = useState<File | null>(null);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState<"" | "shared" | "downloaded">("");
  const [linkReady, setLinkReady] = useState(false);
  const slug = path.split("/").pop() || "";
  const name = petName.trim() || "mi mascota";

  // Se baja apenas aparece (casi siempre ya está guardada): el menú del celular solo se abre justo
  // después del toque, así que la imagen tiene que estar lista antes.
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/og/mascota/${slug}?formato=historia&v=${version}`)
      .then((response) => { if (!response.ok) throw new Error(String(response.status)); return response.blob(); })
      .then((blob) => { if (!cancelled) setFile(new File([blob], `${name.replace(/[^p{L}p{N}]+/gu, "-")}-bionfc-historia.jpg`, { type: blob.type || "image/jpeg" })); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [slug, version, name]);

  function share() {
    if (!file) return;
    navigator.clipboard?.writeText(new URL(path, window.location.origin).toString()).then(() => setLinkReady(true), () => {});
    const phone = window.matchMedia("(pointer: coarse)").matches;
    if (phone && navigator.canShare?.({ files: [file] })) {
      setDone("shared");
      navigator.share({ files: [file] }).catch((error: Error) => { if (error.name !== "AbortError") download(file); });
      return;
    }
    download(file);
  }

  function download(image: File) {
    const url = URL.createObjectURL(image);
    const link = document.createElement("a");
    link.href = url;
    link.download = image.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDone("downloaded");
  }

  return <>
    <button type="button" className={className} disabled={!file} onClick={share}>
      {icon}{file ? label : failed ? "No pudimos prepararla" : "Preparando tu historia…"}
    </button>
    {done === "shared" && <LinkHelp linkReady={linkReady} />}
    {done === "downloaded" && <p className="pet-share-tip">Listo, se descargó la imagen. Pasala al celu para subirla a tu historia{linkReady ? "; el link de su página quedó copiado" : ""}.</p>}
  </>;
}

export default function PetShareButton({ className = "", label, icon, ...props }: Props & { className?: string; label?: string; icon?: ReactNode }) {
  const sheet = useRef<HTMLDialogElement>(null);
  // El panel se arma al abrir (y se desarma al cerrar): así las imágenes son siempre las últimas.
  const [open, setOpen] = useState(false);
  const name = props.petName.trim() || "mi mascota";
  return <>
    <button type="button" aria-haspopup="dialog" className={className} onClick={() => { setOpen(true); sheet.current?.showModal(); }}>
      {icon || <FiShare2 aria-hidden="true" />}{label || (props.lost ? "Compartir que se perdió" : "Compartir")}
    </button>
    <dialog ref={sheet} className="pet-share-sheet" aria-label="Compartir" onClose={() => setOpen(false)} onClick={(event) => { if (event.target === sheet.current) sheet.current.close(); }}>
      <div className="pet-share-head"><strong>{props.lost ? `Ayudá a encontrar a ${name}` : `Compartí la chapita de ${name}`}</strong><button type="button" onClick={() => sheet.current?.close()} aria-label="Cerrar">✕</button></div>
      <p className="pet-share-tip">{props.lost ? "Subila a tus historias y a los grupos de mascotas perdidas de tu zona. La imagen tiene la dirección de su página para que te avisen." : props.separateLink ? "Elegí qué querés compartir." : "Una imagen linda para tus redes, con la dirección de su chapita."}</p>
      {open && <PetSharePanel {...props} />}
    </dialog>
  </>;
}
