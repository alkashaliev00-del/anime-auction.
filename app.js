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
const SESSION_KEY = "anime-auction-session-v1";
function saveSession(){ if(roomCode && playerId) localStorage.setItem(SESSION_KEY, JSON.stringify({roomCode,playerId,isHost})); }
function clearSession(){ localStorage.removeItem(SESSION_KEY); roomCode=null; playerId=null; isHost=false; roomState=null; if(channel) db.removeChannel(channel); channel=null; }

function showScreen(id){ screens.forEach(s => $(s).classList.toggle("hidden",s!==id)); }
function message(id,text){ $(id).textContent=text||""; }
function toast(text){ const t=$("toast");t.textContent=text;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2300); }
function makeCode(){ return Math.random().toString(36).slice(2,8).toUpperCase(); }
function me(){ return roomState?.players?.find(p=>p.id===playerId); }
function opponent(){ return roomState?.players?.find(p=>p.id!==playerId); }
function escapeHtml(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function playerLabel(id){return roomState?.players?.find(p=>p.id===id)?.name || "—";}
function slotsLeft(p){return Math.max(0,5-(p?.team?.length||0));}
function canBid(){return roomState?.status==="auction" && roomState.currentTurnId===playerId && slotsLeft(me())>0 && me().budget>0;}

function initialState(hostId,hostName){
  return {status:"waiting",hostId,players:[{id:hostId,name:hostName,budget:20,team:[]}],currentCharacter:null,currentBid:0,highestBidderId:null,currentTurnId:null,passCount:0,round:0,lastResult:null};
}
async function createRoom(){
  if(!configured){message("setup-message","Сначала подключи Supabase по инструкции в README.md.");return;}
  const name=$("player-name").value.trim()||"Player 1";
  playerId=crypto.randomUUID();isHost=true;roomCode=makeCode();
  const state=initialState(playerId,name);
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
  render();
}
function render(){
  if(!roomState)return;
  $("lobby-code").textContent=roomCode||"------";$("game-code").textContent=roomCode||"------";
  if(roomState.status==="waiting"){
    showScreen("lobby-screen");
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
  $("round-title").textContent=`Раунд ${round}`;
  $("score-strip").innerHTML=roomState.players.map(p=>`<div class="score-card ${p.id===roomState.currentTurnId?"active":""}"><div class="score-top"><span>${escapeHtml(p.name)}</span><span>${p.team.length}/5</span></div><div class="score-money">$${p.budget}</div><div class="score-meta">${slotsLeft(p)} слота · ${p.id===playerId?"ТЫ":"СОПЕРНИК"}</div></div>`).join("");
  $("current-bid").textContent="$"+(roomState.currentBid||0);
  $("highest-bidder").textContent=playerLabel(roomState.highestBidderId);
  $("auction-status").textContent=roomState.status==="auction"?"ТОРГИ ИДУТ":"АУКЦИОН ЗАВЕРШЁН";
  const c=roomState.currentCharacter;
  $("character-card").className="character-card"+(c?"":" empty-character");
  $("character-card").innerHTML=c?`<img src="${escapeHtml(c.image||"")}" alt="${escapeHtml(c.name)}" onerror="this.style.display='none'"><div class="character-info"><h3>${escapeHtml(c.name)}</h3><p>${escapeHtml(c.anime||"Anime character")}</p></div>`:`<div class="character-placeholder">✦</div><h3>Выбираем персонажа…</h3><p>Создатель комнаты выбирает следующего участника аукциона.</p>`;
  const myTurn=roomState.currentTurnId===playerId;
  $("turn-notice").textContent=roomState.status==="auction"?(myTurn?"ТВОЙ ХОД — ПОВЫШАЙ СТАВКУ ИЛИ PASS":`Ход игрока ${playerLabel(roomState.currentTurnId)}`):(roomState.status==="between"?"Аукцион завершён. Ждём следующего персонажа.":"");
  $("bid-controls").classList.toggle("hidden",roomState.status!=="auction"||!myTurn);
  $("host-next").classList.toggle("hidden",!(isHost&&roomState.status==="between"));
  $("free-pick-btn").classList.toggle("hidden",!(myTurn&&roomState.status==="auction"&&me()?.budget===0));
  document.querySelectorAll(".bid-btn").forEach(b=>b.disabled=!canBid()||(me().budget<(roomState.currentBid+Number(b.dataset.step))));
  $("pass-btn").disabled=!myTurn||roomState.status!=="auction";
  $("team-grid").innerHTML=roomState.players.map(p=>`<div class="team-card"><h4><span>${escapeHtml(p.name)}</span><span>${p.team.length}/5</span></h4>${p.team.map(x=>`<div class="team-slot">${x.image?`<img src="${escapeHtml(x.image)}" alt="">`:""}<div><b>${escapeHtml(x.name)}</b><small>Куплен за $${x.price}</small></div></div>`).join("")}${Array.from({length:slotsLeft(p)},()=>'<div class="slot-empty">＋ Свободный слот</div>').join("")}</div>`).join("");
  if(roomState.status==="between"){
    $("between-title").textContent=roomState.lastResult?`${roomState.lastResult.name} — ${roomState.lastResult.winnerName}`:"Аукцион завершён";
    $("between-subtitle").textContent="Найди следующего персонажа для торгов.";
  }
}
function renderFinal(){
  showScreen("finish-screen");
  $("final-teams").innerHTML=roomState.players.map(p=>`<div class="final-team"><h3>${escapeHtml(p.name)} · ${p.team.length}/5 · остаток $${p.budget}</h3>${p.team.map(x=>`<div class="team-slot">${x.image?`<img src="${escapeHtml(x.image)}" alt="">`:""}<div><b>${escapeHtml(x.name)}</b><small>$${x.price}</small></div></div>`).join("")}</div>`).join("");
}
async function updateState(state){
  const {error}=await db.from("draft_rooms").update({state,updated_at:new Date().toISOString()}).eq("code",roomCode);
  if(error){toast("Ошибка синхронизации: "+error.message);return false;}
  roomState=state;
  render();
  return true;
}
async function action(actionName,amount=null,character=null){
  if(!db||!roomCode)return;
  const {data,error}=await db.rpc("draft_action",{p_code:roomCode,p_player_id:playerId,p_action:actionName,p_amount:amount,p_character:character});
  if(error){toast(error.message);return;}
  roomState=data;render();
}
async function startDraft(){
  if(!isHost || roomState?.players?.length!==2){ toast("Сначала дождись второго игрока."); return; }
  if(roomState.status!=="waiting"){ toast("Драфт уже запущен."); return; }

  // Publish the transition to Supabase so BOTH players leave the lobby.
  const nextState={...roomState,status:"between",currentCharacter:null,currentBid:0,highestBidderId:null,currentTurnId:null,passCount:0,round:0};
  $("start-draft").disabled=true;
  const saved=await updateState(nextState);
  if(!saved){ $("start-draft").disabled=false; return; }

  selectedCharacter=null;
  $("host-next").classList.remove("hidden");
  $("between-title").textContent="Выбери первого персонажа";
  $("between-subtitle").textContent="Найди героя из любого аниме, затем нажми «Следующий аукцион».";
  $("next-character").disabled=true;
  searchCharacters("Ichigo").catch(err=>{
    console.error(err);
    $("search-results").innerHTML='<div class="message">Поиск временно недоступен. Введи имя персонажа и нажми «Найти».</div>';
  });
}
async function searchCharacters(query){
  if(!query.trim())return;
  $("search-results").innerHTML='<div class="message">Ищем персонажей…</div>';
  try{
    const res=await fetch(`https://api.jikan.moe/v4/characters?q=${encodeURIComponent(query)}&limit=10`);
    const json=await res.json();searchResults=(json.data||[]).map(x=>({id:x.mal_id,name:x.name,anime:(x.nicknames||[]).slice(0,2).join(", ")||"Anime character",image:x.images?.webp?.image_url||x.images?.jpg?.image_url||""}));
    $("search-results").innerHTML=searchResults.length?searchResults.map((c,i)=>`<button class="search-result" data-index="${i}">${c.image?`<img src="${escapeHtml(c.image)}" alt="">`:""}<span><b>${escapeHtml(c.name)}</b><small>${escapeHtml(c.anime)}</small></span></button>`).join(""):'<div class="message">Ничего не найдено. Попробуй другое написание.</div>';
    document.querySelectorAll(".search-result").forEach(b=>b.addEventListener("click",()=>{selectedCharacter=searchResults[Number(b.dataset.index)];document.querySelectorAll(".search-result").forEach(x=>x.classList.remove("selected"));b.classList.add("selected");$("next-character").disabled=false;}));
  }catch(e){$("search-results").innerHTML='<div class="message">Не удалось загрузить поиск. Проверь интернет и попробуй ещё раз.</div>';}
}
async function nextCharacter(){
  if(!selectedCharacter)return;
  await action(roomState.round===0?"start":"next",null,selectedCharacter);
  selectedCharacter=null;$("next-character").disabled=true;$("search-results").innerHTML="";
}
function leaveRoom(){
  sessionRestoreCancelled = true;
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
  roomState=data.state;
  channel=db.channel("draft-"+roomCode).on("postgres_changes",{event:"UPDATE",schema:"public",table:"draft_rooms",filter:`code=eq.${roomCode}`},payload=>{ roomState=payload.new.state; render(); }).subscribe();
  render();
}

$("create-room").addEventListener("click",createRoom);
$("join-room").addEventListener("click",joinRoom);
$("room-code").addEventListener("input",e=>e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,""));
$("leave-room").addEventListener("click",leaveRoom);
$("leave-game-room").addEventListener("click",leaveRoom);
$("copy-code").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(roomCode);toast("Код скопирован: "+roomCode);}catch(e){toast("Код комнаты: "+roomCode);}});
$("start-draft").addEventListener("click",startDraft);
$("search-character").addEventListener("click",()=>searchCharacters($("character-search").value));
$("character-search").addEventListener("keydown",e=>{if(e.key==="Enter")searchCharacters(e.target.value);});
$("next-character").addEventListener("click",nextCharacter);
document.querySelectorAll(".bid-btn").forEach(b=>b.addEventListener("click",()=>action("bid",(roomState.currentBid||0)+Number(b.dataset.step))));
$("pass-btn").addEventListener("click",()=>action("pass"));
$("free-pick-btn").addEventListener("click",()=>action("free"));
$("new-room").addEventListener("click",()=>{clearSession();location.reload();});

if(!configured){$("setup-message").textContent="Демо-проект подготовлен. Для создания онлайн-комнат добавь ключи Supabase в app.js — см. README.md.";}

restoreSession().catch(err=>{ console.error("Session restore failed",err); toast("Не удалось восстановить комнату. Обнови страницу."); });
