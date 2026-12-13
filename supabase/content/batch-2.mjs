// Batch 2: five new topics and more phrases for Sức khỏe and Tiền bạc.
//   node scripts/content-add.mjs supabase/content/batch-2.mjs supabase/migrations/20261216_more_phrases.sql
import * as A from "./batch-2a.mjs";
import * as B from "./batch-2b.mjs";

// [id, name, the topic it comes after]
export const topics = [
  ["goidien", "Gọi điện, video call", "nhan"],
  ["nhovan", "Nhờ vả, xin phép", "camon"],
  ["henlich", "Hẹn, đổi lịch", "dongy"],
  ["dongvien", "Động viên, an ủi", "camxuc"],
  ["khieunai", "Phàn nàn, khiếu nại", "muasam"],
];

export const add = { ...A, ...B };
