import { getSiteOrigin } from "@/lib/site-url";
import Link from "next/link";
import { FiChevronLeft } from "react-icons/fi";
import Logo from "@/app/_home/logo";
import { body, display } from "@/app/_home/fonts";
import Personalizer from "./personalizer";
import "./personalizar.css";
import "./demo/demo.css";

// Interruptor del stock en la web. En false todas se venden "a pedido" (lista en 2 días hábiles)
// y no se consulta el stock. El control de stock del Admin sigue funcionando igual.
const SHOW_STOCK = false;

export const metadata = {
  title: "Personalizá tu chapita | BioNFC Mascotas",
  description: "Elegí la carita, el nombre y el color de tu chapita BioNFC. Mirá cómo queda antes de pedirla.",
};

export default function PersonalizarPage() {
  return <main className={`pet-maker pm-trial pm-live ${body.variable} ${display.variable}`}>
    <header><Link href="/mascotas" aria-label="BioNFC Mascotas"><Logo /></Link>
      <Link href="/mascotas"><FiChevronLeft /> Volver a Mascotas</Link>
    </header>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@800&family=Poppins:wght@600;700;800&display=swap" />
    <Personalizer demoUrl={getSiteOrigin() + "/mascotas"} sample={[]} live showStock={SHOW_STOCK} />
  </main>;
}
