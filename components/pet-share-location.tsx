"use client";

// "Mandar dónde está Toby": quien encuentra a la mascota toca, el celular pide permiso y, con la
// ubicación lista, el botón pasa a "Enviar por WhatsApp" con el mensaje y un link de Google Maps.
// Son dos toques a propósito: WhatsApp se abre con el segundo, un link tocado por la persona, así
// el celular va directo a la app. Si se abría solo al llegar la ubicación (segundos después del
// toque), el celular ya no lo tomaba como un toque y pasaba por una pestaña de Chrome o lo bloqueaba.
// Si no da permiso o tarda, igual puede mandar el mensaje y se le explica cómo mandar la ubicación
// desde WhatsApp. Se muestra siempre (no solo en modo perdido): casi siempre la encuentran antes de
// que la familia se dé cuenta y prenda el cartel.
import { useState } from "react";
import { FiCheck, FiMapPin } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa6";
import { petWhatsappHref } from "@/lib/pet";

type State = { name: "idle" } | { name: "locating" } | { name: "ready"; href: string; located: boolean };

export default function PetShareLocation({ phone, petName, preview = false }: { phone: string; petName: string; preview?: boolean }) {
  const [state, setState] = useState<State>({ name: "idle" });
  const name = petName.trim() || "tu mascota";

  function whatsapp(location: string) {
    const base = petWhatsappHref(phone, name);
    const text = location ? `¡Hola! Encontré a ${name} 🐾 Estoy acá: ${location}` : `¡Hola! Encontré a ${name} 🐾`;
    return base.replace(/text=[^&]*/, `text=${encodeURIComponent(text)}`);
  }

  function locate() {
    if (preview) return;
    if (!navigator.geolocation) { setState({ name: "ready", href: whatsapp(""), located: false }); return; }
    setState({ name: "locating" });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setState({ name: "ready", href: whatsapp(`https://maps.google.com/?q=${coords.latitude.toFixed(6)},${coords.longitude.toFixed(6)}`), located: true }),
      () => setState({ name: "ready", href: whatsapp(""), located: false }),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  if (!petWhatsappHref(phone, name)) return null;

  // Con el estilo del botón de llamar (pet-call): toma la forma y los colores de cada diseño.
  if (state.name === "ready") return <>
    <a className="pet-call pet-location is-ready" href={state.href}>
      <FaWhatsapp aria-hidden="true" /><span>{state.located ? "Enviar mi ubicación por WhatsApp" : "Escribir por WhatsApp"}</span>
    </a>
    {state.located
      ? <small className="pet-location-note is-ok"><FiCheck aria-hidden="true" /> Ubicación lista: va en el mensaje</small>
      : <small className="pet-location-note">No pudimos ver tu ubicación. En WhatsApp tocá 📎 → Ubicación para mandar dónde estás.</small>}
  </>;

  return <>
    <button type="button" className="pet-call pet-location" onClick={locate} disabled={state.name === "locating"}>
      <FiMapPin aria-hidden="true" /><span>{state.name === "locating" ? "Buscando tu ubicación…" : `Mandar dónde está ${name}`}</span>
    </button>
    {state.name === "locating" && <button type="button" className="pet-location-skip" onClick={() => setState({ name: "ready", href: whatsapp(""), located: false })}>Mandar sin ubicación</button>}
  </>;
}
