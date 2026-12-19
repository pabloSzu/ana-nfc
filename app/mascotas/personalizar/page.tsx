import { getSiteOrigin } from "@/lib/site-url";
import { FaInstagram, FaWhatsapp } from "react-icons/fa6";
import { CONTACT_WHATSAPP } from "@/lib/terms";
import Logo from "@/app/_home/logo";
import { body, display } from "@/app/_home/fonts";
import Personalizer from "./personalizer";
import "./personalizar.css";
import "./demo/demo.css";

// Interruptor del stock en la web. En false todas se venden "a pedido" (lista en 2 días hábiles)
// y no se consulta el stock. El control de stock del Admin sigue funcionando igual.
const SHOW_STOCK = true;

// [pregunta, respuesta, ¿lleva el video de cómo funciona?]
const faq: [string, string, boolean?][] = [
  ["¿Cómo funciona?", "Cada chapita tiene su ficha online con su foto y tus datos. Quien encuentra a tu mascota acerca el celular a la chapita o escanea el QR, ve la ficha y te avisa por WhatsApp al toque. Además tiene modo perdido, para encontrarlo cuanto antes si pasa algo.", true],
  ["¿De qué están hechas?", "Son de resina, con impresión en vinilo vectorizada de alta definición y el chip NFC integrado adentro."],
  ["¿Aguantan el agua?", "Sí. Están encapsuladas en resina, así que el agua no les hace nada."],
  ["¿Puedo agregar mi número o un diseño especial?", "Sí, sin problema. Podemos sumar tu número o hacer un diseño personalizado: consultanos por WhatsApp y lo vemos."],
  ["¿Puedo cambiar los datos después?", "Sí, cuando quieras y sin costo, desde Mis chapitas. Si te mudás o cambiás de celular, no hace falta otra chapita."],
  ["¿Necesita batería, app o abono?", "No. La chapita no lleva batería y funciona con cualquier celular, sin instalar nada. Se paga una sola vez, sin abono."],
  ["¿Cuánto tarda?", "Te la hacemos en 2 días hábiles. Si la querés personalizada, antes te mostramos por WhatsApp cómo queda con su carita. Después sale por Andreani o la retirás en Córdoba."],
];

export const metadata = {
  title: "Personalizá tu chapita | BioNFC Mascotas",
  description: "Elegí la carita, el nombre y el color de tu chapita BioNFC. Mirá cómo queda antes de pedirla.",
};

export default function PersonalizarPage() {
  return <main className={`pet-maker pm-trial pm-live ${body.variable} ${display.variable}`}>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@800&family=Poppins:wght@600;700;800&display=swap" />
    {/* El encabezado lo arma el personalizador: "Volver a Mascotas" mientras diseñás, "Atrás" al revisar. */}
    <Personalizer demoUrl={getSiteOrigin() + "/mascotas"} sample={[]} live showStock={SHOW_STOCK} logo={<Logo />} />
    <section className="pm-faq" aria-labelledby="pm-faq-title">
      <h2 id="pm-faq-title">Preguntas frecuentes</h2>
      {faq.map(([q, a, video]) => <details key={q}><summary>{q}</summary><p>{a}</p>
        {/* preload="none": el video (2 MB) solo se baja si alguien lo pone a andar. */}
        {video && <video className="pm-faq-video" src="/marketing/pets/como-funciona.mp4" poster="/marketing/pets/como-funciona.webp" controls playsInline preload="none" aria-label="Video: cómo funciona la chapita" />}
      </details>)}
    </section>
    <footer className="pm-foot">
      <p>Hecha a mano en Córdoba · Envíos por Andreani a todo el país · Pago por transferencia</p>
      <nav aria-label="Contacto">
        <a href={CONTACT_WHATSAPP} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><FaWhatsapp /></a>
        <a href="https://instagram.com/bionfc.mascotas" target="_blank" rel="noopener noreferrer" aria-label="Instagram @bionfc.mascotas"><FaInstagram /></a>
      </nav>
    </footer>
  </main>;
}
