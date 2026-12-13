// Batch 5: subtopics for every topic phrase (src/lib/subs.js), and more everyday phrases.
//   node scripts/content-add.mjs supabase/content/batch-5.mjs supabase/migrations/20261219_subtopics_and_more.sql
import * as A from "./batch-5a.mjs";
import * as B from "./batch-5b.mjs";
import * as C from "./batch-5c.mjs";
import * as D from "./batch-5d.mjs";

export const topics = [];

// New phrases, each with its subtopic in `s`.
const merged = {};
for (const part of [A, B, C, D]) for (const [cat, list] of Object.entries(part)) (merged[cat] ||= []).push(...list);
export const add = merged;

// The phrases already in the dictionary, by number within their topic (doithuong-06 is 6).
const ASSIGN = {
  doithuong: { dap: [6, 9, 13, 16, 17, 18, 19, 20], choqua: [1, 2, 3, 4, 5, 8, 10], than: [7, 11, 12, 14, 15] },
  phanung: { ngac: [1, 2, 3, 10, 13, 16], mung: [4, 11, 12, 14, 15, 19], che: [5, 9, 17, 18], hieu: [6, 7, 8, 20] },
  mxh: { long: [3, 4, 5, 6, 16, 17, 18, 19, 20, 23], dang: [11, 12, 13, 14, 15, 21, 22], drama: [1, 2, 7, 8, 9, 10] },
  nhan: { tra: [1, 3, 8, 9, 11, 12, 16, 20], bao: [4, 6, 13, 15, 17, 19], hoi: [2, 5, 7, 10, 14, 18] },
  goidien: { dt: [7, 8, 9, 11, 12, 15, 16, 17, 18], lag: [1, 3, 4, 10, 19], video: [2, 5, 6, 13, 14, 20] },
  hoilai: { nhaclai: [1, 2, 8, 15, 17, 19, 20], nghia: [4, 6, 7, 11, 12, 13], xacnhan: [3, 5, 9, 10, 14, 16, 18] },
  chao: { gap: [1, 2, 11, 13, 14, 19], quen: [3, 4, 5, 6, 8, 10, 12, 15, 16], tambiet: [7, 9, 17, 18, 20] },
  camon: { camon: [1, 4, 6, 7, 10, 15, 16, 20], dap: [11, 12, 13], xinloi: [3, 5, 8, 14, 17, 18], dapxl: [2, 9, 19] },
  nhovan: { mo: [1, 2, 4, 5, 10, 11, 18, 19], viec: [7, 8, 9, 12, 13, 14, 16, 17], phep: [3, 6, 15, 20] },
  dongy: { dong: [1, 4, 8, 11, 12, 15, 16, 18], tu: [2, 5, 6, 7, 14, 17, 20], phan: [3, 9, 10, 13, 19] },
  henlich: { hen: [1, 2, 3, 9, 13, 14, 15, 16, 17, 18, 20], doi: [4, 5, 6, 10, 11, 12, 19], tre: [7, 8] },
  banbe: { choi: [1, 2, 3, 4, 10, 14, 18], henho: [5, 6, 7, 8, 9, 11, 12, 16, 19, 20], ban: [13, 15, 17] },
  camxuc: { vui: [2, 5, 8, 11, 14, 20], buon: [7, 9, 10, 15, 18], lo: [1, 3, 4, 6, 12, 19], buc: [13, 16, 17] },
  dongvien: { anui: [4, 5, 7, 10, 11, 15, 18, 19, 20], tiep: [1, 2, 12, 13, 14], lang: [3, 6, 8, 9, 16, 17] },
  khen: { nguoi: [4, 5, 11, 12, 13, 15], viec: [1, 2, 6, 7, 8, 9, 10, 14], nhan: [3, 16, 17, 18, 19, 20] },
  cafe: { goi: [1, 2, 4, 10, 12, 13, 14, 15, 19], ban: [3, 5, 7, 8, 9, 16, 17, 18], an: [6, 11, 20] },
  muasam: { hoi: [4, 5, 13, 14, 15, 16, 17, 20], gia: [1, 2, 3, 9, 12, 18, 19], online: [6, 7, 8, 10, 11] },
  khieunai: { quan: [2, 7, 9, 10, 12, 13], don: [3, 4, 11, 18, 19], xuly: [1, 5, 6, 8, 14, 15, 16, 17, 20] },
  tien: { het: [1, 2, 9, 13, 14, 15], chi: [5, 6, 7, 8, 10, 11, 12, 20, 21], tra: [3, 4, 16, 17, 18, 19] },
  dilai: { duong: [1, 2, 3, 4, 5, 11, 12, 15, 16, 20], bay: [7, 13, 14, 17], dulich: [6, 8, 9, 10, 18, 19] },
  suckhoe: { met: [1, 5, 8, 19], om: [2, 3, 6, 9, 10, 11, 12, 13, 17, 18], kham: [4, 7, 14, 15, 16, 20] },
  hocthi: { thi: [2, 4, 5, 11, 13, 15, 19, 20], lop: [7, 10, 12, 14, 16, 18], apluc: [1, 3, 6, 8, 9, 17] },
  giadinh: { tet: [1, 2, 3, 4, 5, 10, 12, 18], nha: [7, 11, 13, 14], bome: [6, 8, 9, 15, 16, 17, 19, 20] },
  congso: { ngay: [1, 3, 16, 18, 19, 20], viec: [2, 4, 5, 6, 7, 8, 9, 10, 13, 14, 15, 17], nghi: [11, 12] },
  hop: { mo: [1, 7, 11, 13, 14, 15, 17], gop: [2, 6, 9, 10, 12, 19], ket: [3, 4, 5, 8, 16, 18, 20] },
  phongvan: { xinviec: [11, 12, 13, 14, 15, 16, 17, 18], podcast: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 19, 20] },
};
export const fix = {};
for (const [cat, subs] of Object.entries(ASSIGN))
  for (const [sub, nums] of Object.entries(subs))
    for (const n of nums) {
      const id = `${cat}-${String(n).padStart(2, "0")}`;
      if (fix[id]) throw new Error(`${id} is in two subtopics`);
      fix[id] = { s: sub };
    }
