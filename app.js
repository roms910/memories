(() => {
  const cfg = window.APP_CONFIG || {};
  const configured = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
    !cfg.SUPABASE_URL.includes("YOUR-PROJECT") && !cfg.SUPABASE_ANON_KEY.includes("YOUR_");
  const $ = id => document.getElementById(id);
  const state = { supabase:null, user:null, room:null, membership:null, notes:[], cards:[], letters:[], editor:null, selected:null, authMode:"login", realtime:null };
  const stickers = ["♡","♥","✦","✧","☁","☀","🌷","🌸","🧸","🎀","🦢","🕊","🍓","🍒","🌙","⭐","🪻","🪐","💌","🫧","🦋","🐈","🍰","☕","🌼","🪷","🧁","💗","🪞","📷","🎧","🌿"];
  const uid = () => crypto.randomUUID ? crypto.randomUUID() : "id-"+Date.now()+"-"+Math.random().toString(16).slice(2);
  const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function toast(msg){$("toast").textContent=msg;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2600)}
  function status(msg,online=false){$("connectionPill").innerHTML="<i></i>"+msg;$("connectionPill").classList.toggle("online",online)}
  function showAuth(){ $("authView").classList.remove("hidden");$("roomView").classList.add("hidden");$("signOutBtn").classList.add("hidden"); }
  function showRoom(){ $("authView").classList.add("hidden");$("roomView").classList.remove("hidden");$("signOutBtn").classList.remove("hidden"); }
  function switchTab(name){document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));document.querySelectorAll(".tab-panel").forEach(p=>p.classList.add("hidden"));$(name+"Panel").classList.remove("hidden")}
  async function init(){
    if(!configured){$("setupNotice").classList.remove("hidden");status("Perlu konfigurasi");return}
    if(!window.supabase){$("setupNotice").classList.remove("hidden");status("Library gagal dimuat");return}
    state.supabase=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);
    const {data:{session}}=await state.supabase.auth.getSession();
    if(session){state.user=session.user;await afterLogin()}else{showAuth();status("Belum masuk")}
    state.supabase.auth.onAuthStateChange(async(_event,session)=>{if(session){state.user=session.user;await afterLogin()}else{state.user=null;state.room=null;showAuth();status("Belum masuk")}});
  }
  async function afterLogin(){
    showRoom();status("Terhubung",true);
    const {data,error}=await state.supabase.from("room_members").select("room_id,display_name,rooms(id,name,invite_code)").eq("user_id",state.user.id).limit(1).maybeSingle();
    if(error){toast("Database belum siap. Jalankan supabase/schema.sql.");console.error(error);return}
    if(data?.rooms){state.membership=data;state.room=data.rooms;await loadWorkspace()}else{$("noRoomPanel").classList.remove("hidden");$("workspace").classList.add("hidden");$("roomHeading").innerHTML="Your little space <span>♡</span>";$("roomSub").textContent="Buat ruang baru atau masukkan kode undangan."}
  }
  $("authForm").addEventListener("submit",async e=>{
    e.preventDefault();if(!state.supabase)return;
    const email=$("emailInput").value.trim(),password=$("passwordInput").value;
    $("authSubmit").disabled=true;$("authMessage").textContent="Sebentar ya...";
    try{
      if(state.authMode==="signup"){
        const {data,error}=await state.supabase.auth.signUp({email,password});
        if(error)throw error;
        if(data.session){state.user=data.user;await afterLogin()}else $("authMessage").textContent="Akun dibuat. Periksa email untuk konfirmasi, lalu masuk.";
      }else{const {error}=await state.supabase.auth.signInWithPassword({email,password});if(error)throw error}
    }catch(err){$("authMessage").textContent=err.message}finally{$("authSubmit").disabled=false}
  });
  $("toggleAuth").onclick=()=>{state.authMode=state.authMode==="login"?"signup":"login";$("authSubmit").innerHTML=state.authMode==="signup"?"Buat akun <span>→</span>":"Masuk ke ruang kami <span>→</span>";$("toggleAuth").innerHTML=state.authMode==="signup"?"Sudah punya akun? <b>Masuk</b>":"Belum punya akun? <b>Daftar</b>";$("authMessage").textContent=""};
  $("signOutBtn").onclick=async()=>{await state.supabase.auth.signOut();state.room=null;status("Belum masuk")};
  $("createRoomForm").onsubmit=async e=>{e.preventDefault();try{const {data,error}=await state.supabase.rpc("create_private_room",{p_name:$("newRoomName").value.trim(),p_display_name:$("newDisplayName").value.trim()});if(error)throw error;toast("Room berhasil dibuat ♡");await afterLogin()}catch(err){toast(err.message)}};
  $("joinRoomForm").onsubmit=async e=>{e.preventDefault();try{const {data,error}=await state.supabase.rpc("join_private_room",{p_code:$("joinCode").value.trim().toUpperCase(),p_display_name:$("joinDisplayName").value.trim()});if(error)throw error;toast("Berhasil bergabung ♡");await afterLogin()}catch(err){toast(err.message)}};
  async function loadWorkspace(){
    $("noRoomPanel").classList.add("hidden");$("workspace").classList.remove("hidden");
    $("roomHeading").innerHTML=escapeHtml(state.room.name)+" <span>♡</span>";$("roomSub").textContent="Semua cerita kecil kalian, tersimpan di sini.";
    $("roomCodeDisplay").textContent=state.room.invite_code;$("settingsRoomName").textContent=state.room.name;$("settingsRoomCode").textContent=state.room.invite_code;
    await Promise.all([loadNotes(),loadCards(),loadLetters(),loadMembers()]);
    if(state.realtime)state.supabase.removeChannel(state.realtime);
    state.realtime=state.supabase.channel("room-"+state.room.id)
      .on("postgres_changes",{event:"*",schema:"public",table:"journal_entries",filter:"room_id=eq."+state.room.id},loadNotes)
      .on("postgres_changes",{event:"*",schema:"public",table:"cards",filter:"room_id=eq."+state.room.id},loadCards)
      .on("postgres_changes",{event:"*",schema:"public",table:"secret_letters",filter:"room_id=eq."+state.room.id},loadLetters).subscribe();
  }
  $("copyRoomCode").onclick=()=>{navigator.clipboard?.writeText(state.room.invite_code).then(()=>toast("Kode room disalin")).catch(()=>toast("Kode: "+state.room.invite_code))};
  async function loadMembers(){const {data}=await state.supabase.from("room_members").select("display_name").eq("room_id",state.room.id);$("memberList").innerHTML=(data||[]).map(m=>`<span class="member-chip">♡ ${escapeHtml(m.display_name)}</span>`).join("")||"—"}
  async function loadNotes(){const {data,error}=await state.supabase.from("journal_entries").select("*").eq("room_id",state.room.id).order("created_at",{ascending:false});if(error)return;state.notes=data||[];$("notesGrid").innerHTML=state.notes.length?state.notes.map(n=>`<article class="note-card"><h3>${escapeHtml(n.title||"A little note")}</h3><p>${escapeHtml(n.body)}</p><div class="note-meta">${escapeHtml(n.author_name||"Someone")} · ${new Date(n.created_at).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"})}</div></article>`).join(""):'<div class="empty-state">Belum ada catatan. Mulai dengan satu cerita kecil ♡</div>'}
  $("newNoteBtn").onclick=()=>$("noteForm").classList.remove("hidden");$("cancelNote").onclick=()=>$("noteForm").classList.add("hidden");
  $("noteForm").onsubmit=async e=>{e.preventDefault();const {error}=await state.supabase.from("journal_entries").insert({room_id:state.room.id,user_id:state.user.id,author_name:state.membership.display_name,title:$("noteTitle").value.trim(),body:$("noteBody").value.trim()});if(error){toast(error.message);return}$("noteForm").reset();$("noteForm").classList.add("hidden");await loadNotes();toast("Catatan tersimpan ♡")};
  async function loadCards(){const {data,error}=await state.supabase.from("cards").select("*").eq("room_id",state.room.id).order("updated_at",{ascending:false});if(error)return;state.cards=data||[];renderCardList()}
  function renderCardList(){$("cardList").innerHTML=state.cards.length?state.cards.map(c=>`<article class="saved-card" data-card="${c.id}"><div class="saved-card-preview" style="background:${escapeHtml(c.design?.background||"#fffaf5")}">${escapeHtml(c.title||"A little card ♡")}</div><h3>${escapeHtml(c.title||"Untitled")}</h3><small>Diperbarui ${new Date(c.updated_at).toLocaleDateString("id-ID")}</small></article>`).join(""):'<div class="empty-state">Kartu yang kalian buat akan muncul di sini.</div>';document.querySelectorAll(".saved-card").forEach(el=>el.onclick=()=>openCard(el.dataset.card))}
  $("createCardBtn").onclick=()=>{state.editor={id:null,title:"A little note for you",background:"#fffaf5",fold:"single",objects:[]};openEditor()};
  $("backToCards").onclick=()=>{$("editorWrap").classList.add("hidden");$("cardList").classList.remove("hidden");$("createCardBtn").classList.remove("hidden");state.editor=null};
  function openCard(id){const c=state.cards.find(x=>x.id===id);if(!c)return;state.editor={id:c.id,title:c.title,background:c.design?.background||"#fffaf5",fold:c.design?.fold||"single",objects:c.design?.objects||[]};openEditor()}
  function openEditor(){$("cardList").classList.add("hidden");$("createCardBtn").classList.add("hidden");$("editorWrap").classList.remove("hidden");$("cardTitleInput").value=state.editor.title;$("bgColor").value=state.editor.background;$("fontSelect").value="DM Sans";$("objectColor").value="#8b5965";$("fontSize").value=28;$("rotation").value=0;$("effectSelect").value="none";document.querySelectorAll(".fold-option").forEach(b=>b.classList.toggle("selected",b.dataset.fold===state.editor.fold));renderCanvas()}
  function addObject(type,props={}){const o={id:uid(),type,x:50,y:50,rotation:0,color:$("objectColor").value||"#8b5965",font:"DM Sans",fontSize:28,effect:"none",...props};state.editor.objects.push(o);state.selected=o.id;renderCanvas()}
  $("addTextBtn").onclick=()=>addObject("text",{text:"Tulis sesuatu yang indah...",fontSize:28});
  $("stickerTray").innerHTML=stickers.map(s=>`<button type="button">${s}</button>`).join("");$("stickerTray").querySelectorAll("button").forEach(b=>b.onclick=()=>addObject("sticker",{text:b.textContent,fontSize:38}));
  document.querySelectorAll("[data-shape]").forEach(b=>b.onclick=()=>addObject("shape",{shape:b.dataset.shape,color:$("objectColor").value}));
  document.querySelectorAll(".fold-option").forEach(b=>b.onclick=()=>{state.editor.fold=b.dataset.fold;document.querySelectorAll(".fold-option").forEach(x=>x.classList.toggle("selected",x===b));renderCanvas()});
  $("bgColor").oninput=e=>{state.editor.background=e.target.value;renderCanvas()};
  $("imageUpload").onchange=async e=>{for(const file of [...e.target.files]){if(!file.type.startsWith("image/"))continue;try{const path=`${state.room.id}/${uid()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;const {error}=await state.supabase.storage.from("memory-assets").upload(path,file,{upsert:false});if(error)throw error;const {data}=state.supabase.storage.from("memory-assets").getPublicUrl(path);addObject("image",{url:data.publicUrl,width:180})}catch(err){toast("Upload gagal: "+err.message)}}e.target.value=""};
  function renderCanvas(){if(!state.editor)return;const canvas=$("cardCanvas");canvas.style.backgroundColor=state.editor.background;canvas.classList.toggle("fold-mode",state.editor.fold==="fold");canvas.innerHTML="";if(!state.editor.objects.length)canvas.innerHTML='<div class="canvas-empty-hint">Your canvas, your story ♡<small>Tambahkan teks, foto, atau stiker</small></div>';state.editor.objects.forEach(o=>{const el=document.createElement("div");el.className="canvas-object"+(o.type==="sticker"?" sticker":"")+(o.type==="shape"?" shape":"")+(state.selected===o.id?" selected":"");el.dataset.id=o.id;el.style.left=o.x+"%";el.style.top=o.y+"%";el.style.transform=`translate(-50%,-50%) rotate(${o.rotation||0}deg)`;el.style.color=o.color||"#8b5965";el.style.fontFamily=`"${o.font||"DM Sans"}"`;el.style.fontSize=(o.fontSize||28)+"px";el.style.textShadow=o.effect==="shadow"?"0 3px 9px #0003":o.effect==="glow"?"0 0 12px currentColor":"";if(o.effect==="outline")el.style.webkitTextStroke="1px currentColor";if(o.type==="image"){const img=document.createElement("img");img.src=o.url;img.style.width=(o.width||180)+"px";el.appendChild(img)}else if(o.type==="shape"){el.style.background=o.color||"#d7a5a4";el.style.borderRadius=o.shape==="circle"?"50%":o.shape==="heart"?"0":"5px";el.textContent=o.shape==="heart"?"♥":o.shape==="star"?"✦":""}else{el.textContent=o.text||"";if(o.type==="text"){el.contentEditable="true";el.spellcheck=false;el.addEventListener("input",()=>{o.text=el.textContent})}}el.addEventListener("pointerdown",e=>startDrag(e,o,el));el.addEventListener("click",e=>{e.stopPropagation();state.selected=o.id;syncProperties();renderCanvas()});canvas.appendChild(el)});renderLayers();syncProperties()}
  function startDrag(e,o,el){if(e.target.isContentEditable)return;e.preventDefault();state.selected=o.id;const rect=$("cardCanvas").getBoundingClientRect(),sx=e.clientX,sy=e.clientY,ox=o.x,oy=o.y;el.setPointerCapture?.(e.pointerId);const move=ev=>{o.x=Math.max(0,Math.min(100,ox+(ev.clientX-sx)/rect.width*100));o.y=Math.max(0,Math.min(100,oy+(ev.clientY-sy)/rect.height*100));el.style.left=o.x+"%";el.style.top=o.y+"%"};const end=()=>{el.removeEventListener("pointermove",move);el.removeEventListener("pointerup",end);renderLayers()};el.addEventListener("pointermove",move);el.addEventListener("pointerup",end);syncProperties()}
  $("cardCanvas").onclick=()=>{state.selected=null;renderCanvas()};
  function selected(){return state.editor?.objects.find(o=>o.id===state.selected)}
  function syncProperties(){const o=selected();$("objectColor").value=o?.color||"#8b5965";$("fontSelect").value=o?.font||"DM Sans";$("fontSize").value=o?.fontSize||28;$("rotation").value=o?.rotation||0;$("effectSelect").value=o?.effect||"none"}
  function updateSelected(key,value){const o=selected();if(!o)return;o[key]=value;renderCanvas()}
  $("objectColor").oninput=e=>updateSelected("color",e.target.value);$("fontSelect").onchange=e=>updateSelected("font",e.target.value);$("fontSize").oninput=e=>updateSelected("fontSize",Number(e.target.value));$("rotation").oninput=e=>updateSelected("rotation",Number(e.target.value));$("effectSelect").onchange=e=>updateSelected("effect",e.target.value);
  $("deleteObjectBtn").onclick=()=>{if(!selected())return;state.editor.objects=state.editor.objects.filter(o=>o.id!==state.selected);state.selected=null;renderCanvas()};
  function renderLayers(){$("layersList").innerHTML=state.editor.objects.length?state.editor.objects.slice().reverse().map(o=>`<button class="layer-item ${o.id===state.selected?"active":""}" data-id="${o.id}">${o.type==="text"?"T":o.type==="image"?"▧":o.type==="sticker"?"✦":"■"} ${escapeHtml(o.text||o.type)}</button>`).join(""):"<small>Belum ada objek</small>";$("layersList").querySelectorAll("button").forEach(b=>b.onclick=()=>{state.selected=b.dataset.id;renderCanvas()})}
  $("saveCardBtn").onclick=async()=>{state.editor.title=$("cardTitleInput").value.trim()||"Untitled";const payload={room_id:state.room.id,user_id:state.user.id,title:state.editor.title,design:{background:state.editor.background,fold:state.editor.fold,objects:state.editor.objects},updated_at:new Date().toISOString()};let result;if(state.editor.id)result=await state.supabase.from("cards").update(payload).eq("id",state.editor.id);else result=await state.supabase.from("cards").insert(payload);if(result.error){toast(result.error.message);return}toast("Kartu berhasil disimpan ♡");await loadCards();$("backToCards").click()};
  $("previewCardBtn").onclick=()=>{const clone=$("cardCanvas").cloneNode(true);clone.className="preview-canvas";clone.querySelectorAll(".canvas-object").forEach(el=>el.classList.remove("selected"));$("previewContent").innerHTML="";$("previewContent").appendChild(clone);$("previewModal").classList.remove("hidden")};
  $("closePreview").onclick=()=>$("previewModal").classList.add("hidden");$("previewModal").querySelector(".modal-backdrop").onclick=()=>$("previewModal").classList.add("hidden");
  $("downloadCardBtn").onclick=async()=>{try{if(!window.html2canvas){await loadScript("https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js")}const canvas=await html2canvas($("cardCanvas"),{backgroundColor:state.editor.background,scale:2,useCORS:true});const a=document.createElement("a");a.download=(state.editor.title||"memory-card").replace(/[^a-z0-9-_]/gi,"-")+".png";a.href=canvas.toDataURL("image/png");a.click()}catch(e){toast("Ekspor gagal. Coba lagi setelah foto selesai dimuat.")}};
  function loadScript(src){return new Promise((resolve,reject)=>{const s=document.createElement("script");s.src=src;s.onload=resolve;s.onerror=reject;document.head.appendChild(s)})}
  document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
  document.querySelectorAll(".tool-tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tool-tab").forEach(x=>x.classList.toggle("active",x===b));$("addTools").classList.toggle("hidden",b.dataset.tool!=="add");$("styleTools").classList.toggle("hidden",b.dataset.tool!=="style")});
  async function loadLetters(){const {data,error}=await state.supabase.from("secret_letters").select("*").eq("room_id",state.room.id).order("unlock_at",{ascending:true});if(error)return;state.letters=data||[];const now=Date.now();$("lettersGrid").innerHTML=state.letters.length?state.letters.map(l=>{const open=new Date(l.unlock_at).getTime()<=now;return `<article class="letter-card"><div class="lock">${open?"✉":"🔒"}</div><h3>${escapeHtml(l.title)}</h3><p>${open?escapeHtml(l.body):"Surat ini terkunci sampai "+new Date(l.unlock_at).toLocaleString("id-ID")}</p><div class="note-meta">${open?"Sudah bisa dibuka":"Pesan dari "+escapeHtml(l.author_name||"seseorang")}</div></article>`}).join(""):'<div class="empty-state">Surat rahasia kalian akan tersimpan di sini.</div>'}
  $("newLetterBtn").onclick=()=>$("letterForm").classList.remove("hidden");
  $("letterForm").onsubmit=async e=>{e.preventDefault();const unlock=new Date($("letterUnlock").value);if(unlock<=new Date()){toast("Pilih waktu di masa depan.");return}const {error}=await state.supabase.from("secret_letters").insert({room_id:state.room.id,user_id:state.user.id,author_name:state.membership.display_name,title:$("letterTitle").value.trim(),body:$("letterBody").value.trim(),unlock_at:unlock.toISOString()});if(error){toast(error.message);return}$("letterForm").reset();$("letterForm").classList.add("hidden");await loadLetters();toast("Surat berhasil dikunci untuk nanti ♡")};
  init();
})();