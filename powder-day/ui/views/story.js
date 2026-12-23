// 7.11 The story. The founder's own sentences, whole and in order, each bolted to a numbered lift tower.
import { h, draw } from "../parts/dom.js";
import { closeButton, firstHeading } from "../parts/sheet.js";
import { linkList } from "./board.js";

// The top of the tower: a crossarm, the wheels, and the rope going off down the hill with an empty chair on it.
const rope = () => draw(`<svg class="tower-rope" viewBox="0 0 1760 200" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M-1600-52Q-300 2 346 27Q900 62 1760 58T3400 66" stroke="var(--obsidian-peak)" stroke-width="3"/>
  <path d="M290 33h112v11H290z" fill="#C9DCEA" stroke="var(--obsidian-peak)" stroke-width="2"/>
  <g fill="var(--hokkaido-night)" stroke="var(--powder-white)" stroke-width="2.500"><circle cx="302" cy="33" r="9"/><circle cx="324" cy="33" r="9"/><circle cx="368" cy="33" r="9"/><circle cx="390" cy="33" r="9"/></g>
  <path d="M287 31q14-9 28-5t30-1 34 1 26 5z" fill="#fff" stroke="#C9DCEA"/>
  <g stroke="var(--obsidian-peak)" stroke-width="3.500" stroke-linejoin="round"><path d="M1249 48v42M1207 152V97q0-7 7-7h70q7 0 7 7v55"/><path d="M1207 118h84M1207 129h84" stroke-width="5" stroke="var(--glacier-bluebird)"/><path d="M1215 152v26h68v-26" stroke-width="2.500"/></g>
  <path d="M1201 146h96v9h-96z" fill="var(--obsidian-peak)"/><path d="M1201 147q10-13 30-11t40-2 26 13z" fill="#fff" stroke="#C9DCEA"/>
  <path d="M1241 47h16v11h-16z" fill="var(--obsidian-peak)"/></svg>`);

export function storyPanel(ctx) {
  const { content } = ctx, view = { label: "The story" };
  view.el = h("div.hillside", null, h("div.story", null,
    h("header.story-top", null, firstHeading("h2", "story-lead", content.STORY_LEAD), closeButton(() => view.close())),
    h("div.towers", null,
      h("span.tube", { "aria-hidden": "true" }), rope(),
      h("ol", { role: "list" }, content.STORY.map((text, i) => h("li.tower", { class: i === 0 ? "tower--first" : text.length < 70 ? "tower--short" : "" },
        h("span.tower-no", null, h("span.lop-sr", null, "Tower "), h("span.lop-num", null, i + 1)),
        h("p", null, text))))),
    h("footer.story-foot", null, h("p.story-bio", null, content.BIO), linkList(content))));
  return view;
}
