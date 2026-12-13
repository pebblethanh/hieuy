/* HieuY: Supabase bridge. Everything here is best-effort — if Supabase isn't configured,
   is unreachable, or a call fails, we swallow the error and the site keeps working on
   localStorage alone (see assets/app.js). Nothing in here ever throws into the caller. */
(function(){
  var cfg=(window.HIEUY_SUPABASE||{}),sb=null;
  if(cfg.url&&cfg.anonKey&&window.supabase&&window.supabase.createClient){
    try{sb=window.supabase.createClient(cfg.url,cfg.anonKey)}catch(e){sb=null}
  }
  var listeners=[];
  function onAuthChange(fn){listeners.push(fn)}
  if(sb)sb.auth.onAuthStateChange(function(_evt,session){
    listeners.forEach(function(fn){try{fn(session&&session.user||null)}catch(e){}})
  });

  function rowToEntry(r){
    return {id:r.id,c:r.category_id,t:r.kind,r:r.register,adv:r.advanced||undefined,
      en:r.en,ipa:r.ipa||undefined,vi:r.vi,use:r.use_note,
      ex:r.examples||[],sim:r.similar_phrases||[]};
  }

  var Sync={
    enabled:!!sb,
    user:null,

    /* ---- auth ---- */
    signInGoogle:function(){
      if(!sb)return Promise.resolve();
      return sb.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.origin+location.pathname}});
    },
    signOut:function(){if(!sb)return Promise.resolve();return sb.auth.signOut()},
    onAuthChange:onAuthChange,
    init:function(){
      if(!sb)return Promise.resolve(null);
      return sb.auth.getSession().then(function(res){
        Sync.user=(res.data.session&&res.data.session.user)||null;
        return Sync.user;
      }).catch(function(){return null});
    },

    /* ---- dictionary content: categories + entries ---- */
    loadContent:function(){
      if(!sb)return Promise.resolve(null);
      return Promise.all([
        sb.from("categories").select("id,name,sort").order("sort"),
        sb.from("entries").select("*")
      ]).then(function(res){
        if(res[0].error||res[1].error)return null;
        var cats=res[0].data,ents=res[1].data;
        if(!cats||!cats.length||!ents||!ents.length)return null;
        return {categories:cats.map(function(c){return {id:c.id,name:c.name}}),entries:ents.map(rowToEntry)};
      }).catch(function(){return null});
    },

    /* ---- user data: favorites, lists, my_phrases ---- */
    pullUserData:function(){
      var uid=Sync.user&&Sync.user.id;
      if(!sb||!uid)return Promise.resolve(null);
      return Promise.all([
        sb.from("favorites").select("entry_id").eq("user_id",uid),
        sb.from("lists").select("id,name,list_items(entry_id)").eq("user_id",uid),
        sb.from("my_phrases").select("id,vi,en,note,link").eq("user_id",uid).order("created_at",{ascending:false})
      ]).then(function(res){
        if(res[0].error||res[1].error||res[2].error)return null;
        return {
          fav:(res[0].data||[]).map(function(r){return r.entry_id}),
          lists:(res[1].data||[]).map(function(l){return {id:l.id,name:l.name,items:(l.list_items||[]).map(function(i){return i.entry_id})}}),
          mine:(res[2].data||[]).map(function(m){return {id:m.id,vi:m.vi,en:m.en||"",note:m.note||"",link:m.link||""}})
        };
      }).catch(function(){return null});
    },

    toggleFavorite:function(id,nowFav){
      var uid=Sync.user&&Sync.user.id;if(!sb||!uid)return;
      if(nowFav)sb.from("favorites").upsert({user_id:uid,entry_id:id}).then(function(){},function(){});
      else sb.from("favorites").delete().eq("user_id",uid).eq("entry_id",id).then(function(){},function(){});
    },
    createList:function(localId,name,firstEntryId){
      var uid=Sync.user&&Sync.user.id;if(!sb||!uid)return Promise.resolve(null);
      return sb.from("lists").insert({user_id:uid,name:name}).select().single().then(function(res){
        if(res.error||!res.data)return null;
        if(firstEntryId)sb.from("list_items").insert({list_id:res.data.id,entry_id:firstEntryId}).then(function(){},function(){});
        return res.data.id;
      }).catch(function(){return null});
    },
    deleteList:function(remoteId){
      var uid=Sync.user&&Sync.user.id;if(!sb||!uid||!remoteId)return;
      sb.from("lists").delete().eq("user_id",uid).eq("id",remoteId).then(function(){},function(){});
    },
    toggleListItem:function(remoteListId,entryId,inList){
      if(!sb||!remoteListId)return;
      if(inList)sb.from("list_items").upsert({list_id:remoteListId,entry_id:entryId}).then(function(){},function(){});
      else sb.from("list_items").delete().eq("list_id",remoteListId).eq("entry_id",entryId).then(function(){},function(){});
    },
    addMine:function(localId,m){
      var uid=Sync.user&&Sync.user.id;if(!sb||!uid)return Promise.resolve(null);
      return sb.from("my_phrases").insert({user_id:uid,vi:m.vi,en:m.en||null,note:m.note||null,link:m.link||null}).select().single().then(function(res){
        return (res.data&&res.data.id)||null;
      }).catch(function(){return null});
    },
    deleteMine:function(remoteId){
      var uid=Sync.user&&Sync.user.id;if(!sb||!uid||!remoteId)return;
      sb.from("my_phrases").delete().eq("user_id",uid).eq("id",remoteId).then(function(){},function(){});
    }
  };
  window.HieuySync=Sync;
})();
