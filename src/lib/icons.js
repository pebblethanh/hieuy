/* A small line drawing for each topic and collection: 24×24, round 1.75px strokes in the text colour.
   Decorative only (aria-hidden): the topic's name is always next to it. */
const D = {
  // two speech bubbles
  doithuong: '<path d="M4 4.5h10a2 2 0 0 1 2 2V12a2 2 0 0 1-2 2H9l-3 3v-3H4a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z"/><path d="M18.5 8.5H20a2 2 0 0 1 2 2V16a2 2 0 0 1-2 2h-1v3l-3-3h-4a2 2 0 0 1-2-2v-.5"/>',
  // an exclamation mark that pops
  phanung: '<path d="M12 4v10"/><circle cx="12" cy="18.8" r="1.2" fill="currentColor" stroke="none"/><path d="M5 5.5 7 7.5M19 5.5l-2 2M3.5 12.5h2M18.5 12.5h2"/>',
  // a hashtag
  mxh: '<path d="M9.5 4 7.5 20M16.5 4l-2 16M4.5 9h15.5M4 15h15.5"/>',
  // a phone with "typing" dots
  nhan: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/><path d="M9 10h.01M12 10h.01M15 10h.01"/>',
  // a video camera
  goidien: '<rect x="2.5" y="6" width="13" height="12" rx="2.5"/><path d="m15.5 10.5 6-3.5v10l-6-3.5"/>',
  // a question in a bubble
  hoilai: '<path d="M20.5 12a8.5 8.5 0 0 1-12.4 7.6L3.5 21l1.4-4.6A8.5 8.5 0 1 1 20.5 12z"/><path d="M9.8 9.6a2.3 2.3 0 1 1 3.1 2.1c-.6.3-.9.8-.9 1.5"/><path d="M12 16.2h.01"/>',
  // a waving hand
  chao: '<path d="M8 13.5V6.5a1.5 1.5 0 0 1 3 0V11"/><path d="M11 10.5V4.5a1.5 1.5 0 0 1 3 0V11"/><path d="M14 10.5V6.5a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-7 7 6.5 6.5 0 0 1-5.2-2.6l-2-2.7a1.5 1.5 0 0 1 2.4-1.8L8 15.5"/><path d="M19.5 3c1 .7 1.6 1.7 1.8 2.8"/>',
  // a gift, to say thank you
  camon: '<rect x="3.5" y="8" width="17" height="4.5" rx="1"/><path d="M5 12.5v8h14v-8"/><path d="M12 8v12.5"/><path d="M12 8C10.8 4.5 7 3.6 6.3 5.6 5.7 7.4 9 8 12 8zM12 8c1.2-3.5 5-4.4 5.7-2.4.6 1.8-2.7 2.4-5.7 2.4z"/>',
  // a key: asking permission
  nhovan: '<circle cx="8" cy="15.5" r="4.5"/><path d="m11.2 12.3 8.8-8.8M16 7.5l2.5 2.5M18.5 5l2 2"/>',
  // a tick and a cross
  dongy: '<path d="m2.5 12.5 3.5 3.5 6.5-7"/><path d="m15 9 6 6M21 9l-6 6"/>',
  // a calendar
  henlich: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/>',
  // two people
  banbe: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20.5a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.2a4.8 4.8 0 0 1 5.5 4.8"/>',
  // a smiling face
  camxuc: '<circle cx="12" cy="12" r="9"/><path d="M8.3 14.3a4.3 4.3 0 0 0 7.4 0"/><path d="M9 9.8h.01M15 9.8h.01"/>',
  // a rainbow: it gets better
  dongvien: '<path d="M2.5 18.5a9.5 9.5 0 0 1 19 0"/><path d="M6 18.5a6 6 0 0 1 12 0"/><path d="M9.5 18.5a2.5 2.5 0 0 1 5 0"/>',
  // a star
  khen: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  // a steaming cup
  cafe: '<path d="M4 9.5h12.5V14a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16.5 11h1.3a2.6 2.6 0 0 1 0 5.2h-1.6"/><path d="M8 3.5c-.7.9-.7 1.8 0 2.7M12.3 3.5c-.7.9-.7 1.8 0 2.7"/><path d="M3 21.5h15"/>',
  // a shopping bag
  muasam: '<path d="M5 8h14l-1.2 12.5H6.2z"/><path d="M9 10.5V6.5a3 3 0 0 1 6 0v4"/>',
  // a megaphone
  khieunai: '<path d="M3 10h3l9.5-5v14L6 14H3z"/><path d="M18.5 9a4 4 0 0 1 0 6"/><path d="m6.5 14 1.5 6h2.5l-1-5.5"/>',
  // a wallet
  tien: '<path d="M18 7V5.5A1.5 1.5 0 0 0 16.5 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2H5"/><path d="M21 12h-4a1.5 1.5 0 0 0 0 3h4"/>',
  // a map pin
  dilai: '<path d="M12 21.5s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10.5" r="2.3"/>',
  // a thermometer
  suckhoe: '<path d="M14 14.6V5a2 2 0 0 0-4 0v9.6a4.2 4.2 0 1 0 4 0z"/><path d="M12 9.5v7"/>',
  // an open book
  hocthi: '<path d="M2.5 5.5c3.2-1 6.3-.8 9.5 1.2 3.2-2 6.3-2.2 9.5-1.2v13.2c-3.2-1-6.3-.8-9.5 1.2-3.2-2-6.3-2.2-9.5-1.2z"/><path d="M12 6.7v13.2"/>',
  // a house
  giadinh: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>',
  // a briefcase
  congso: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/><path d="M3 12.5h18"/>',
  // a board with a chart
  hop: '<rect x="3" y="3.5" width="18" height="12.5" rx="2"/><path d="M12 16v3M8.5 21.5 12 19l3.5 2.5"/><path d="m7 12 3-3 2.5 2 4.5-4"/>',
  // a microphone
  phongvan: '<rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5v4M8.5 21.5h7"/>',

  /* ---------- phrasal verbs, and collections (src/lib/collections.js) ---------- */
  // a word with an arrow off it (a verb + particle)
  dongtu: '<rect x="2.5" y="8" width="9" height="8" rx="2"/><path d="M14 12h7.5M18.5 9l3 3-3 3"/>',
  // quotation marks (idioms)
  thanhngu: '<path d="M4 17.5c0-4.6 1.6-8.1 5-10.4"/><circle cx="6.5" cy="15" r="2.5"/><path d="M13 17.5c0-4.6 1.6-8.1 5-10.4"/><circle cx="15.5" cy="15" r="2.5"/>',
  // two linked chain rings (words that go together)
  kethop: '<rect x="2.5" y="8.5" width="11" height="7" rx="3.5"/><rect x="10.5" y="8.5" width="11" height="7" rx="3.5"/>',
  // sunglasses (slang)
  tienglong: '<path d="M2.5 9h19"/><path d="M4 9l.9 4.7A3 3 0 0 0 7.8 16a3 3 0 0 0 2.9-2.4l.5-2.6h1.6l.5 2.6a3 3 0 0 0 2.9 2.4 3 3 0 0 0 2.9-2.3L20 9"/>',
  // bars from low to high (weak to strong words)
  dongnghia: '<path d="M5 19.5v-4M10 19.5v-8M15 19.5v-11.5M20 19.5V4.5"/>',
  // a speech bubble with dots (expressions)
  bieudat: '<path d="M4 4.5h16A1.5 1.5 0 0 1 21.5 6v9.5A1.5 1.5 0 0 1 20 17h-9l-4 3.5V17H4a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 4 4.5z"/><path d="M8 10.8h.01M12 10.8h.01M16 10.8h.01"/>',
  // a path linking two points (discourse markers)
  tunoi: '<circle cx="4.8" cy="6" r="2"/><circle cx="19.2" cy="18" r="2"/><path d="M6.8 6H14a3 3 0 0 1 0 6h-4a3 3 0 0 0 0 6h7.2"/>',
  // a comic "bang" burst (onomatopoeia)
  tuongthanh: '<path d="M12 2.8l1.9 4.5 4.7-1-2.6 4.1 3.7 3.1-4.8.6.3 4.9L12 16.3 8.8 19l.3-4.9-4.8-.6L8 10.4 5.4 6.3l4.7 1z"/>',
  // a small family tree (word families)
  hotu: '<circle cx="12" cy="4.8" r="2.2"/><circle cx="5" cy="19" r="2.2"/><circle cx="12" cy="19" r="2.2"/><circle cx="19" cy="19" r="2.2"/><path d="M12 7v9.8M12 11.5H5.8a.8.8 0 0 0-.8.8v4.5M12 11.5h6.2a.8.8 0 0 1 .8.8v4.5"/>',
  // a "not equal" sign (commonly confused words)
  denham: '<path d="M4 9.5h16M4 14.5h16M15.5 4.5l-7 15"/>',
  // brackets around a blank (patterns)
  cautruc: '<path d="M7.5 4H4.5v16h3M16.5 4h3v16h-3"/><path d="M9 12h1.5M13.5 12H15"/>',
};

/** The topic's drawing as an inline <svg>, or "" if it has none. */
export function topicIcon(id, size = 24) {
  const d = D[id];
  return d
    ? `<svg class="tic" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`
    : "";
}
export const ICON_IDS = Object.keys(D);
