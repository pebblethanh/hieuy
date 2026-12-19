/* The welcome-page cartoon: Hỏi (the green question mark) says something in Vietnamese and Ý
   (the yellow speech bubble from the logo) answers with how people say it in English. They are
   pixel sprites (src/lib/pixel.js); home.js plays the conversation and global.css moves them.
   TOON_BOIL is the hand-drawn wobble the scene strip wears while it sketches itself in. */

/** The short exchanges it cycles through, by English text. One that isn't in the dictionary is skipped. */
export const TOON_LINES = [
  "No rush.", "I'm speechless.", "I'm broke.", "Sounds like a plan.", "Long time no see!",
  "I'm starving.", "You're a lifesaver.", "Be there in five.", "My bad.", "I'm beat.",
];

/** The hand-drawn wobble: noise that changes a few times a second, nudging every line a little. */
export const TOON_BOIL = `<svg class="boil-defs" width="0" height="0" aria-hidden="true" focusable="false"><filter id="hy-boil" x="-4%" y="-4%" width="108%" height="108%">
<feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="1" result="n"><animate attributeName="seed" values="1;5;9;13" dur="0.6s" calcMode="discrete" repeatCount="indefinite"/></feTurbulence>
<feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`;
