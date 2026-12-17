import Link from "next/link";
import { notFound } from "next/navigation";
import { body, display } from "@/app/_home/fonts";
import Personalizer from "../personalizer";
import "../personalizar.css";
import "./demo.css";

const examples = [
  "golden/black", "golden/rainbow", "golden/green", "golden/blue",
  "poodle/#086f88", "poodle/#8053b5", "poodle/#e76181",
  "poodle/#44bda7", "poodle/#f49c45", "poodle/#334677",
  "orange-tabby-cat/pink", "orange-tabby-cat/green", "dachshund/orange",
  "french-bulldog/black", "generic-cat-front/rainbow", "generic-dog-front/violet",
];

export default function StockDemo() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <main className={`pet-maker pm-trial ${body.variable} ${display.variable}`}>
    <header><strong>Demo · Stock ficticio</strong><Link href="/mascotas/personalizar">Salir de la demo →</Link></header>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@800&family=Poppins:wght@600;700;800&display=swap" />
    <Personalizer demoUrl="https://example.org/" sample={examples} />
  </main>;
}
