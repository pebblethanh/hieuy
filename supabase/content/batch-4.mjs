// Batch 4: fills every topic to 20 phrases, and corrects lines an editor's read-through flagged.
//   node scripts/content-add.mjs supabase/content/batch-4.mjs supabase/migrations/20261218_fill_topics_and_fixes.sql
import * as A from "./batch-4a.mjs";
import * as B from "./batch-4b.mjs";
import * as C from "./batch-4c.mjs";
import * as D from "./batch-4d.mjs";

export const topics = [];
export const add = { ...A, ...B, ...C, ...D };

// Corrections to entries already in the dictionary. Only the fields named here change.
export const fix = {
  // Textbook words nobody says in conversation, replaced with what people do say.
  "khen-01": {
    slug: "youve-outdone-yourself", t: "c", r: 1, adv: false,
    en: "You've outdone yourself.", ipa: "/juːv ˌaʊtˈdʌn jɚˈself/", vi: "Lần này bạn làm đỉnh hơn hẳn mọi khi.",
    alts: ["đỉnh hơn mọi lần", "vượt xa mọi khi", "quá đỉnh", "công phu ghê", "xuất sắc"],
    use: "Khen ai làm tốt hơn hẳn thường ngày: bữa tối họ nấu, món quà, buổi tiệc họ chuẩn bị.",
    ex: [["Wow, you've outdone yourself. This dinner is amazing.", "Trời, lần này bạn làm đỉnh thật. Bữa tối ngon tuyệt."],
      ["You really outdid yourself with the decorations.", "Lần này bạn trang trí đẹp hơn hẳn mọi khi."]],
    sim: ["This is your best one yet.", "You went all out!"],
  },
  "khen-04": {
    slug: "you-have-great-taste", t: "c", r: 1, adv: false,
    en: "You have great taste.", ipa: "/juː hæv ˈɡreɪt ˈteɪst/", vi: "Bạn có gu ghê.",
    alts: ["có gu", "gu xịn", "gu tốt", "sành điệu", "mắt thẩm mỹ"],
    use: "Khen cách ai đó chọn đồ, nhạc, quán ăn hay trang trí nhà. Khen cụ thể hơn: You have great taste in music.",
    ex: [["I love your apartment. You have great taste.", "Căn hộ của bạn đẹp quá. Bạn có gu ghê."],
      ["You have great taste in music.", "Gu nhạc của bạn hay thật."]],
    sim: ["I love your style.", "Where did you get that?"],
  },
  "hocthi-08": {
    slug: "i-keep-putting-it-off", t: "c", r: 1,
    en: "I keep putting it off.", ipa: "/aɪ ˈkiːp ˌpʊt̬.ɪŋ ɪt ˈɑːf/", vi: "Mình cứ lần lữa mãi.",
    alts: ["trì hoãn", "lần lữa", "để mai làm", "dây dưa", "nước đến chân mới nhảy"],
    use: "Biết phải làm mà cứ hẹn lần hẹn lữa. Từ trang trọng hơn là procrastinate, ít khi nghe trong nói chuyện.",
    ex: [["I need to start my essay, but I keep putting it off.", "Mình phải bắt đầu viết bài luận, mà cứ lần lữa mãi."],
      ["Stop putting it off and just do it!", "Đừng lần lữa nữa, làm luôn đi!"]],
    sim: ["I've been procrastinating.", "I'll do it tomorrow."],
  },
  // People say "you're frozen" about the person, not "your screen".
  "goidien-04": {
    slug: "youre-frozen", en: "You're frozen.", ipa: "/jʊr ˈfroʊ.zən/", vi: "Bạn bị đứng hình rồi.",
    use: "Báo hình của người kia bị đơ trong cuộc gọi video. Người bản xứ nói thẳng “you're frozen”, ít ai nói “your screen”.",
    ex: [["Hang on, I think you're frozen.", "Khoan, hình như bạn bị đứng hình rồi."], ["You froze for a second there.", "Nãy bạn bị đơ một chút."]],
    sim: ["Your video froze.", "You're lagging."],
  },
  // Examples that read like notes rather than something someone says.
  "doithuong-02": {
    ex: [["I'm too tired to plan the trip now. Let's figure it out tomorrow.", "Giờ mệt quá không lên kế hoạch nổi. Để mai tính."],
      ["Where should we eat on Sunday? — Let's figure it out tomorrow.", "Chủ nhật ăn ở đâu ta? — Để mai tính."]],
  },
  "nhan-04": {
    ex: [["Where are you? — On my way!", "Bạn đâu rồi? — Mình đang tới!"], ["On my way, be there in ten.", "Mình đang tới, mười phút nữa tới nơi."]],
  },
  "nhan-07": {
    ex: [["Just checking in, how did the interview go?", "Hỏi thăm chút, buổi phỏng vấn thế nào rồi?"],
      ["Just checking in on my order.", "Mình hỏi thăm đơn hàng của mình chút."]],
  },
  "cafe-05": {
    ex: [["Could I get a refill on my water, please?", "Cho tôi thêm nước lọc được không ạ?"], ["Excuse me, could I get a refill?", "Xin lỗi, cho tôi thêm một ly nữa được không?"]],
  },
  "suckhoe-12": {
    ex: [["I think I have a fever. I feel really hot.", "Hình như mình bị sốt, người nóng ran."], ["She's running a high fever.", "Bé đang sốt cao."]],
  },
  // "Đỗ xe" next to "ổng" mixes northern and southern speech.
  "phanung-05": {
    ex: [["You ate the whole cake and now you feel sick? Serves you right.", "Ăn hết cái bánh giờ đau bụng hả? Đáng đời."],
      ["He got a parking ticket. Serves him right.", "Ổng bị phạt vì đậu xe sai chỗ. Cho chừa."]],
  },
  // Similar phrases that aren't things people say.
  "doithuong-15": { sim: ["That was uncomfortable.", "Well, this is awkward."] },
  "camxuc-09": { sim: ["mixed feelings", "happy and sad at the same time"] },
  "tien-08": { sim: ["get paid", "paycheck"] },
  "hop-09": { sim: ["I respectfully disagree.", "Can I offer a different take?"] },
  "phongvan-02": { sim: ["Ask away.", "Go ahead."] },
  "khen-06": { use: "Thể hiện sự nể phục rõ ràng trước một việc khó." },
  // The verb "transfer" is stressed on the second syllable.
  "tien-04": { ipa: "/aɪl trænsˈfɝː juː ðə ˈmʌn.i/" },
};
