// Every symbol in the interface, drawn for this game. Hard angles and clean cuts, to sit beside the mark
// without copying it. Nothing here redraws the Love of Powder peaks or tracks.
import { draw } from "./dom.js";

const box = (body, vb = "0 0 48 48") => `<svg viewBox="${vb}" fill="none" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

const S = {
  // Trail symbols. Three different outlines, so nobody has to rely on colour.
  groomed: box(`<circle cx="24" cy="24" r="21" fill="var(--green-cruiser)"/>`),
  park: box(`<rect x="2" y="9" width="44" height="30" rx="15" fill="var(--glacier-bluebird)"/>
    <path d="M9 33.5h15.5c4.2-1.4 6.2-5 7-11.5v11.5" fill="var(--obsidian-peak)"/>
    <path d="M9 33.5h22.5V22c-1.600 6.600-7.500 10.400-22.500 11.500Z" fill="var(--obsidian-peak)"/>
    <path d="M32.500 17.500c1.800-2.700 4-3.600 6.800-2.500" stroke="var(--obsidian-peak)" stroke-width="2.600" stroke-linecap="square" stroke-dasharray="3.200 4.200"/>`),
  gate: box(`<path d="M3 3h42v42H3z" fill="var(--obsidian-peak)"/>
    <path d="M14.500 10v29M33.500 10v29" stroke="#fff" stroke-width="4"/>
    <path d="M3 20c4 2.400 8 2.400 11.500-1M45 20c-4 2.400-8 2.400-11.500-1M3 29c4 2.400 8 2.400 11.500-1M45 29c-4 2.400-8 2.400-11.500-1" stroke="#fff" stroke-width="2.200"/>`),
  chair: box(`<path d="M4 9.500 44 4.500" stroke="currentColor" stroke-width="2.600"/><path d="M22 4.200h6v6h-6z" fill="currentColor"/>
    <path d="M25 9v11.500l-11 6V39" stroke="currentColor" stroke-width="3.200"/><path d="M36 24v15" stroke="currentColor" stroke-width="3.200"/>
    <path d="M25 20.500 36 25" stroke="currentColor" stroke-width="3.200"/>
    <path d="M12 33.500h26v5H12z" fill="currentColor"/><path d="M10 45h28" stroke="currentColor" stroke-width="2.600"/>`),

  // Controls.
  play: box(`<path d="M15 9v30l25-15z" fill="currentColor"/>`),
  pause: box(`<path d="M13 10h8v28h-8zM27 10h8v28h-8z" fill="currentColor"/>`),
  close: box(`<path d="m11 11 26 26M37 11 11 37" stroke="currentColor" stroke-width="5"/>`),
  left: box(`<path d="M31 6 13 24l18 18" stroke="currentColor" stroke-width="7"/>`),
  right: box(`<path d="m17 6 18 18-18 18" stroke="currentColor" stroke-width="7"/>`),
  up: box(`<path d="m8 30 16-16 16 16" stroke="currentColor" stroke-width="6"/>`),
  down: box(`<path d="m8 18 16 16 16-16" stroke="currentColor" stroke-width="6"/>`),
  skip: box(`<path d="m7 10 14 14L7 38M24 10l14 14-14 14" stroke="currentColor" stroke-width="5.500"/>`),
  out: box(`<path d="M27 9h12v12M39 9 21 27" stroke="currentColor" stroke-width="4.500"/><path d="M20 12H9v27h27V28" stroke="currentColor" stroke-width="4.500"/>`),
  // The snowplough. Everybody's first way of slowing down.
  plough: box(`<path d="M21.500 6 8 41M26.500 6 40 41" stroke="currentColor" stroke-width="6.500"/>`),
  tuck: box(`<path d="m8 25 16-15 16 15M8 41l16-15 16 15" stroke="currentColor" stroke-width="6"/>`),
  pop: box(`<path d="M5 42h38" stroke="currentColor" stroke-width="6"/><path d="M24 33V8M12.500 19.500 24 8l11.500 11.500" stroke="currentColor" stroke-width="6"/>`),
  dial: box(`<path d="M9 13h30M9 24h30M9 35h30" stroke="currentColor" stroke-width="3.200"/><path d="M28 8h6v10h-6zM13 19h6v10h-6zM24 30h6v10h-6z" fill="currentColor"/>`),
  tick: box(`<path d="m9 25 10 11 20-25" stroke="currentColor" stroke-width="7"/>`),

  // The five stamps. Small, so each is one plain shape.
  kit: box(`<path d="M24 5v23M17 6h14" stroke="currentColor" stroke-width="5"/><path d="M14 25h20v10l-10 9-10-9z" fill="currentColor"/>`),
  forecast: box(`<path d="M24 5v38M7.500 14.500l33 19M40.500 14.500l-33 19" stroke="currentColor" stroke-width="4.500"/><path d="m18 9 6 5 6-5M18 39l6-5 6 5" stroke="currentColor" stroke-width="3.400"/>`),
  partner: box(`<circle cx="15" cy="13" r="6.500" fill="currentColor"/><circle cx="33" cy="13" r="6.500" fill="currentColor"/><path d="M6 42V29l5-6h8l5 6 5-6h8l5 6v13h-9V31h-3v11H18V31h-3v11z" fill="currentColor"/>`),
  beacon: box(`<circle cx="24" cy="31" r="6" fill="currentColor"/><path d="M13 24a14.500 14.500 0 0 1 22 0M6 17a24 24 0 0 1 36 0" stroke="currentColor" stroke-width="4.600"/>`),
  rules: box(`<path d="M10 7v36M38 7v36" stroke="currentColor" stroke-width="5.500"/><path d="M10 16c9 9 19 9 28 0M10 28c9 9 19 9 28 0" stroke="currentColor" stroke-width="4"/>`)
};

export const symbol = (name, cls = "") => draw(S[name] || S.groomed, "sym sym--" + name + " " + cls);
export const symbolMarkup = (name) => S[name].replace(/^<svg[^>]*>|<\/svg>$/g, "");

// The three runs. One table, so names, symbols and signs can never disagree.
export const runs = (content) => ({
  groomed: { id: "groomed", name: "Groomed", ja: content.SIGNS_JA.groomed, sym: "groomed" },
  park: { id: "park", name: "Park", ja: content.SIGNS_JA.park, sym: "park" },
  gate: { id: "gate", name: "The gate", ja: content.SIGNS_JA.gate, sym: "gate" }
});

// The five stamps in the order the card shows them. Same ids as shared/save.js.
export const STAMPS = [["kit", "Kit"], ["forecast", "Forecast"], ["partner", "Partner"], ["beacon", "Beacon"], ["rules", "Rules"]];
