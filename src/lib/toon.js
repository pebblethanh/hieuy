/* The welcome-page cartoon: Hỏi (the green question mark) says something in Vietnamese and Ý
   (the yellow speech bubble from the logo) answers with how people say it in English. The two
   drawings are built here; src/scripts/home.js plays the conversation and global.css moves them. */
import { hoi } from "./views.js";

/** The short exchanges it cycles through, by English text. One that isn't in the dictionary is skipped. */
export const TOON_LINES = [
  "No rush.", "I'm speechless.", "I'm broke.", "Sounds like a plan.", "Long time no see!",
  "I'm starving.", "You're a lifesaver.", "Be there in five.", "My bad.", "I'm beat.",
];

/** Hỏi, with the parts that move given classes: eyes (blink), mouth (talk) and arm (wave). */
export function toonHoi() {
  let s = hoi("wave");
  const swap = (re, fn) => {
    const next = s.replace(re, fn);
    if (next === s) throw new Error("toonHoi: hoi() drawing changed; update src/lib/toon.js");
    s = next;
  };
  swap(/(<circle cx="57" cy="24"[^>]*\/><circle cx="78"[^>]*\/><circle cx="58"[^>]*\/><circle cx="79"[^>]*\/>)/,
    '<g class="tn-eyes">$1</g>');
  swap(/(<path d="M62 31q5\.5 5 11 0"[^>]*\/>)/,
    '<g class="tn-mouth"><g class="tn-smile">$1</g><ellipse class="tn-open" cx="67.5" cy="32.5" rx="4.6" ry="3.6" fill="#0E2C24" stroke="#fff" stroke-width="2"/></g>');
  swap(/(<path d="M74 92q14-6 20-22"[^>]*\/><path d="M96 62l4-6M100 70l7-2"[^>]*\/>)/, '<g class="tn-arm">$1</g>');
  return s;
}

/** Ý: a round yellow speech bubble with a face, little arms and the same green feet as Hỏi. */
export function toonY() {
  const G = "#17473A", Y = "#E7B832", D = "#C99A1C", K = "#17201C";
  return `<svg viewBox="0 0 130 140" aria-hidden="true">
<ellipse cx="66" cy="132" rx="32" ry="4" fill="${K}" opacity=".12"/>
<path d="M54 104v18M78 104v18" stroke="${G}" class="hs" stroke-width="6" stroke-linecap="round"/>
<ellipse cx="52" cy="127" rx="11" ry="5" fill="${G}" class="hf"/><ellipse cx="80" cy="127" rx="11" ry="5" fill="${G}" class="hf"/>
<path d="M24 74q-14 2-14 16" fill="none" stroke="${D}" stroke-width="7" stroke-linecap="round"/>
<g class="tn-arm"><path d="M108 70q14-4 16-20" fill="none" stroke="${D}" stroke-width="7" stroke-linecap="round"/></g>
<path d="M44 102 30 120l28-14z" fill="${Y}"/>
<rect x="16" y="22" width="100" height="84" rx="30" fill="${Y}"/>
<path d="M16 76q0 30 30 30h40q30 0 30-30v8q0 22-30 22H46q-30 0-30-22z" fill="${D}" opacity=".55"/>
<g class="tn-eyes"><circle cx="52" cy="56" r="8.5" fill="#fff"/><circle cx="82" cy="56" r="8.5" fill="#fff"/><circle cx="53.5" cy="57.5" r="3.8" fill="${K}"/><circle cx="83.5" cy="57.5" r="3.8" fill="${K}"/><circle cx="55" cy="55.6" r="1.3" fill="#fff"/><circle cx="85" cy="55.6" r="1.3" fill="#fff"/></g>
<circle cx="38" cy="72" r="5" fill="#E2774F" opacity=".45"/><circle cx="96" cy="72" r="5" fill="#E2774F" opacity=".45"/>
<g class="tn-mouth"><path class="tn-smile" d="M59 71q8 8 16 0" fill="none" stroke="${K}" stroke-width="3" stroke-linecap="round"/><ellipse class="tn-open" cx="67" cy="74" rx="6" ry="5" fill="${K}"/></g>
<path d="M30 40q6-10 18-13" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".55"/>
</svg>`;
}

/** A small "?" that floats over Hỏi while it thinks, and a heart that pops over Ý when it answers. */
export const TOON_Q = '<svg viewBox="0 0 24 30" aria-hidden="true"><text x="12" y="25" text-anchor="middle" font-family="Bricolage Grotesque,sans-serif" font-weight="800" font-size="28" fill="#E7B832">?</text></svg>';
export const TOON_HEART = '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21S1 14 1 7a5.5 5.5 0 0 1 11-1 5.5 5.5 0 0 1 11 1c0 7-11 14-11 14z" fill="#C23F2A"/></svg>';
