/* Anime Auction Draft — client app
   Configure SUPABASE_URL and SUPABASE_ANON_KEY below after following README.md. */
const SUPABASE_URL = "https://xeyxlispsgbsxmqwkdyi.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_YYXnIQi8SqkC8BUf_9pRow_N-wK-ia-";
const configured = !SUPABASE_URL.startsWith("YOUR_") && !SUPABASE_ANON_KEY.startsWith("YOUR_");
const db = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

const $ = (id) => document.getElementById(id);
const screens = ["setup-screen","lobby-screen","game-screen","finish-screen"];
let roomCode = null, playerId = null, isHost = false, roomState = null, channel = null;
let selectedCharacter = null, searchResults = [], toastTimer = null, sessionRestoreCancelled = false;
let selectedMode = "anime";
let syncTimer = null, syncInFlight = false;
let botThinking = false;
const SESSION_KEY = "anime-auction-session-v1";

// Curated random pool: Naruto (30), Bleach (29), Saitama, and Levi Ackerman. Jujutsu Kaisen and Demon Slayer are excluded.
const CHARACTER_POOL = [
  ...[
    "Naruto Uzumaki","Sasuke Uchiha","Sakura Haruno","Kakashi Hatake","Itachi Uchiha","Madara Uchiha","Obito Uchiha","Minato Namikaze","Hashirama Senju","Tobirama Senju","Pain (Nagato)","Konan","Jiraiya","Orochimaru","Tsunade","Gaara","Rock Lee","Might Guy","Shikamaru Nara","Hinata Hyuga","Neji Hyuga","Killer B","Kaguya Otsutsuki","Kisame Hoshigaki","Deidara","Sasori","Hidan","Kakuzu","Shisui Uchiha","Kabuto Yakushi"
  ].map(name=>({name,anime:"Naruto"})),
  ...[
    "Ichigo Kurosaki","Sosuke Aizen","Ulquiorra Cifer","Yhwach","Kenpachi Zaraki","Byakuya Kuchiki","Toshiro Hitsugaya","Rukia Kuchiki","Kisuke Urahara","Yoruichi Shihouin","Shunsui Kyoraku","Genryusai Yamamoto","Grimmjow Jaegerjaquez","Coyote Starrk","Baraggan Louisenbairn","Nelliel Tu Odelschwanck","Orihime Inoue","Uryu Ishida","Renji Abarai","Mayuri Kurotsuchi","Gin Ichimaru","Kaname Tosen","Isshin Kurosaki","Retsu Unohana","Jugram Haschwalth","Bambietta Basterbine","Askin Nakk Le Vaar","Gerard Valkyrie","Shinji Hirako"
  ].map(name=>({name,anime:"Bleach"})),
  {name:"Saitama",anime:"One-Punch Man"},
  {name:"Levi Ackerman",anime:"Attack on Titan"}
].filter(character => !/jujutsu|demon slayer|kimetsu/i.test(character.anime));


const SUPERPOWER_POOL = [
  {name:"Сверхскорость",emoji:"⚡",category:"Скорость",description:"Двигается и реагирует невероятно быстро."},
  {name:"Лазерный взгляд",emoji:"🔴",category:"Атака",description:"Выпускает мощные энергетические лучи из глаз."},
  {name:"Полёт",emoji:"🪽",category:"Мобильность",description:"Свободно летает и маневрирует в воздухе."},
  {name:"Неуязвимая броня",emoji:"🛡️",category:"Защита",description:"Тело защищено прочной энергетической бронёй."},
  {name:"Сверхсила",emoji:"💪",category:"Сила",description:"Обладает огромной физической мощью."},
  {name:"Телепортация",emoji:"🌀",category:"Мобильность",description:"Мгновенно перемещается на большие расстояния."},
  {name:"Регенерация",emoji:"💚",category:"Выживание",description:"Очень быстро восстанавливается после повреждений."},
  {name:"Невидимость",emoji:"👻",category:"Скрытность",description:"Может становиться невидимым по желанию."},
  {name:"Чтение мыслей",emoji:"🧠",category:"Разум",description:"Может узнавать мысли других людей."},
  {name:"Управление временем",emoji:"⏳",category:"Контроль",description:"Может замедлять или останавливать время."},
  {name:"Управление огнём",emoji:"🔥",category:"Стихия",description:"Создаёт и контролирует пламя."},
  {name:"Управление льдом",emoji:"❄️",category:"Стихия",description:"Создаёт лёд и замораживает объекты."},
  {name:"Молнии",emoji:"🌩️",category:"Стихия",description:"Генерирует и направляет электрические разряды."},
  {name:"Телекинез",emoji:"🫴",category:"Контроль",description:"Передвигает предметы силой мысли."},
  {name:"Сверхинтеллект",emoji:"🎓",category:"Разум",description:"Молниеносно анализирует и решает сложные задачи."},
  {name:"Бессмертие",emoji:"♾️",category:"Выживание",description:"Не стареет и не умирает естественным путём."},
  {name:"Создание клонов",emoji:"👥",category:"Тактика",description:"Создаёт несколько собственных копий."},
  {name:"Управление гравитацией",emoji:"🌌",category:"Контроль",description:"Меняет силу и направление гравитации."},
  {name:"Сверхчувства",emoji:"👁️",category:"Восприятие",description:"Обладает невероятным зрением, слухом и реакцией."},
  {name:"Водное дыхание",emoji:"🌊",category:"Выживание",description:"Может дышать и свободно двигаться под водой."},
  {name:"Энергетический щит",emoji:"🔰",category:"Защита",description:"Создаёт защитные энергетические барьеры."},
  {name:"Управление растениями",emoji:"🌿",category:"Стихия",description:"Оживляет растения и управляет ими."},
  {name:"Звуковая волна",emoji:"🔊",category:"Атака",description:"Создаёт мощные звуковые импульсы."},
  {name:"Изменение размера",emoji:"📏",category:"Тело",description:"Может становиться огромным или крошечным."},
  {name:"Эластичное тело",emoji:"🧬",category:"Тело",description:"Растягивает и меняет форму своего тела."},
  {name:"Порталы",emoji:"🚪",category:"Мобильность",description:"Открывает проходы между разными местами."},
  {name:"Контроль над металлом",emoji:"⚙️",category:"Контроль",description:"Притягивает, сгибает и перемещает металл."},
  {name:"Ядовитое касание",emoji:"☠️",category:"Атака",description:"Может выделять сильный яд при прикосновении."},
  {name:"Адаптация",emoji:"🧩",category:"Выживание",description:"Постепенно приспосабливается к любой среде."},
  {name:"Копирование способностей",emoji:"🪞",category:"Особая",description:"Временно повторяет способность другого."},
  {name:"Управление погодой",emoji:"🌪️",category:"Стихия",description:"Вызывает ветер, штормы и грозы."},
  {name:"Сверхпрыжок",emoji:"🦘",category:"Мобильность",description:"Прыгает на огромные расстояния и высоту."}
];
function getSuperpower(name){ return SUPERPOWER_POOL.find(x=>x.name===name) || {name,emoji:"✨",category:"Способность",description:"Особая способность супергероя."}; }

function pickRandomCharacter(){
  const pool = roomState?.mode === "superhero" ? SUPERPOWER_POOL.map(x=>({name:x.name,anime:"Superhero ability"})) : CHARACTER_POOL;
  const used = new Set((roomState?.usedCharacters || []).map(x=>`${x.anime}::${x.name}`));
  const available = pool.filter(c=>!used.has(`${c.anime}::${c.name}`));
  if(!available.length) return null;
  return available[Math.floor(Math.random()*available.length)];
}

const IMAGE_NAME_ALIASES = {
  "Kaname Tosen": ["Kaname Tousen", "Tousen Kaname", "Kaname Tōsen"]
};
function normalizeCharacterName(value){
  return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
}
function getCustomCharacterImage(character){
  const customImages = {
    "Kaname Tosen": "kaname-tosen.webp",
    "Sosuke Aizen": "sosuke-aizen.webp",
    "Kenpachi Zaraki": "kenpachi-zaraki.jpeg"
  };
  const filename = character?.anime === "Bleach" ? (customImages[character.name] || "") : "";
  // GitHub Pages serves this project from a repository subpath. Use an absolute
  // URL so both the host and guest resolve the same image regardless of route.
  return filename ? `${window.location.origin}/anime-auction./${filename}` : "";
}
async function getCharacterImage(character){
  // User-supplied portraits take priority over external image services.
  const customImage = getCustomCharacterImage(character);
  if(customImage) return customImage;
  // Versioned key intentionally invalidates older potentially mismatched cached portraits.
  const cacheKey="anime-auction-image-v4:"+character.anime+":"+character.name;
  try{ const cached=localStorage.getItem(cacheKey); if(cached) return cached; }catch(e){}
  const aliases=[character.name,...(IMAGE_NAME_ALIASES[character.name]||[])];
  const wanted=new Set(aliases.map(normalizeCharacterName));
  // Accept an image only when the returned character name exactly matches this character or a known alias.
  for(const searchName of aliases){
    try{
      const query=`query ($search: String) { Character(search: $search) { name { full } image { large } } }`;
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),7000);
      try{
        const res=await fetch("https://graphql.anilist.co",{
          method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},
          body:JSON.stringify({query,variables:{search:searchName}}),signal:controller.signal
        });
        if(res.ok){
          const json=await res.json();
          const returnedName=json?.data?.Character?.name?.full||"";
          const image=json?.data?.Character?.image?.large||"";
          if(image && wanted.has(normalizeCharacterName(returnedName))){try{localStorage.setItem(cacheKey,image);}catch(e){} return image;}
        }
      }finally{clearTimeout(timer);}
    }catch(e){ console.warn("AniList exact image lookup failed",e); }
  }
  for(const searchName of aliases){
    try{
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),7000);
      try{
        const url=`https://api.jikan.moe/v4/characters?q=${encodeURIComponent(searchName)}&limit=10`;
        const res=await fetch(url,{signal:controller.signal});
        if(res.ok){
          const json=await res.json();
          const rows=json?.data||[];
          const exact=rows.find(x=>wanted.has(normalizeCharacterName(x.name)));
          const image=exact?.images?.webp?.image_url||exact?.images?.jpg?.image_url||"";
          if(image){try{localStorage.setItem(cacheKey,image);}catch(e){} return image;}
        }
      }finally{clearTimeout(timer);}
    }catch(e){ console.warn("Jikan exact image lookup failed",e); }
  }
  // Better to show the placeholder than display artwork belonging to a different character.
  return "";
}

function saveSession(){ if(roomCode && playerId) localStorage.setItem(SESSION_KEY, JSON.stringify({roomCode,playerId,isHost})); }
function clearSession(){ localStorage.removeItem(SESSION_KEY); if(syncTimer){clearInterval(syncTimer);syncTimer=null;} roomCode=null; playerId=null; isHost=false; roomState=null; if(channel && db) db.removeChannel(channel); channel=null; }

// Realtime is the fast path; polling is a fallback for phones/browsers that miss events.
function startRoomPolling(){
  if(syncTimer) clearInterval(syncTimer);
  syncTimer=setInterval(async()=>{
    if(!db || !roomCode || syncInFlight) return;
    syncInFlight=true;
    try{
      const {data,error}=await db.from("draft_rooms").select("state").eq("code",roomCode).maybeSingle();
      if(!error && data && data.state && JSON.stringify(data.state)!==JSON.stringify(roomState)){
        roomState=data.state;
        render();
      }
    }catch(e){ console.warn("Room sync check failed",e); }
    finally{ syncInFlight=false; }
  },2000);
}

function showScreen(id){ screens.forEach(s => $(s).classList.toggle("hidden",s!==id)); }
function message(id,text){ $(id).textContent=text||""; }
function toast(text){ const t=$("toast");t.textContent=text;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2300); }
function makeCode(){ return Math.random().toString(36).slice(2,8).toUpperCase(); }
function me(){ return roomState?.players?.find(p=>p.id===playerId); }
function opponent(){ return roomState?.players?.find(p=>p.id!==playerId); }
function escapeHtml(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function playerLabel(id){return roomState?.players?.find(p=>p.id===id)?.name || "—";}
function isBotGame(){ return !!roomState?.botGame; }
function botPlayerId(){ return roomState?.players?.find(p=>p.isBot)?.id || "bot"; }
function slotsLeft(p){return Math.max(0,5-(p?.team?.length||0));}
function canBid(){return roomState?.status==="auction" && roomState.currentTurnId===playerId && slotsLeft(me())>0 && me().budget>0;}

function initialState(hostId,hostName,mode="anime"){
  return {mode,status:"waiting",hostId,players:[{id:hostId,name:hostName,budget:20,team:[]}],currentCharacter:null,currentBid:0,highestBidderId:null,currentTurnId:null,passCount:0,round:0,lastResult:null};
}
async function playAgainstBot(){
  const name=$("player-name").value.trim()||"Игрок";
  clearSession();
  playerId=crypto.randomUUID(); isHost=true; roomCode="BOT";
  const botId="bot-"+crypto.randomUUID();
  roomState={...initialState(playerId,name,selectedMode),botGame:true,players:[
    {id:playerId,name,budget:20,team:[]},
    {id:botId,name:"🤖 Бот",budget:20,team:[],isBot:true}
  ]};
  sessionStorage.setItem("anime-auction-bot-game","1");
  render();
  await startDraft();
}

async function createRoom(){
  if(!configured){message("setup-message","Сначала подключи Supabase по инструкции в README.md.");return;}
  const name=$("player-name").value.trim()||"Player 1";
  playerId=crypto.randomUUID();isHost=true;roomCode=makeCode();
  const state=initialState(playerId,name,selectedMode);
  const {error}=await db.from("draft_rooms").insert({code:roomCode,state});
  if(error){message("setup-message","Не удалось создать комнату: "+error.message);return;}
  await enterRoom();
}
async function joinRoom(){
  if(!configured){message("setup-message","Сначала подключи Supabase по инструкции в README.md.");return;}
  const code=$("room-code").value.trim().toUpperCase();
  if(code.length!==6){message("setup-message","Введи шестизначный код комнаты.");return;}
  const {data,error}=await db.from("draft_rooms").select("*").eq("code",code).maybeSingle();
  if(error||!data){message("setup-message","Комната не найдена. Проверь код.");return;}
  if(data.state.players.length>=2){message("setup-message","В этой комнате уже два игрока.");return;}
  if(data.state.status!=="waiting"){message("setup-message","Эта игра уже началась.");return;}
  playerId=crypto.randomUUID();isHost=false;roomCode=code;
  const state={...data.state,players:[...data.state.players,{id:playerId,name:$("player-name").value.trim()||"Player 2",budget:20,team:[]}],status:"waiting"};
  const {error:updateError}=await db.from("draft_rooms").update({state}).eq("code",code);
  if(updateError){message("setup-message","Не удалось войти: "+updateError.message);return;}
  roomState=state;saveSession();await enterRoom();
}
async function enterRoom(){
  const {data,error}=await db.from("draft_rooms").select("*").eq("code",roomCode).single();
  if(error){toast("Не удалось загрузить комнату");return;}
  roomState=data.state;
  saveSession();
  if(channel) await db.removeChannel(channel);
  channel=db.channel("draft-"+roomCode).on("postgres_changes",{event:"UPDATE",schema:"public",table:"draft_rooms",filter:`code=eq.${roomCode}`},payload=>{
    roomState=payload.new.state;render();
  }).subscribe();
  startRoomPolling();
  render();
}
function render(){
  if(!roomState)return;
  $("lobby-code").textContent=roomCode||"------";$("game-code").textContent=roomCode||"------";
  if(roomState.status==="waiting"){
    showScreen("lobby-screen");
    $("lobby-mode").textContent=roomState.mode==="superhero"?"🦸 Superhero Draft":"⚔️ Anime Draft";
    $("lobby-player-one").textContent=roomState.players[0]?.name||"Player 1";
    $("lobby-player-two").textContent=roomState.players[1]?.name||"Ожидаем друга…";
    $("lobby-player-two-sub").textContent=roomState.players[1]?"Подключён":"Отправь ему код комнаты";
    $("guest-status").textContent=roomState.players[1]?"READY":"WAITING";
    $("start-draft").disabled=!(isHost&&roomState.players.length===2);
    return;
  }
  if(roomState.status==="finished"){renderFinal();return;}
  showScreen("game-screen");renderGame();
}
function renderGame(){
  const round=roomState.round||1;
  const isHero=roomState.mode==="superhero";
  $("game-mode-eyebrow").textContent=isHero?"SUPERHERO AUCTION":"LIVE ANIME AUCTION";
  $("game-mode-caption").textContent=isHero?"🦸 Создай своего супергероя":"⚔️ Anime Draft";
  $("teams-heading-title").textContent=isHero?"Способности героев":"Команды";
  $("round-title").textContent=`Раунд ${round}`;
  $("score-strip").innerHTML=roomState.players.map(p=>`<div class="score-card ${p.id===roomState.currentTurnId?"active":""}"><div class="score-top"><span>${escapeHtml(p.name)}</span><span>${p.team.length}/5</span></div><div class="score-money">$${p.budget}</div><div class="score-meta">${slotsLeft(p)} слота · ${p.id===playerId?"ТЫ":(p.isBot?"БОТ":"СОПЕРНИК")}</div></div>`).join("");
  $("current-bid").textContent="$"+(roomState.currentBid||0);
  $("highest-bidder").textContent=playerLabel(roomState.highestBidderId);
  $("auction-status").textContent=roomState.status==="auction"?"ТОРГИ ИДУТ":"АУКЦИОН ЗАВЕРШЁН";
  const c=roomState.currentCharacter;
  $("character-card").className="character-card"+(c?"":" empty-character");
  if(c && isHero){
    const power=getSuperpower(c.name);
    $("character-card").innerHTML=`<div class="power-card-art"><span>${power.emoji}</span><small>${escapeHtml(power.category)}</small></div><div class="power-card-copy"><h3>${escapeHtml(power.name)}</h3><p>${escapeHtml(power.description)}</p></div>`;
  }else{
    $("character-card").innerHTML=c?`<img src="${escapeHtml(c.image||"")}" alt="${escapeHtml(c.name)}" onerror="this.style.display='none'"><div class="character-info"><h3>${escapeHtml(c.name)}</h3><p>${escapeHtml(c.anime||"Anime character")}</p></div>`:`<div class="character-placeholder">✦</div><h3>Выбираем персонажа…</h3><p>Следующий персонаж будет выбран случайно.</p>`;
  }
  const myTurn=roomState.currentTurnId===playerId;
  $("turn-notice").textContent=roomState.status==="auction"?(myTurn?"ТВОЙ ХОД — ПОВЫШАЙ СТАВКУ ИЛИ PASS":(roomState.players.find(p=>p.id===roomState.currentTurnId)?.isBot?"🤖 Бот думает над ставкой…":`Ход игрока ${playerLabel(roomState.currentTurnId)}`)):(roomState.status==="between"?"Аукцион завершён. Ждём следующего персонажа.":"");
  $("bid-controls").classList.toggle("hidden",roomState.status!=="auction"||!myTurn);
  $("host-next").classList.toggle("hidden",!(isHost&&roomState.status==="between"));
  $("free-pick-btn").classList.toggle("hidden",!(myTurn&&roomState.status==="auction"&&me()?.budget===0));
  document.querySelectorAll(".bid-btn").forEach(b=>b.disabled=!canBid()||(me().budget<(roomState.currentBid+Number(b.dataset.step))));
  $("pass-btn").disabled=!myTurn||roomState.status!=="auction";
  $("team-grid").innerHTML=roomState.players.map(p=>`<div class="team-card"><h4><span>${escapeHtml(p.name)}</span><span>${p.team.length}/5</span></h4>${p.team.map(x=>{const power=isHero?getSuperpower(x.name):null;return `<div class="team-slot">${isHero?`<span class="mini-power-icon">${power.emoji}</span>`:(x.image?`<img src="${escapeHtml(x.image)}" alt="">`:"")}<div><b>${escapeHtml(x.name)}</b><small>${isHero?escapeHtml(power.category)+" · ":"Куплен за "}$${x.price}</small></div></div>`;}).join("")}${Array.from({length:slotsLeft(p)},()=>'<div class="slot-empty">＋ Свободный слот</div>').join("")}</div>`).join("");
  if(roomState.status==="between"){
    $("between-title").textContent=roomState.lastResult?`${roomState.lastResult.name} — ${roomState.lastResult.winnerName}`:"Первый раунд готов";
    $("between-subtitle").textContent="Нажми кнопку, чтобы случайно открыть следующего персонажа.";
    $("next-character").textContent=roomState.round===0?"Открыть первого персонажа →":"Следующий случайный персонаж →";
  }
}
function renderFinal(){
  showScreen("finish-screen");
  const isHero=roomState.mode==="superhero";
  $("finish-title").textContent=isHero?"Ваши супергерои готовы!":"Теперь время битвы";
  $("finish-main-title").innerHTML=isHero?"Герои<br><span>созданы.</span>":"Команды<br><span>собраны.</span>";
  $("finish-description").textContent=isHero?"Посмотрите, какие способности вы собрали. А кто круче — решайте сами!":"Сравните команды и решите сами, чей состав круче.";
  $("final-teams").innerHTML=roomState.players.map(p=>{
    const body=isHero?`<div class="hero-final-art"><div class="hero-manikin"><svg viewBox="0 0 120 180" role="img" aria-label="Манекен супергероя"><circle cx="60" cy="25" r="17"/><path d="M42 48 Q60 39 78 48 L88 95 L77 101 L73 78 L79 145 L66 145 L60 105 L54 145 L41 145 L47 78 L42 101 L31 95 Z"/><path d="M43 52 L23 91 L32 97 L49 70 M77 52 L97 91 L88 97 L71 70" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round"/><path d="M45 145 L38 173 L51 173 L60 145 L69 173 L82 173 L75 145"/></svg></div><div class="hero-power-cloud">${p.team.map(x=>`<span title="${escapeHtml(x.name)}">${getSuperpower(x.name).emoji}</span>`).join("")}</div></div><div class="hero-power-list">${p.team.map(x=>{const power=getSuperpower(x.name);return `<div class="hero-power-row"><span>${power.emoji}</span><div><b>${escapeHtml(x.name)}</b><small>${escapeHtml(power.description)}</small></div><strong>$${x.price}</strong></div>`;}).join("")}</div>`:p.team.map(x=>`<div class="team-slot">${x.image?`<img src="${escapeHtml(x.image)}" alt="">`:""}<div><b>${escapeHtml(x.name)}</b><small>$${x.price}</small></div></div>`).join("");
    return `<div class="final-team ${isHero?"hero-final-team":""}"><h3>${escapeHtml(p.name)} · ${p.team.length}/5 · остаток $${p.budget}</h3>${body}</div>`;
  }).join("");
}
async function updateState(state){
  if(isBotGame()){ roomState=state; render(); return true; }
  const {error}=await db.from("draft_rooms").update({state,updated_at:new Date().toISOString()}).eq("code",roomCode);
  if(error){toast("Ошибка синхронизации: "+error.message);return false;}
  roomState=state;
  render();
  return true;
}
async function action(actionName,amount=null,character=null){
  if(isBotGame()) return localBotGameAction(playerId,actionName,amount,character);
  if(!db||!roomCode)return false;
  const {data,error}=await db.rpc("draft_action",{p_code:roomCode,p_player_id:playerId,p_action:actionName,p_amount:amount,p_character:character});
  if(error){toast(error.message);return false;}
  roomState=data;
  render();
  return true;
}
async function localBotGameAction(actorId,actionName,amount=null,character=null){
  const s={...roomState,players:roomState.players.map(p=>({...p,team:[...(p.team||[])]})),usedCharacters:[...(roomState.usedCharacters||[])]};
  const idx=s.players.findIndex(p=>p.id===actorId), other=idx===0?1:0;
  if(idx<0) return false;
  const p=s.players[idx];
  if(actionName==="start"||actionName==="next"){
    if(!character || s.status!=="between") return false;
    s.usedCharacters.push({name:character.name,anime:character.anime});
    s.status="auction";s.currentCharacter=character;s.currentBid=0;s.highestBidderId=null;s.currentTurnId=s.hostId;s.passCount=0;s.round=(s.round||0)+1;
  }else if(actionName==="bid"){
    if(s.status!=="auction"||s.currentTurnId!==actorId||amount<=s.currentBid||amount>p.budget||p.team.length>=5)return false;
    s.currentBid=amount;s.highestBidderId=actorId;s.currentTurnId=s.players[other].id;s.passCount=0;
  }else if(actionName==="pass"){
    if(s.status!=="auction"||s.currentTurnId!==actorId)return false;
    if(s.highestBidderId){
      const winner=s.players.find(x=>x.id===s.highestBidderId);
      winner.team.push({...s.currentCharacter,price:s.currentBid});winner.budget-=s.currentBid;
      s.status="between";s.lastResult={name:s.currentCharacter.name,winnerName:winner.name,price:s.currentBid};s.currentTurnId=null;
    }else if(s.passCount>=1){
      s.status="between";s.lastResult={name:s.currentCharacter.name,winnerName:"Никто",price:0};s.currentTurnId=null;
    }else{s.passCount=1;s.currentTurnId=s.players[other].id;}
  }else if(actionName==="free"){
    if(s.status!=="auction"||s.currentTurnId!==actorId||p.budget!==0||p.team.length>=5)return false;
    p.team.push({...s.currentCharacter,price:0});s.status="between";s.lastResult={name:s.currentCharacter.name,winnerName:p.name,price:0};s.currentTurnId=null;
  }
  if(s.status==="between"&&s.players.every(x=>x.team.length>=5))s.status="finished";
  roomState=s;render();
  if(s.status==="auction"&&s.currentTurnId===botPlayerId()) scheduleBotTurn();
  return true;
}
function scheduleBotTurn(){
  if(botThinking||!isBotGame())return;
  botThinking=true;
  setTimeout(async()=>{
    try{
      if(!isBotGame()||roomState?.status!=="auction"||roomState.currentTurnId!==botPlayerId())return;
      const bot=roomState.players.find(p=>p.isBot); if(!bot)return;
      const current=roomState.currentBid||0, maxAffordable=bot.budget;
      // The bot varies its appetite: sometimes folds early, sometimes competes for a card.
      const willingness=Math.random();
      const maxBid=Math.min(maxAffordable, willingness<.22?current: willingness<.62?Math.min(7,bot.budget):bot.budget);
      const increments=[1,2,5].filter(n=>current+n<=maxBid);
      if(increments.length&&bot.team.length<5&&Math.random()<(current===0?.72:.58)){
        const step=increments[Math.floor(Math.random()*increments.length)];
        await localBotGameAction(bot.id,"bid",current+step);
      }else{
        await localBotGameAction(bot.id,"pass");
      }
    }finally{botThinking=false;}
  },650+Math.random()*850);
}

async function startDraft(){
  if(!isHost || roomState?.players?.length!==2){ toast("Сначала дождись второго игрока."); return; }
  if(roomState.status!=="waiting"){ toast("Драфт уже запущен."); return; }
  const nextState={...roomState,status:"between",currentCharacter:null,currentBid:0,highestBidderId:null,currentTurnId:null,passCount:0,round:0,usedCharacters:[]};
  $("start-draft").disabled=true;
  const saved=await updateState(nextState);
  if(!saved){ $("start-draft").disabled=false; return; }
  toast("Драфт начался! Первый персонаж уже выбирается.");
  await nextCharacter();
}

async function nextCharacter(){
  if(!isHost || !roomState || roomState.status!=="between") return;
  if(roomState.players.every(p=>(p.team||[]).length>=5)){
    const finished={...roomState,status:"finished"};
    await updateState(finished);
    return;
  }
  const picked=pickRandomCharacter();
  if(!picked){ toast("Персонажи в этом пуле закончились."); return; }
  const button=$("next-character");
  button.disabled=true;
  button.textContent="Выбираем персонажа…";
  // Start the round immediately; artwork is optional and must never block the auction.
  const isHero=roomState.mode==="superhero";
  // Put local artwork into the round state immediately (no async lookup needed).
  const character={...picked,image:getCustomCharacterImage(picked)};
  const started=await action(roomState.round===0?"start":"next",null,character);
  if(started && !isHero){
    const roomAtRequest=roomCode;
    const roundAtRequest=roomState.round;
    getCharacterImage(picked).then(async imageUrl=>{
      // Keep artwork even if the bot (or the other player) finishes the auction
      // before an external image service responds. The card may already be in a team.
      if(!imageUrl || roomCode!==roomAtRequest || !roomState) return;
      const latest=roomState;
      const sameCharacter=(x)=>x && x.name===picked.name && x.anime===picked.anime;
      const currentMatches=sameCharacter(latest.currentCharacter);
      const teamHasCharacter=latest.players.some(p=>(p.team||[]).some(sameCharacter));
      if(!currentMatches && !teamHasCharacter) return;
      const patched={
        ...latest,
        currentCharacter: currentMatches ? {...latest.currentCharacter,image:imageUrl} : latest.currentCharacter,
        players: latest.players.map(p=>({...p,team:(p.team||[]).map(item=>sameCharacter(item)?{...item,image:imageUrl}:item)}))
      };
      if(isBotGame()){
        roomState=patched;
        render();
        return;
      }
      const {error}=await db.from("draft_rooms").update({state:patched,updated_at:new Date().toISOString()}).eq("code",roomAtRequest);
      if(!error && roomCode===roomAtRequest){ roomState=patched; render(); }
      else if(error) console.warn("Could not save character artwork",error);
    }).catch(error=>console.warn("Character artwork load failed",error));
  }
  button.disabled=false;
  button.textContent="Следующий случайный персонаж →";
}

function leaveRoom(){
  sessionRestoreCancelled = true;
  if(isBotGame()) sessionStorage.removeItem("anime-auction-bot-game");
  // Leave this browser session without changing the other player's game state.
  // The room remains in Supabase; the player can create or join another room.
  clearSession();
  selectedCharacter=null;
  searchResults=[];
  showScreen("setup-screen");
  message("setup-message", "Ты вышел из комнаты. Можешь создать новую или присоединиться по коду.");
  $("room-code").value="";
  toast("Ты вышел из комнаты");
}

async function restoreSession(){
  let saved;
  try { saved=JSON.parse(localStorage.getItem(SESSION_KEY)||"null"); } catch(e) { saved=null; }
  if(!saved?.roomCode || !saved?.playerId || !db) return;
  roomCode=saved.roomCode; playerId=saved.playerId; isHost=!!saved.isHost;
  const {data,error}=await db.from("draft_rooms").select("state").eq("code",roomCode).maybeSingle();
  if(error || !data){ clearSession(); return; }
  if(sessionRestoreCancelled || localStorage.getItem(SESSION_KEY)!==JSON.stringify(saved)) return;
  if(!(data.state.players||[]).some(p=>p.id===playerId)){ clearSession(); showScreen("setup-screen"); return; }
  roomState=data.state;
  saveSession();
  channel=db.channel("draft-"+roomCode).on("postgres_changes",{event:"UPDATE",schema:"public",table:"draft_rooms",filter:`code=eq.${roomCode}`},payload=>{ roomState=payload.new.state; render(); }).subscribe();
  startRoomPolling();
  render();
}

window.selectDraftMode = function(button){
  if(!button || !button.dataset.mode) return;
  selectedMode=button.dataset.mode;
  document.querySelectorAll(".mode-option").forEach(option=>{
    const active=option===button;
    option.classList.toggle("selected",active);
    option.setAttribute("aria-pressed",active?"true":"false");
  });
};
// Inline button handlers are used for reliable taps in mobile Safari; delegated handlers remain as fallback.
$("mode-picker").addEventListener("click",event=>{
  const button=event.target.closest("button.mode-option");
  if(button) selectDraftMode(button);
});
$("mode-picker").addEventListener("keydown",event=>{
  if(event.key!=="Enter" && event.key!==" ") return;
  const button=event.target.closest("button.mode-option");
  if(button){event.preventDefault();selectDraftMode(button);}
});
$("create-room").addEventListener("click",createRoom);
$("play-bot").addEventListener("click",playAgainstBot);
$("join-room").addEventListener("click",joinRoom);
$("room-code").addEventListener("input",e=>e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,""));
$("leave-room").addEventListener("click",leaveRoom);
$("leave-game-room").addEventListener("click",leaveRoom);
$("copy-code").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(roomCode);toast("Код скопирован: "+roomCode);}catch(e){toast("Код комнаты: "+roomCode);}});
$("start-draft").addEventListener("click",startDraft);
$("next-character").addEventListener("click",nextCharacter);
document.querySelectorAll(".bid-btn").forEach(b=>b.addEventListener("click",()=>action("bid",(roomState.currentBid||0)+Number(b.dataset.step))));
$("pass-btn").addEventListener("click",()=>action("pass"));
$("free-pick-btn").addEventListener("click",()=>action("free"));
$("new-room").addEventListener("click",()=>{clearSession();location.reload();});

if(!configured){$("setup-message").textContent="Демо-проект подготовлен. Для создания онлайн-комнат добавь ключи Supabase в app.js — см. README.md.";}

restoreSession().catch(err=>{ console.error("Session restore failed",err); toast("Не удалось восстановить комнату. Обнови страницу."); });
