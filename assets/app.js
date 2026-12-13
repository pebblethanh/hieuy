/* HieuY: client app. Reads data/phrases.json by default; if assets/supabase-config.js is filled in, reads from Supabase instead (see assets/sync.js). */
(function(){
var CATS=[],PH=[];
var REGN=["","Thân mật","Trung tính","Trang trọng"];

/* ---------- mascot: Hỏi, a hook-shaped character (the Vietnamese dấu hỏi) ---------- */
function hoi(mood){
  var G="#17473A",Y="#E7B832",K="#17201C";
  var eyes=mood==="think"?'<circle cx="57" cy="24" r="6" fill="#fff"/><circle cx="78" cy="24" r="6" fill="#fff"/><circle cx="59" cy="21.5" r="2.8" fill="'+K+'"/><circle cx="80" cy="21.5" r="2.8" fill="'+K+'"/>'
    :mood==="happy"?'<path d="M52 25q5-6 10 0M73 25q5-6 10 0" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/>'
    :'<circle cx="57" cy="24" r="6" fill="#fff"/><circle cx="78" cy="24" r="6" fill="#fff"/><circle cx="58" cy="25" r="2.8" fill="'+K+'"/><circle cx="79" cy="25" r="2.8" fill="'+K+'"/>';
  var mouth=mood==="think"?'<path d="M64 33h7" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>':'<path d="M62 31q5.5 5 11 0" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>';
  var arm=mood==="wave"?'<path d="M74 92q14-6 20-22" fill="none" stroke="'+G+'" stroke-width="7" stroke-linecap="round"/><path d="M96 62l4-6M100 70l7-2" stroke="'+K+'" stroke-width="2.4" stroke-linecap="round"/>'
    :mood==="think"?'<path d="M48 96q-12-4-12-18" fill="none" stroke="'+G+'" stroke-width="7" stroke-linecap="round"/><text x="96" y="18" font-family="Bricolage Grotesque,sans-serif" font-weight="800" font-size="22" fill="'+Y+'">?</text>':'';
  return '<svg viewBox="0 0 130 140" role="img" aria-label="Hỏi, linh vật của HieuY"><ellipse cx="62" cy="132" rx="30" ry="4" fill="'+K+'" opacity=".12"/><path d="M34 52C34 28 52 16 67 16c18 0 30 13 30 29 0 18-15 24-27 30-6 3-8 8-8 16v10" fill="none" stroke="'+G+'" stroke-width="30" stroke-linecap="round"/>'+arm+'<path d="M45 88q17 9 34 0v8q-17 9-34 0z" fill="'+Y+'"/><path d="M71 96l9 16-10-2z" fill="'+Y+'"/><ellipse cx="53" cy="127" rx="11" ry="5" fill="'+G+'"/><ellipse cx="72" cy="127" rx="11" ry="5" fill="'+G+'"/>'+eyes+mouth+'<circle cx="49" cy="33" r="3.4" fill="'+Y+'" opacity=".8"/><circle cx="87" cy="33" r="3.4" fill="'+Y+'" opacity=".8"/></svg>';
}

/* ---------- state ---------- */
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function fold(s){return String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[đĐ]/g,"d").toLowerCase()}
function catOf(id){for(var i=0;i<CATS.length;i++)if(CATS[i].id===id)return CATS[i];return null}
function phOf(id){for(var i=0;i<PH.length;i++)if(PH[i].id===id)return PH[i];return null}
function num(i){return (i<9?"0":"")+(i+1)}
var KEY="hieuy-v1",S=null;
try{S=JSON.parse(localStorage.getItem(KEY)||"null")}catch(e){}
if(!S||!S.fav)S={fav:[],lists:[],mine:[]};
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
function isFav(id){return S.fav.indexOf(id)>=0}
var reduce=false;try{reduce=matchMedia("(prefers-reduced-motion: reduce)").matches}catch(e){}

/* ---------- theme ---------- */
function curTheme(){return document.documentElement.dataset.theme==="dark"?"dark":"light"}
function paintThemeBtn(){var b=document.getElementById("themeBtn");if(!b)return;var dark=curTheme()==="dark";b.setAttribute("aria-pressed",String(dark));b.innerHTML=dark?'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v3M12 18.5v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2.5 12h3M18.5 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>':'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/></svg>'}
function applyTheme(t){document.documentElement.dataset.theme=t;try{localStorage.setItem("hieuy-theme",t)}catch(e){}paintThemeBtn()}

/* ---------- account (Supabase auth) ---------- */
var acctOpen=false;
function paintAcct(){
  var el=document.getElementById("acct");if(!el)return;
  var sync=window.HieuySync;
  if(!sync||!sync.enabled){el.innerHTML="";return}
  var u=sync.user;
  if(u){
    var name=esc((u.user_metadata&&(u.user_metadata.full_name||u.user_metadata.name))||u.email||"Bạn"),
        email=esc(u.email||""),
        pic=u.user_metadata&&u.user_metadata.avatar_url,
        avatar=pic?'<img src="'+esc(pic)+'" alt="" width="26" height="26">':'<span class="av">'+esc(name.charAt(0).toUpperCase())+'</span>';
    el.innerHTML='<div class="acct-wrap">'+
      '<button type="button" class="acct-btn" data-accttoggle="1" aria-haspopup="true" aria-expanded="'+acctOpen+'" title="'+name+'">'+avatar+'</button>'+
      (acctOpen?('<div class="acct-menu" role="menu">'+
        '<div class="acct-who"><span class="acct-avatar-lg">'+avatar+'</span><span><b>'+name+'</b>'+(email?'<small>'+email+'</small>':'')+'</span></div>'+
        '<button type="button" class="acct-item" data-signout="1" role="menuitem">Đăng xuất</button>'+
      '</div>'):'')+
    '</div>';
  }else{
    el.innerHTML='<button type="button" class="btn sm" data-signin="1">Đăng nhập Google</button>';
  }
}

/* ---------- scroll reveal ---------- */
function reveal(){
  var els=main.querySelectorAll("[data-reveal]");
  if(!els.length)return;
  if(reduce||!window.IntersectionObserver){els.forEach(function(el){el.classList.add("show")});return}
  var io=new IntersectionObserver(function(entries){entries.forEach(function(en){if(en.isIntersecting){en.target.classList.add("show");io.unobserve(en.target)}})},{rootMargin:"0px 0px -6% 0px",threshold:.08});
  els.forEach(function(el){io.observe(el)});
}
function skeleton(){return '<div class="skel"><div class="skel-h"></div><div class="skel-ln w60"></div><div class="skel-ln w80"></div><div class="skel-box"></div></div>'}

/* ---------- merging Supabase data on sign-in ---------- */
function mergeRemote(remote){
  if(!remote)return;
  var hasRemote=remote.fav.length||remote.lists.length||remote.mine.length;
  if(hasRemote){
    S.fav=remote.fav;
    S.lists=remote.lists.map(function(l){return {id:l.id,remoteId:l.id,name:l.name,items:l.items}});
    S.mine=remote.mine.map(function(m){return {id:m.id,remoteId:m.id,vi:m.vi,en:m.en,note:m.note,link:m.link}});
    save();soft();toast("Đã đồng bộ sổ tay của bạn");
  }else{
    var sync=window.HieuySync;
    S.fav.forEach(function(id){sync.toggleFavorite(id,true)});
    S.lists.forEach(function(l){sync.createList(l.id,l.name,null).then(function(rid){if(rid){l.remoteId=rid;l.items.forEach(function(eid){sync.toggleListItem(rid,eid,true)});save()}})});
    S.mine.forEach(function(m){sync.addMine(m.id,m).then(function(rid){if(rid){m.remoteId=rid;save()}})});
  }
}

var main=document.getElementById("main"),q="",sheetOpen=false,bookTab="fav",addOpen=false,deckSrc="all",deck=[],di=0,flipped=false,lastEntry=null;
var SPK='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9H8L13 5V19L8 15H4Z"/><path d="M16.5 9Q18.5 12 16.5 15M19 6.5Q23 12 19 17.5"/></svg>';
var HEART='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/></svg>';

/* ---------- pieces ---------- */
function tags(p){return '<span class="pill">'+(p.t==="w"?"Từ":"Cụm từ")+'</span><span class="pill">'+REGN[p.r]+'</span>'+(p.adv?'<span class="pill adv">Nâng cao</span>':'')}
function row(p){return '<a class="er" href="#e-'+p.id+'" data-hw="'+p.id+'" data-reveal><span class="hw" data-hwid="'+p.id+'">'+esc(p.en)+'</span><span class="mn">'+esc(p.vi)+'</span><span class="tg">'+(isFav(p.id)?'<span class="saved-dot" title="Đã lưu"></span>':'')+'<span class="pill">'+(p.t==="w"?"Từ":"Cụm")+'</span></span></a>'}
function empty(msg,mood){return '<div class="empty">'+hoi(mood||"think")+'<p>'+msg+'</p></div>'}
function todayIdx(){var d=new Date();return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)%PH.length}
function indexList(one){return '<ol class="index'+(one?" one":"")+'">'+CATS.map(function(c,i){var n=PH.filter(function(p){return p.c===c.id}).length;return '<li data-reveal><a href="#c-'+c.id+'"><span class="no">'+num(i)+'</span><span class="nm">'+esc(c.name)+'</span><span class="dots"></span><span class="ct">'+n+' mục</span></a></li>'}).join("")+'</ol>'}

/* ---------- views ---------- */
function vHome(){
  var p=PH[todayIdx()],d=new Date();
  return '<section class="hero"><div><p class="eyebrow">Từ điển câu nói · Anh – Việt</p><h1 class="display">Nói điều bạn muốn, theo cách <mark>người ta vẫn nói.</mark></h1><p class="lede">Tra bằng tiếng Việt, kể cả không dấu. Mỗi câu có nghĩa, lúc dùng và ví dụ thật để bạn nói ngay.</p>'+
  '<label class="search"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="q" type="search" autocomplete="off" placeholder="Bạn muốn nói gì? Ví dụ: không gấp đâu" value="'+esc(q)+'" aria-label="Tìm câu hoặc từ"></label>'+
  '<div class="try">Thử: <button type="button" data-q="khong gap">không gấp</button><button type="button" data-q="cam on">cảm ơn</button><button type="button" data-q="dong y">đồng ý</button><button type="button" data-q="bat ngo">bất ngờ</button></div></div>'+
  '<aside class="today"><div class="perch" aria-hidden="true">'+hoi("wave")+'</div><p class="eyebrow">Câu hôm nay · '+d.getDate()+'/'+(d.getMonth()+1)+'</p><a class="hw" href="#e-'+p.id+'" data-hw="'+p.id+'" data-hwid="'+p.id+'">'+esc(p.en)+'</a><p class="mean">'+esc(p.vi)+'</p><blockquote>'+esc(p.ex[0][0])+'<span>'+esc(p.ex[0][1])+'</span></blockquote><div style="margin-top:16px"><button type="button" class="play" data-say="'+esc(p.en)+'">'+SPK+'Nghe</button></div></aside></section>'+
  '<div id="results">'+results()+'</div>';
}
function results(){
  if(q.trim()){
    var w=fold(q.trim()).split(/\s+/).filter(Boolean);
    var hits=PH.filter(function(p){var hay=fold([p.en,p.vi,p.use].concat(p.sim).concat(p.ex.map(function(e){return e.join(" ")})).join(" "));return w.every(function(x){return hay.indexOf(x)>=0})});
    return '<section class="sec"><div class="sec-h"><h2>'+hits.length+' kết quả cho “'+esc(q.trim())+'”</h2></div>'+(hits.length?'<div class="rows">'+hits.map(row).join("")+'</div>':empty('Chưa có mục này trong từ điển. Bạn có thể ghi nó vào <a href="#so-tay">Sổ tay</a> để tra sau.'))+'</section>';
  }
  var t=todayIdx(),pick=[];for(var k=1;pick.length<5;k++)pick.push(PH[(t+k*7)%PH.length]);
  return '<div class="split"><section class="sec"><div class="sec-h"><h2>Chủ đề</h2><a href="#chu-de">Xem tất cả</a></div>'+indexList(true)+'</section><section class="sec"><div class="sec-h"><h2>Gợi ý hôm nay</h2></div><div class="rows">'+pick.map(row).join("")+'</div></section></div>';
}
function vCats(){return '<div class="pagehead"><p class="eyebrow">Mục lục</p><h1 class="display">10 chủ đề</h1><p>Mỗi chủ đề gom những câu bạn hay cần trong một hoàn cảnh cụ thể.</p></div>'+indexList(false)}
function vCat(c){
  var i=CATS.indexOf(c),list=PH.filter(function(p){return p.c===c.id});
  return '<nav class="crumb"><a href="#chu-de">Chủ đề</a> / '+num(i)+'</nav><div class="pagehead" style="padding-top:12px"><h1 class="display">'+esc(c.name)+'</h1><p>'+list.length+' mục</p></div><div class="rows">'+list.map(row).join("")+'</div>';
}
function vEntry(p){
  var c=catOf(p.c),list=PH.filter(function(x){return x.c===p.c}),k=list.indexOf(p),prev=list[(k-1+list.length)%list.length],next=list[(k+1)%list.length],fav=isFav(p.id);
  var h='<nav class="crumb"><a href="#chu-de">Chủ đề</a> / <a href="#c-'+c.id+'">'+esc(c.name)+'</a></nav><article class="entry"><div class="top"><div class="tags">'+tags(p)+'</div><h1 class="hw" style="view-transition-name:hw">'+esc(p.en)+'</h1><div class="ipa-row">'+(p.ipa?'<span class="ipa">'+esc(p.ipa)+'</span>':'')+'<button type="button" class="play" data-say="'+esc(p.en)+'">'+SPK+'Nghe phát âm</button></div></div>';
  h+='<div class="cols"><div><p class="meaning">'+esc(p.vi)+'</p><div class="note"><span class="seal">Dùng khi</span><span>'+esc(p.use)+'</span></div><h2 class="lab">Ví dụ</h2><ol class="exs">'+p.ex.map(function(e,i){return '<li data-reveal><span class="n">'+num(i)+'</span><div><p class="e">'+esc(e[0])+'</p><p class="v">'+esc(e[1])+'</p></div><button type="button" class="play sm" data-say="'+esc(e[0])+'" aria-label="Nghe câu ví dụ '+(i+1)+'">'+SPK+'</button></li>'}).join("")+'</ol></div>';
  h+='<aside class="side"><button type="button" class="btn" data-fav="'+p.id+'" aria-pressed="'+fav+'">'+HEART+(fav?"Đã lưu":"Lưu vào yêu thích")+'</button><button type="button" class="btn pri" data-sheet="1" aria-expanded="'+sheetOpen+'">Thêm vào danh sách</button>';
  if(sheetOpen){h+='<div class="sheet">'+S.lists.map(function(l){return '<label><input type="checkbox" data-tog="'+l.id+'" data-pid="'+p.id+'"'+(l.items.indexOf(p.id)>=0?" checked":"")+'> '+esc(l.name)+'</label>'}).join("")+'<div class="newl"><input class="inp" id="nl" maxlength="30" placeholder="Danh sách mới" aria-label="Tên danh sách mới"><button type="button" class="btn" style="width:auto" data-newl="'+p.id+'">Tạo</button></div></div>'}
  h+='<h3 class="lab" style="margin-top:22px">Cách nói tương tự</h3><div class="chips">'+p.sim.map(function(s){return '<button type="button" class="chip" data-say="'+esc(s)+'">'+SPK+esc(s)+'</button>'}).join("")+'</div>';
  h+='<h3 class="lab" style="margin-top:22px">Cùng chủ đề</h3><ul class="mini">'+list.filter(function(x){return x!==p}).map(function(x){return '<li><a href="#e-'+x.id+'" data-hw="'+x.id+'">'+esc(x.en)+'</a></li>'}).join("")+'</ul></aside></div>';
  h+='<nav class="pager"><a href="#e-'+prev.id+'" data-hw="'+prev.id+'"><span>← Trước</span><b>'+esc(prev.en)+'</b></a><a href="#e-'+next.id+'" data-hw="'+next.id+'"><span>Tiếp →</span><b>'+esc(next.en)+'</b></a></nav></article>';
  return h;
}
function vBook(){
  var tabs=[["fav","Yêu thích · "+S.fav.length]].concat(S.lists.map(function(l){return [l.id,l.name+" · "+l.items.length]})).concat([["mine","Câu của tôi · "+S.mine.length]]);
  var h='<div class="pagehead"><p class="eyebrow">Của riêng bạn</p><h1 class="display">Sổ tay</h1><p>Những mục bạn đã lưu, danh sách tự tạo, và câu tiếng Việt bạn muốn tìm cách nói.</p></div><div class="tabs" role="tablist">'+tabs.map(function(t){return '<button type="button" class="tab" role="tab" data-bt="'+t[0]+'" aria-selected="'+(bookTab===t[0])+'">'+esc(t[1])+'</button>'}).join("")+'</div>';
  if(bookTab==="mine"){
    h+='<div style="margin-top:18px;max-width:280px"><button type="button" class="btn pri" data-add="1" aria-expanded="'+addOpen+'">'+(addOpen?"Đóng":"Ghi câu mới")+'</button></div>';
    if(addOpen)h+='<form class="form" id="addf"><label class="field full"><span>Câu tiếng Việt bạn hay nói</span><input class="inp" id="f-vi" maxlength="140" required></label><label class="field"><span>Câu tiếng Anh, nếu đã biết</span><input class="inp" id="f-en" maxlength="140"></label><label class="field"><span>Link video hoặc bài viết</span><input class="inp" id="f-link" type="url" maxlength="300" placeholder="https://"></label><label class="field full"><span>Ghi chú</span><input class="inp" id="f-note" maxlength="200" placeholder="Nghe ở đâu, ai nói"></label><div class="full" style="max-width:240px"><button type="submit" class="btn pri">Lưu vào sổ</button></div></form>';
    h+=S.mine.length?'<div style="margin-top:8px">'+S.mine.map(function(m){return '<div class="mine" data-reveal><div class="vi">'+esc(m.vi)+'</div><button type="button" class="del" data-del="'+m.id+'">Xóa</button>'+(m.en?'<div class="en">'+esc(m.en)+'</div>':'<div class="wait">Chờ gợi ý câu tiếng Anh</div>')+(m.note?'<div class="nt">'+esc(m.note)+'</div>':'')+(/^https?:\/\//i.test(m.link||"")?'<div class="nt"><a href="'+esc(m.link)+'" target="_blank" rel="noopener noreferrer">'+esc(m.link)+'</a></div>':'')+'</div>'}).join("")+'</div>':empty("Chưa có câu nào. Ghi lại câu tiếng Việt bạn hay muốn nói.");
    return h;
  }
  var ids=bookTab==="fav"?S.fav:((S.lists.filter(function(l){return l.id===bookTab})[0]||{items:[]}).items),items=ids.map(phOf).filter(Boolean);
  h+=items.length?'<div class="rows" style="margin-top:8px;border-top:0">'+items.map(row).join("")+'</div>':empty(bookTab==="fav"?"Chưa lưu mục nào. Mở một câu và bấm “Lưu vào yêu thích”.":"Danh sách này đang trống.");
  if(bookTab!=="fav")h+='<div style="margin-top:20px"><button type="button" class="del" data-dell="'+bookTab+'">Xóa danh sách này</button></div>';
  return h;
}
function buildDeck(){var ids=deckSrc==="fav"?S.fav:deckSrc==="all"?PH.map(function(p){return p.id}):((S.lists.filter(function(l){return l.id===deckSrc})[0]||{items:[]}).items);deck=ids.map(phOf).filter(Boolean);di=0;flipped=false}
function vReview(){
  var h='<div class="pagehead"><p class="eyebrow">Thẻ ghi nhớ</p><h1 class="display">Ôn tập</h1><p>Mặt trước là nghĩa tiếng Việt. Nghĩ xem tiếng Anh nói thế nào rồi chạm để lật.</p></div><div class="tabs" role="tablist">'+[["all","Tất cả"],["fav","Yêu thích"]].concat(S.lists.map(function(l){return [l.id,l.name]})).map(function(t){return '<button type="button" class="tab" role="tab" data-ds="'+t[0]+'" aria-selected="'+(deckSrc===t[0])+'">'+esc(t[1])+'</button>'}).join("")+'</div>';
  if(!deck.length)return h+empty("Bộ thẻ này chưa có mục nào. Chọn “Tất cả” hoặc lưu vài mục trước.");
  var p=deck[di];
  h+='<div class="deckwrap"><div class="stage"><button type="button" class="card'+(flipped?" on":"")+'" id="card" aria-label="Lật thẻ"><span class="face f"><span class="eyebrow">'+(p.t==="w"?"Từ":"Cụm từ")+' · '+REGN[p.r]+'</span><span class="q">'+esc(p.vi)+'</span><span class="eyebrow">Chạm để lật</span></span><span class="face b"><span class="eyebrow">Tiếng Anh</span><span class="h">'+esc(p.en)+'</span><span class="x">'+esc(p.ex[0][0])+'<span>'+esc(p.ex[0][1])+'</span></span></span></button></div>';
  h+='<div class="ctrl"><span class="prog">'+num(di)+' / '+(deck.length<10?"0":"")+deck.length+'</span><div class="bar"><i style="width:'+Math.round((di+1)/deck.length*100)+'%"></i></div><button type="button" class="btn" data-say="'+esc(p.en)+'">'+SPK+'Nghe</button><button type="button" class="btn pri" data-step="1">Thẻ tiếp</button><button type="button" class="btn ghost" data-step="-1">Thẻ trước</button><button type="button" class="btn ghost" data-shuf="1">Xáo bộ thẻ</button><a class="btn ghost" href="#e-'+p.id+'" data-hw="'+p.id+'">Mở mục này</a></div></div>';
  return h;
}

/* ---------- routing with view transitions ---------- */
function parse(){var h=(location.hash||"").slice(1);if(/^e-/.test(h)&&phOf(h.slice(2)))return {v:"entry",id:h.slice(2)};if(/^c-/.test(h)&&catOf(h.slice(2)))return {v:"cat",id:h.slice(2)};return {v:({"chu-de":"cats","so-tay":"book","on-tap":"review"})[h]||"home"}}
var R=parse();
function render(){
  R=parse();
  var h=R.v==="entry"?vEntry(phOf(R.id)):R.v==="cat"?vCat(catOf(R.id)):R.v==="cats"?vCats():R.v==="book"?vBook():R.v==="review"?vReview():vHome();
  main.innerHTML=h+'<footer class="foot">'+hoi("happy")+'<span><b style="color:var(--ink)">HieuY</b>: hiểu ý trước, rồi mới học chữ. Thấy câu nào chưa chuẩn, lưu vào <a href="#so-tay">Sổ tay</a> và báo cho mình nhé.</span></footer>';
  var navr={entry:"home",cat:"cats",cats:"cats",book:"book",review:"review",home:"home"}[R.v];
  document.querySelectorAll("#nav a").forEach(function(a){if(a.dataset.r===navr)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
  if(R.v!=="entry"&&lastEntry){var el=main.querySelector('[data-hwid="'+lastEntry+'"]');if(el)el.style.viewTransitionName="hw"}
  if(R.v==="entry")lastEntry=R.id;
  document.title=R.v==="entry"?phOf(R.id).en+" · HieuY":"HieuY";
  reveal();
}
function go(scroll){
  var done=function(){render();if(scroll!==false)window.scrollTo(0,0)};
  if(document.startViewTransition&&!reduce){var t=document.startViewTransition(done);t.finished.then(clearNames,clearNames)}
  else{done();main.classList.remove("enter");void main.offsetWidth;main.classList.add("enter")}
}
function clearNames(){document.querySelectorAll('[data-hwid]').forEach(function(e){e.style.viewTransitionName=""})}
function soft(){render()}
window.addEventListener("hashchange",function(){sheetOpen=false;if(parse().v==="review"&&!deck.length)buildDeck();go()});

/* ---------- interactions ---------- */
var tt=null;
function toast(msg){var t=document.getElementById("toast");t.innerHTML=hoi("happy")+'<span>'+esc(msg)+'</span>';t.classList.add("show");clearTimeout(tt);tt=setTimeout(function(){t.classList.remove("show")},1800)}
var playing=null;
function speak(text,btn){try{var u=new SpeechSynthesisUtterance(text.replace(/…/g,"").replace(/\s—\s/g,". "));u.lang="en-US";u.rate=.92;if(playing)playing.classList.remove("ing");if(btn){btn.classList.add("ing");playing=btn;u.onend=u.onerror=function(){btn.classList.remove("ing")}}speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){toast("Trình duyệt này chưa hỗ trợ đọc to")}}
document.addEventListener("click",function(e){
  if(acctOpen){var acctEl=document.getElementById("acct");if(acctEl&&!acctEl.contains(e.target)){acctOpen=false;paintAcct()}}
  var a=e.target.closest("a[data-hw]");
  if(a){clearNames();var hw=a.querySelector("[data-hwid]")||(a.hasAttribute("data-hwid")?a:null);if(hw)hw.style.viewTransitionName="hw";return}
  var b=e.target.closest("button");if(!b)return;var d=b.dataset;
  if(b.id==="themeBtn"){applyTheme(curTheme()==="dark"?"light":"dark");return}
  if(d.accttoggle){acctOpen=!acctOpen;paintAcct();return}
  if(d.signin){window.HieuySync&&HieuySync.signInGoogle();return}
  if(d.signout){acctOpen=false;window.HieuySync&&HieuySync.signOut().then(function(){HieuySync.user=null;paintAcct();toast("Đã đăng xuất")});return}
  if(d.say){speak(d.say,b);return}
  if(d.q){q=d.q;var i=document.getElementById("q");if(i)i.value=q;document.getElementById("results").innerHTML=results();return}
  if(d.fav){var k=S.fav.indexOf(d.fav),willFav=k<0;if(k>=0){S.fav.splice(k,1);toast("Đã bỏ khỏi yêu thích")}else{S.fav.push(d.fav);toast("Đã lưu vào yêu thích")}save();if(window.HieuySync)HieuySync.toggleFavorite(d.fav,willFav);soft();return}
  if(d.sheet){sheetOpen=!sheetOpen;soft();return}
  if(d.newl){var n=document.getElementById("nl"),nm=(n.value||"").trim();if(!nm){n.focus();return}var nl={id:"l"+Date.now(),name:nm,items:[d.newl]};S.lists.push(nl);save();toast("Đã tạo “"+nm+"”");soft();if(window.HieuySync&&HieuySync.enabled)HieuySync.createList(nl.id,nm,d.newl).then(function(rid){if(rid){nl.remoteId=rid;save()}});return}
  if(d.bt){bookTab=d.bt;addOpen=false;soft();return}
  if(d.add){addOpen=!addOpen;soft();if(addOpen){var f=document.getElementById("f-vi");f&&f.focus()}return}
  if(d.del){var dm=S.mine.filter(function(m){return m.id===d.del})[0];S.mine=S.mine.filter(function(m){return m.id!==d.del});save();soft();if(window.HieuySync&&dm&&dm.remoteId)HieuySync.deleteMine(dm.remoteId);return}
  if(d.dell){var dl=S.lists.filter(function(l){return l.id===d.dell})[0];S.lists=S.lists.filter(function(l){return l.id!==d.dell});bookTab="fav";save();soft();if(window.HieuySync&&dl&&dl.remoteId)HieuySync.deleteList(dl.remoteId);return}
  if(d.ds){deckSrc=d.ds;buildDeck();soft();return}
  if(b.id==="card"){flipped=!flipped;b.classList.toggle("on",flipped);return}
  if(d.step){if(!deck.length)return;di=(di+Number(d.step)+deck.length)%deck.length;flipped=false;var run=function(){soft()};if(document.startViewTransition&&!reduce)document.startViewTransition(run);else run();return}
  if(d.shuf){for(var j=deck.length-1;j>0;j--){var r=Math.floor(Math.random()*(j+1)),x=deck[j];deck[j]=deck[r];deck[r]=x}di=0;flipped=false;soft();toast("Đã xáo bộ thẻ");return}
});
document.addEventListener("change",function(e){var t=e.target;if(!t.dataset||!t.dataset.tog)return;var l=S.lists.filter(function(x){return x.id===t.dataset.tog})[0];if(!l)return;var i=l.items.indexOf(t.dataset.pid);if(t.checked&&i<0){l.items.push(t.dataset.pid);toast("Đã thêm vào “"+l.name+"”")}else if(!t.checked&&i>=0)l.items.splice(i,1);save();if(window.HieuySync&&l.remoteId)HieuySync.toggleListItem(l.remoteId,t.dataset.pid,t.checked)});
document.addEventListener("input",function(e){if(e.target.id==="q"){q=e.target.value;document.getElementById("results").innerHTML=results()}});
document.addEventListener("keydown",function(e){if(e.key==="Escape"&&acctOpen){acctOpen=false;paintAcct()}});
document.addEventListener("submit",function(e){if(e.target.id!=="addf")return;e.preventDefault();var vi=document.getElementById("f-vi").value.trim();if(!vi)return;var m={id:"u"+Date.now(),vi:vi,en:document.getElementById("f-en").value.trim(),note:document.getElementById("f-note").value.trim(),link:document.getElementById("f-link").value.trim()};S.mine.unshift(m);save();addOpen=false;toast("Đã ghi vào sổ");soft();if(window.HieuySync&&HieuySync.enabled)HieuySync.addMine(m.id,m).then(function(rid){if(rid){m.remoteId=rid;save()}})});

/* ---------- boot ---------- */
paintThemeBtn();
main.innerHTML=skeleton();
function loadLocal(){return fetch("data/phrases.json",{cache:"no-cache"}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(function(d){return {categories:d.categories,entries:d.entries}})}
function bootData(){
  var sync=window.HieuySync;
  var contentP=sync&&sync.enabled?sync.loadContent().then(function(d){return d||loadLocal()}):loadLocal();
  contentP.then(function(d){CATS=d.categories;PH=d.entries;R=parse();if(R.v==="review")buildDeck();render()})
    .catch(function(){main.innerHTML='<div class="empty" style="padding:60px 0">'+hoi("think")+'<p>Không tải được dữ liệu từ điển. Hãy tải lại trang.</p></div>'});
}
if(window.HieuySync){
  HieuySync.onAuthChange(function(user){HieuySync.user=user;paintAcct();if(user)HieuySync.pullUserData().then(mergeRemote)});
  HieuySync.init().then(function(user){paintAcct();return user?HieuySync.pullUserData().then(mergeRemote):null}).then(bootData,bootData);
}else{
  bootData();
}
})();
