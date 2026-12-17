import { notFound } from "next/navigation";
import Control from "../control";
import { design, type Unit } from "../inventory";

export default function Demo() {
  if (process.env.NODE_ENV !== "development") notFound();
  const rows: Unit[] = (["golden","poodle","orange-tabby-cat","dachshund","golden","poodle"] as const).map((character,i) => ({
    ...design({ character, color: ["rainbow","blue","pink","green","rainbow","violet"][i], name: i === 2 ? "Luna" : "" }, i+1, {frontVersion:5}),
    batch:"demo", lot: "Muestra", id:"abcde000-000"+(i+1)+"-4000-8000-000000000000", code:"DEMO-234"+(i+1), number:i+1,
    reseller:false, revision:0, quality:i<4?"pending":i===4?"good":"bad", sale:i===2?"reserved":"free", ref:i===2?"Pedido 128":""
  }));
  return <Control initial={rows} demo />;
}
