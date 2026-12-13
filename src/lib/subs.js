/* Subtopics: each topic's phrases in a few groups, shown in this order on the topic page.
   An entry names its group in the `sub` column (fixture field `s`). An entry with no group, or
   one this list doesn't know (say, typed by hand in the Table Editor), is shown under "Khác". */
export const SUBS = {
  doithuong: [["dap", "Đáp lời, đệm câu"], ["choqua", "Cho qua, gác lại"], ["than", "Than thở, cảm thán"], ["nha", "Ở nhà, sinh hoạt"], ["troi", "Thời tiết, chuyện phiếm"]],
  phanung: [["ngac", "Ngạc nhiên, thốt lên"], ["mung", "Mừng, nhẹ nhõm"], ["che", "Thương, ghê, đáng đời"], ["hieu", "Hiểu ra, biết mà"]],
  mxh: [["long", "Tiếng lóng Gen Z"], ["dang", "Đăng bài, lướt mạng"], ["drama", "Drama, bóc phốt"]],
  nhan: [["tra", "Trả lời nhanh"], ["bao", "Báo tin, hẹn gặp"], ["hoi", "Hỏi han, nhắc nhẹ"], ["nhom", "Chat nhóm"]],
  goidien: [["dt", "Gọi điện thoại"], ["lag", "Nghe không rõ, mạng lag"], ["video", "Họp video"]],
  hoilai: [["nhaclai", "Xin nhắc lại"], ["nghia", "Hỏi nghĩa, hỏi ví dụ"], ["xacnhan", "Kiểm tra đã hiểu"]],
  chao: [["gap", "Chào khi gặp"], ["quen", "Làm quen"], ["tambiet", "Chào tạm biệt"]],
  camon: [["camon", "Cảm ơn"], ["dap", "Đáp lời cảm ơn"], ["xinloi", "Xin lỗi"], ["dapxl", "Đáp lời xin lỗi"]],
  nhovan: [["mo", "Mở lời nhờ vả"], ["viec", "Nhờ việc cụ thể"], ["phep", "Xin phép"]],
  dongy: [["dong", "Đồng ý"], ["tu", "Từ chối"], ["phan", "Phân vân, góp ý"]],
  henlich: [["hen", "Rủ, chốt giờ"], ["doi", "Đổi, hủy lịch"], ["tre", "Trễ, đang tới"]],
  banbe: [["choi", "Rủ đi chơi"], ["henho", "Hẹn hò, tình cảm"], ["ban", "Bạn bè"], ["tiec", "Tiệc tùng, sinh nhật"]],
  camxuc: [["vui", "Vui, háo hức"], ["buon", "Buồn, tổn thương"], ["lo", "Lo, mệt, căng thẳng"], ["buc", "Bực, chán"]],
  dongvien: [["anui", "An ủi"], ["tiep", "Tiếp sức, chúc may mắn"], ["lang", "Chia buồn, lắng nghe"]],
  khen: [["nguoi", "Khen người, khen đồ"], ["viec", "Khen việc làm"], ["nhan", "Nhận lời khen"]],
  cafe: [["goi", "Gọi món, dặn món"], ["ban", "Chỗ ngồi, tính tiền"], ["an", "Ăn uống, khen món"], ["nau", "Nấu nướng ở nhà"]],
  muasam: [["hoi", "Hỏi hàng, thử đồ"], ["gia", "Giá cả, trả giá"], ["online", "Mua online, đổi trả"], ["cho", "Đi chợ, siêu thị"]],
  khieunai: [["quan", "Nhà hàng, khách sạn"], ["don", "Đơn hàng, hàng lỗi"], ["xuly", "Đòi xử lý"], ["hangxom", "Hàng xóm, chủ nhà"]],
  tien: [["het", "Hết tiền, kẹt tiền"], ["chi", "Chi tiêu, tiết kiệm"], ["tra", "Trả tiền, vay mượn"], ["nganhang", "Ngân hàng, chuyển khoản"]],
  dilai: [["duong", "Hỏi đường, đi xe"], ["bay", "Sân bay, máy bay"], ["dulich", "Du lịch, khách sạn"]],
  suckhoe: [["met", "Mệt, mất ngủ"], ["om", "Ốm, triệu chứng"], ["kham", "Đi khám, uống thuốc"], ["tap", "Tập luyện, ăn uống lành mạnh"]],
  hocthi: [["thi", "Thi cử, điểm số"], ["lop", "Trên lớp, bài vở"], ["apluc", "Deadline, áp lực"], ["tienganh", "Học tiếng Anh"]],
  giadinh: [["tet", "Tết, họ hàng"], ["nha", "Việc nhà, trong nhà"], ["bome", "Bố mẹ, anh chị em"]],
  congso: [["ngay", "Hằng ngày ở công ty"], ["viec", "Tiến độ, giao việc"], ["nghi", "Nghỉ phép, làm từ xa"], ["email", "Email, tin nhắn công việc"]],
  hop: [["mo", "Mở đầu, điều phối"], ["gop", "Góp ý, phản biện"], ["ket", "Chốt, kết thúc"]],
  phongvan: [["xinviec", "Phỏng vấn xin việc"], ["podcast", "Podcast, dẫn chuyện"]],
};

export const OTHER = ["khac", "Khác"];

export function isSub(cat, sub) {
  return !!(SUBS[cat] || []).find(([id]) => id === sub);
}
export function subName(cat, sub) {
  const s = (SUBS[cat] || []).find(([id]) => id === sub);
  return s ? s[1] : null;
}
/** A topic's entries in groups, in the order above; unknown or missing groups last as "Khác". */
export function groupBySub(cat, list) {
  const groups = (SUBS[cat] || []).map(([id, name]) => ({ id, name, items: [] }));
  const other = { id: OTHER[0], name: OTHER[1], items: [] };
  for (const p of list) (groups.find((g) => g.id === p.s) || other).items.push(p);
  return [...groups, other].filter((g) => g.items.length);
}
