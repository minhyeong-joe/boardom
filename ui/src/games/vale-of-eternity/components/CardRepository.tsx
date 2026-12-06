import { useState } from "react";
import { CardRepo } from "../data/CardRepo";
import { CardImage, DescSprite } from "./CardStack";
import type { Family } from "../types/game";
import { useI18n } from "../i18n";

const FILTERS = ["all", "fire", "water", "earth", "wind", "dragon"] as const;

export function CardRepository() {
 const { lang, cardName, familyName } = useI18n();
 const [family, setFamily] = useState<Family | "all">("all");
 const cards = Object.values(CardRepo).filter((card) => family === "all" || card.family === family);

 return <>
  <div className="mb-5 flex flex-wrap gap-2" role="group" aria-label={lang === "ko" ? "속성 필터" : "Filter by family"}>
   {FILTERS.map((value) => {
    const label = value === "all" ? (lang === "ko" ? "모든 속성" : "All families") : familyName(value);
    return <button key={value} type="button" onClick={() => setFamily(value)}
     aria-pressed={family === value}
     className={"inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 font-semibold capitalize transition-colors " + (family === value ? "border-action-green bg-selected text-ink" : "border-line bg-paper text-muted hover:bg-surface")}>
     {value !== "all" && <span aria-hidden="true"><DescSprite name={"description-" + value} /></span>}
     {label}
    </button>;
   })}
  </div>
  <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,140px),1fr))] gap-x-4 gap-y-6">
   {cards.map((card) => <div key={card.id} className="flex flex-col items-center gap-2">
    <CardImage card={card} width={140} height={210} lazy />
    <span className="text-sm font-medium text-center">{cardName(card)}</span>
   </div>)}
  </div>
 </>;
}
