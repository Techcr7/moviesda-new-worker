import { supabase } from "./client.js";
const $=s=>document.querySelector(s),slug=new URLSearchParams(location.search).get("slug"),status=$("#status"),article=$("#post");
const WATCH_KEY="moviesda_watchlist_v1",SUPABASE_URL="https://lupnthdkgutpqjsqbgar.supabase.co",SUPABASE_KEY="sb_publishable_OMKju0wgs54kHq2yxEGlcw_i1IjV0uN";
const readWatch=()=>{try{return JSON.parse(localStorage.getItem(WATCH_KEY)||"[]")}catch{return []}};
const writeWatch=a=>{try{localStorage.setItem(WATCH_KEY,JSON.stringify(a.slice(0,100)))}catch{}};
function renderWatchlist(){const shelf=$("#md-watchlist-shelf"),grid=$("#md-watchlist-grid");if(!shelf||!grid)return;const items=readWatch();grid.replaceChildren();if(!items.length)shelf.style.display="none";items.forEach(x=>{const item=document.createElement("div");item.className="md-shelf-item";const a=document.createElement("a"),img=document.createElement("img"),name=document.createElement("span"),remove=document.createElement("button");a.href=x.url;img.src=x.image||"";img.alt=x.title||"Movie";img.loading="lazy";name.textContent=x.title||"Movie";a.append(img,name);remove.type="button";remove.textContent="×";remove.setAttribute("aria-label","Remove "+(x.title||"movie"));remove.onclick=()=>{writeWatch(readWatch().filter(y=>y.url!==x.url));renderWatchlist();updateSaveButton()};item.append(a,remove);grid.append(item)})}
function updateSaveButton(){const b=$("#md-save-watchlist");if(!b)return;const saved=readWatch().some(x=>x.url===location.href);b.textContent=saved?"✓ Saved to Watchlist":"♡ Save to Watchlist";b.classList.toggle("saved",saved)}
function setupTopSearch(){const form=$("#md-search-form"),input=$("#md-search-input"),suggest=$("#md-suggestions"),toggle=$("#md-watchlist-toggle"),shelf=$("#md-watchlist-shelf");if(toggle)toggle.addEventListener("click",()=>{if(!shelf)return;const show=shelf.style.display!=="block";shelf.style.display=show?"block":"none";toggle.setAttribute("aria-expanded",String(show));if(show){renderWatchlist();shelf.scrollIntoView({behavior:"smooth",block:"start"})}});if(!form||!input||!suggest)return;let timer=0,seq=0;const hide=()=>{suggest.style.display="none";suggest.replaceChildren()};input.addEventListener("input",()=>{clearTimeout(timer);const q=input.value.trim();if(q.length<2){hide();return}timer=setTimeout(async()=>{const id=++seq;try{const u=new URL(SUPABASE_URL+"/rest/v1/posts");u.searchParams.set("select","title,slug,poster_url");u.searchParams.set("published","eq.true");u.searchParams.set("title","ilike.*"+q.replace(/[\\%_,().]/g," ")+"*");u.searchParams.set("limit","8");const r=await fetch(u,{headers:{apikey:SUPABASE_KEY,Authorization:"Bearer "+SUPABASE_KEY}});const data=await r.json();if(id!==seq||!Array.isArray(data))return;suggest.replaceChildren();data.forEach(p=>{const a=document.createElement("a");a.href="/post.html?slug="+encodeURIComponent(p.slug||"");a.textContent=p.title||"Movie";suggest.append(a)});if(!data.length){const empty=document.createElement("div");empty.textContent="No matching movies";empty.style.cssText="padding:12px;color:#aaa";suggest.append(empty)}suggest.style.display="block"}catch{hide()}},220)});form.addEventListener("submit",e=>{e.preventDefault();const q=input.value.trim();if(q)location.href="./?q="+encodeURIComponent(q)+"#latest"});document.addEventListener("click",e=>{if(!e.target.closest(".md-search-wrap"))hide()})}
setupTopSearch();renderWatchlist();
// Keep a lightweight history entry while a player is open. On Android/browser
// Back, consume this entry to close the player and reveal the same post page.
let moviesdaPlayerHistoryActive=false;
let moviesdaActivePlayerClose=null;
function moviesdaOpenPlayerHistory(closeFn){
 if(moviesdaPlayerHistoryActive)return;
 moviesdaActivePlayerClose=closeFn;
 try{history.pushState({...history.state,__moviesdaPlayer:true},"",location.href);moviesdaPlayerHistoryActive=true;}
 catch(error){console.warn("Moviesda player history unavailable",error)}
}
function moviesdaRequestPlayerClose(){
 if(moviesdaPlayerHistoryActive){history.back();return;}
 if(moviesdaActivePlayerClose)moviesdaActivePlayerClose();
}
window.addEventListener("popstate",()=>{
 if(!moviesdaPlayerHistoryActive)return;
 moviesdaPlayerHistoryActive=false;
 const close=moviesdaActivePlayerClose;moviesdaActivePlayerClose=null;
 if(close)close();
});
const allowed=new Set(["ARTICLE","SECTION","DIV","P","BR","HR","H1","H2","H3","H4","H5","STRONG","B","EM","I","U","S","UL","OL","LI","BLOCKQUOTE","PRE","CODE","TABLE","THEAD","TBODY","TFOOT","TR","TH","TD","A","IMG","FIGURE","FIGCAPTION","SPAN","VIDEO","SOURCE","IFRAME","AUDIO","DETAILS","SUMMARY","STYLE"]);
function safeUrl(value){try{const u=new URL(value,location.href);return ["https:","http:"].includes(u.protocol)?u.href:""}catch{return ""}}
function safeEmbed(value){try{const u=new URL(value);return u.protocol==="https:" && u.hostname.includes(".") && u.origin!==location.origin ? u.href:""}catch{return ""}}
function enableIframeFullscreen(frame){
 // Apply a consistent sandbox to every movie and episode embed, including
 // HTML iframe embeds saved before this update and posts created in future.
 // Strict embed isolation: do not grant popups, form submission, same-origin access,
 // or top-level navigation. This keeps navigation attempts from taking the visitor
 // away from the Moviesda page. The embedded document can still navigate its own
 // isolated iframe; cross-origin frames cannot be inspected/intercepted by this page.
 frame.setAttribute("sandbox","allow-scripts allow-presentation allow-pointer-lock allow-orientation-lock");
 frame.setAttribute("allow","fullscreen *; autoplay *; picture-in-picture *; encrypted-media *; accelerometer; gyroscope");
 frame.setAttribute("allowfullscreen","");frame.setAttribute("webkitallowfullscreen","");frame.setAttribute("mozallowfullscreen","");
}
function makeFullscreenButton(target){
 const button=document.createElement("button");button.type="button";button.className="movie-player-fullscreen";button.textContent="⛶ Fullscreen";button.setAttribute("aria-label","Enter fullscreen");
 const isFullscreen=()=>document.fullscreenElement===target||document.webkitFullscreenElement===target;
 const update=()=>{const active=isFullscreen();button.textContent=active?"⛶ Exit fullscreen":"⛶ Fullscreen";button.setAttribute("aria-label",active?"Exit fullscreen":"Enter fullscreen")};
 button.addEventListener("click",async()=>{try{if(isFullscreen()){const exit=document.exitFullscreen||document.webkitExitFullscreen;if(exit)await exit.call(document);return}const request=target.requestFullscreen||target.webkitRequestFullscreen;if(request)await request.call(target);else button.title="Fullscreen is not supported by this browser."}catch(error){console.info("Fullscreen request was blocked by the browser or video provider.",error);button.title="Use the video's own fullscreen control if available."}});
 document.addEventListener("fullscreenchange",update);document.addEventListener("webkitfullscreenchange",update);
 return button;
}
function safeHtml(html){const parsed=new DOMParser().parseFromString(`<div>${html||""}</div>`,"text/html"),clean=document.createDocumentFragment();function copy(src,parent){for(const child of src.childNodes){if(child.nodeType===Node.TEXT_NODE){parent.append(document.createTextNode(child.textContent));continue}if(child.nodeType!==Node.ELEMENT_NODE)continue;if(!allowed.has(child.tagName)){copy(child,parent);continue}const el=document.createElement(child.tagName.toLowerCase());for(const a of child.attributes){const k=a.name.toLowerCase(),v=a.value.trim();if(k==="class"&&/^[\w -]{1,100}$/.test(v))el.setAttribute(k,v);if(k==="style"&&/^(text-align|width|max-width|aspect-ratio)\s*:/i.test(v)&&!/url\s*\(|expression|javascript/i.test(v))el.setAttribute(k,v);if(["IMG","SOURCE","VIDEO","AUDIO"].includes(child.tagName)&&k==="src"){const u=safeUrl(v);if(u)el.setAttribute(k,u)}if(child.tagName==="IMG"&&k==="alt")el.setAttribute(k,v.slice(0,300));if(child.tagName==="A"&&k==="href"){const u=safeUrl(v);if(u)el.setAttribute(k,u)}if(child.tagName==="IFRAME"&&k==="src"){const u=safeEmbed(v);if(u)el.setAttribute(k,u)}if(child.tagName==="IFRAME"&&["title","allow","loading","referrerpolicy","allowfullscreen","webkitallowfullscreen"].includes(k))el.setAttribute(k,v)}if(child.tagName==="A"&&el.hasAttribute("href")){el.target="_blank";el.rel="noopener noreferrer"}if(child.tagName==="IMG"&&el.hasAttribute("src")){el.setAttribute("loading","lazy");el.setAttribute("decoding","async")}if(child.tagName==="IFRAME"&&el.hasAttribute("src")){el.setAttribute("loading","lazy");el.setAttribute("referrerpolicy","strict-origin-when-cross-origin");enableIframeFullscreen(el)}if(["VIDEO","AUDIO"].includes(child.tagName)){el.setAttribute("controls","");if(child.tagName==="VIDEO"){el.removeAttribute("controlslist");el.setAttribute("playsinline","");el.setAttribute("webkit-playsinline","")}}copy(child,el);parent.append(el)}}copy(parsed.body,clean);return clean}
function prettyDate(value){
 if(!value)return "";
 const raw=String(value).trim();
 const d=new Date(raw);
 if(!Number.isNaN(d.getTime()) && /^\d{4}-\d{2}-\d{2}/.test(raw)) return d.toLocaleDateString("en-GB",{day:"2-digit",month:"long",year:"numeric"});
 return raw;
}
function makeFact(label,value,key=""){
 if(value===undefined||value===null||String(value).trim()==="")return null;
 const card=document.createElement("div");card.className="movie-fact-card"+(key==="RATING"?" is-rating":"")+(key==="DATE"?" is-date":"");
 const name=document.createElement("span");name.className="movie-fact-label";name.textContent=label;
 const val=document.createElement("strong");val.className="movie-fact-value";val.textContent=Array.isArray(value)?value.join(", "):String(value);
 card.append(name,val);return card;
}

async function fetchPostPoster(title){
 const q=String(title||"").trim();if(!q)return "";
 const imdb=`https://v3.sg.media-imdb.com/suggestion/x/${encodeURIComponent(q).replace(/%20/g,"_")}.json?includeVideos=0`;
 const urls=[imdb,`https://corsproxy.io/?url=${encodeURIComponent(imdb)}`,`https://api.allorigins.win/raw?url=${encodeURIComponent(imdb)}`];
 const norm=s=>String(s||"").toLowerCase().replace(/\\b(the|a|an)\\b/g," ").replace(/\\b(19|20)\\d{2}\\b/g," ").replace(/[^a-z0-9]+/g," ").trim().replace(/\\s+/g," ");
 for(const url of urls){try{const r=await fetch(url,{headers:{Accept:"application/json"},credentials:"omit"});if(!r.ok)continue;const data=await r.json(),items=(data.d||[]).filter(x=>x?.i?.imageUrl||x?.i?.image?.url||x?.image?.url);if(!items.length)continue;const query=norm(q),year=q.match(/\\b(19|20)\\d{2}\\b/)?.[0]||"";items.sort((a,b)=>{const score=x=>{const name=norm(x.l||x.title),exact=name===query||query.startsWith(name+" ")||name.startsWith(query+" ");return (exact?10:0)+(year&&String(x.y||"")===year?5:0)-Math.abs(name.length-query.length)/100};return score(b)-score(a)});const x=items[0];return x.i?.imageUrl||x.i?.image?.url||x.image?.url||""}catch(e){console.debug("Post poster lookup failed",e)}}return "";
}
function fillMissingPostPoster(p,box,alt,cssClass){
 if(p.poster_url)return;
 const placeholder=document.createElement("div");placeholder.className="poster-empty";placeholder.textContent="▶";box.append(placeholder);
 fetchPostPoster(p.title).then(url=>{if(!url||!box.isConnected)return;const img=document.createElement("img");img.src=url;img.alt=alt;img.className=cssClass;img.loading="eager";img.decoding="async";img.addEventListener("error",()=>img.remove(),{once:true});box.replaceChildren(img)});
}
function renderSeriesPost(p,movieInfo){
 const shell=document.createElement("div");shell.className="series-post-shell";
 // Reuse the exact movie-detail layout so movie and series profiles share responsive behaviour.
 const profile=document.createElement("section");profile.className="movie-post-hero series-profile";
 const posterBox=document.createElement("div");posterBox.className="movie-post-poster series-poster-box";
 if(p.poster_url){const poster=document.createElement("img");poster.className="post-main-poster series-profile-poster";poster.src=p.poster_url;poster.alt=(p.title||"Series")+" poster";poster.loading="eager";poster.decoding="async";posterBox.append(poster)}else fillMissingPostPoster(p,posterBox,(p.title||"Series")+" poster","post-main-poster series-profile-poster");
 const info=document.createElement("div");info.className="movie-post-info series-profile-info";
 const heading=document.createElement("div");heading.className="movie-info-heading";
 const eyebrow=document.createElement("span");eyebrow.textContent="WEB SERIES PROFILE";
 const title=document.createElement("h2");title.textContent=p.title||"Web Series";
 heading.append(eyebrow,title);
 const facts=document.createElement("div");facts.className="movie-facts series-profile-facts";
 const genreCard=document.createElement("div");genreCard.className="movie-fact-card series-profile-genres";
 const genreLabel=document.createElement("span");genreLabel.className="movie-fact-label";genreLabel.textContent="GENRES";
 const genreValue=document.createElement("strong");genreValue.className="movie-fact-value";genreValue.textContent=(Array.isArray(p.categories)&&p.categories.length?p.categories.join(", "):p.category)||movieInfo.genres||"Not specified";
 genreCard.append(genreLabel,genreValue);facts.append(genreCard);
 const actions=document.createElement("div");actions.className="movie-fact-actions series-profile-actions";
 const save=document.createElement("button");save.type="button";save.className="md-tool-btn";save.textContent="♡ Save to Watchlist";
 save.onclick=()=>{const a=readWatch(),item={url:location.href,title:p.title||"Series",image:p.poster_url||""},i=a.findIndex(x=>x.url===item.url);if(i>=0)a.splice(i,1);else a.unshift(item);writeWatch(a);save.textContent=i>=0?"♡ Save to Watchlist":"✓ Saved to Watchlist"};
 const share=document.createElement("button");share.type="button";share.className="md-tool-btn";share.textContent="↗ Share";
 share.onclick=()=>{if(navigator.share)navigator.share({title:p.title,url:location.href}).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(location.href).then(()=>share.textContent="✓ Link copied").catch(()=>prompt("Copy link",location.href));else prompt("Copy link",location.href)};
 actions.append(save,share);facts.append(actions);info.append(heading,facts);profile.append(posterBox,info);shell.append(profile);
 const episodes=Array.isArray(p.episodes)?p.episodes:[];
 const panel=document.createElement("section");panel.className="series-episodes-panel";
 const head=document.createElement("div");head.className="series-episodes-head";
 const h2=document.createElement("h2");h2.textContent="Web series episodes";
 const seasonSelect=document.createElement("select");seasonSelect.className="series-season-select";
 const seasons=[...new Set(episodes.map(e=>Number(e.season)||1))].sort((a,b)=>a-b);
 (seasons.length?seasons:[1]).forEach(s=>{const o=document.createElement("option");o.value=String(s);o.textContent="Season "+s;seasonSelect.append(o)});
 head.append(h2,seasonSelect);panel.append(head);
 const list=document.createElement("div");panel.append(list);
 function renderSeason(){list.replaceChildren();const season=Number(seasonSelect.value)||1;const current=episodes.filter(e=>(Number(e.season)||1)===season);
  current.forEach((ep,i)=>{const row=document.createElement("div");row.className="series-episode-item";const details=document.createElement("div");const name=document.createElement("div");name.className="series-episode-name";name.textContent="Episode "+(i+1)+" · "+(ep.title||"Episode "+(i+1));const meta=document.createElement("div");meta.className="series-episode-meta";meta.textContent="Season "+season;details.append(name,meta);
   const watch=document.createElement("button");watch.type="button";watch.className="button series-watch-button";watch.textContent="▶ Watch Now";watch.addEventListener("click",()=>openEpisodePlayer(ep.url,p.title+" — "+(ep.title||"Episode")));
   row.append(details,watch);list.append(row)
  });
  if(!current.length){const empty=document.createElement("p");empty.className="muted";empty.textContent="No episodes added for this season.";list.append(empty)}
 }
 seasonSelect.addEventListener("change",renderSeason);renderSeason();shell.append(panel);
 const desc=String(movieInfo.synopsis||"").trim();if(desc){const synopsis=document.createElement("section");synopsis.className="series-episodes-panel";const h=document.createElement("h2");h.textContent="Synopsis";const t=document.createElement("p");t.textContent=desc;synopsis.append(h,t);shell.append(synopsis)}
 article.append(shell);renderWatchlist();document.title=(p.title||"Web Series")+" — Moviesda";
}
const reportedPlayerElements=new WeakSet();
async function submitBlankScreenReport(title,message="Blank screen / player not loading",showFeedback=true){
 try{
  const {error}=await supabase.from("player_reports").insert({movie_title:String(title||"Unknown title").slice(0,200),movie_slug:new URLSearchParams(location.search).get("slug")||null,page_url:location.href.slice(0,2000),message:String(message).slice(0,300),user_agent:navigator.userAgent.slice(0,500)});
  if(error)throw error;
  if(showFeedback)alert("Report sent. Thank you for letting us know.");
 }catch(error){console.error("Moviesda report submit failed:",error);if(showFeedback)alert("Could not send report right now. Please try again later.")}
}
function reportPlayerOnce(media,title,message){
 if(reportedPlayerElements.has(media))return;
 reportedPlayerElements.add(media);
 submitBlankScreenReport(title,message,false);
}
function monitorPlayerForBlankScreen(media,title){
 if(!media||media.dataset.moviesdaBlankMonitor)return;
 media.dataset.moviesdaBlankMonitor="1";
 if(media.tagName==="IFRAME"){
  // Cross-origin iframe contents cannot be inspected. Detect only a frame that never fires load.
  let loaded=false;
  const timer=setTimeout(()=>{if(!loaded)reportPlayerOnce(media,title,"Automatic detection: external player did not finish loading within 25 seconds.")},25000);
  media.addEventListener("load",()=>{loaded=true;clearTimeout(timer)},{once:true});
  media.addEventListener("error",()=>{clearTimeout(timer);reportPlayerOnce(media,title,"Automatic detection: external player iframe failed to load.")},{once:true});
 }else if(media.tagName==="VIDEO"){
  media.addEventListener("error",()=>reportPlayerOnce(media,title,"Automatic detection: video playback error."));
  media.addEventListener("stalled",()=>{
   clearTimeout(media._moviesdaStallTimer);
   media._moviesdaStallTimer=setTimeout(()=>{if(media.paused===false&&media.readyState<3)reportPlayerOnce(media,title,"Automatic detection: video playback stalled for more than 20 seconds.")},20000);
  });
  media.addEventListener("playing",()=>clearTimeout(media._moviesdaStallTimer));
 }
}
function makeBlankScreenReportButton(title){
 const button=document.createElement("button");button.type="button";button.className="movie-player-report";button.textContent="Report Blank Screen";
 button.addEventListener("click",()=>submitBlankScreenReport(title));return button;
}
function openEpisodePlayer(source,title){
 let url="";const raw=String(source||"").trim();
 const match=raw.match(/<iframe[^>]+src=["']([^"']+)["']/i);
 if(match)url=match[1];else url=raw;
 try{const u=new URL(url,location.href);if(!["https:","http:"].includes(u.protocol))throw Error();url=u.href}catch{alert("Please add a valid episode player URL or iframe embed code in Admin.");return}
 const overlay=document.createElement("div");overlay.className="movie-player-overlay";overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-label",title+" player");
 const stage=document.createElement("div");stage.className="movie-player-stage";
 const frame=document.createElement("iframe");frame.src=url;frame.title=title;enableIframeFullscreen(frame);frame.referrerPolicy="strict-origin-when-cross-origin";monitorPlayerForBlankScreen(frame,title);stage.append(frame);
 const close=document.createElement("button");close.type="button";close.className="movie-player-close";close.textContent="✕";close.setAttribute("aria-label","Close video");
 const finish=()=>{const exit=document.exitFullscreen||document.webkitExitFullscreen;if((document.fullscreenElement||document.webkitFullscreenElement)&&exit)Promise.resolve(exit.call(document)).catch(()=>{});overlay.remove();document.body.classList.remove("movie-player-open");document.removeEventListener("keydown",onKey)};
 const onKey=e=>{if(e.key==="Escape"&&!document.fullscreenElement)moviesdaRequestPlayerClose()};
 const fullscreen=makeFullscreenButton(stage);const report=makeBlankScreenReportButton(title);close.onclick=moviesdaRequestPlayerClose;overlay.append(stage,fullscreen,report,close);document.body.append(overlay);document.body.classList.add("movie-player-open");
 moviesdaOpenPlayerHistory(finish);document.addEventListener("keydown",onKey);close.focus();
}

async function run(){
 if(!slug){status.textContent="Post not found. Open a movie from the homepage.";return}
 // Select the row as stored. Selecting a hard-coded list of optional CMS columns
 // makes PostgREST reject the whole request when even one migration is missing.
 let result=await supabase.from("posts").select("*").eq("slug",slug).eq("published",true).maybeSingle();
 const p=result.data;
 if(result.error){console.error("Moviesda post load error:",result.error);status.textContent="Could not load this movie. Please check the Supabase posts table and permissions.";return}
 if(!p){status.textContent="This post is unavailable or is not published.";return}
 article.hidden=false;status.hidden=true;
 const movieInfo=p.movie_info&&typeof p.movie_info==="object"?p.movie_info:{};
 if(p.content_type==="series"){
  renderSeriesPost(p,movieInfo);return;
 }
 const hero=document.createElement("section");hero.className="movie-post-hero";
 const posterBox=document.createElement("div");posterBox.className="movie-post-poster";
 if(p.poster_url){const poster=document.createElement("img");poster.src=p.poster_url;poster.alt=(p.title||"Movie")+" poster";poster.className="post-main-poster";poster.loading="eager";poster.decoding="async";poster.fetchPriority="high";posterBox.append(poster)}else fillMissingPostPoster(p,posterBox,(p.title||"Movie")+" poster","post-main-poster");
 const right=document.createElement("div");right.className="movie-post-info";
 const head=document.createElement("div");head.className="movie-info-heading";
 const eyebrow=document.createElement("span");eyebrow.textContent="MOVIE PROFILE";
 const heading=document.createElement("h2");heading.textContent=p.title||"Movie";head.append(eyebrow,heading);right.append(head);
 const facts=document.createElement("div");facts.className="movie-facts";
 const categoryText=Array.isArray(p.categories)&&p.categories.length?p.categories:(p.category||movieInfo.genres||"");
 const publicationDate=prettyDate(p.published_at||p.created_at);
 const rows=[
  ["Director",movieInfo.director,""],["Starring",movieInfo.starring||movieInfo.cast,""],
  ["Genres",movieInfo.genres||categoryText,""],["Quality",movieInfo.quality,""],
  ["Language",movieInfo.language,""],["Movie Rating",movieInfo.rating,"RATING"]
 ];
 let count=0;for(const [label,value,key] of rows){const card=makeFact(label,value,key);if(card){facts.append(card);count++}}
 if(count)right.append(facts);else{const fallback=document.createElement("p");fallback.className="movie-info-empty";fallback.textContent="Movie details have not been added yet.";right.append(fallback)}
 hero.append(posterBox,right);
 const synopsis=movieInfo.synopsis?String(movieInfo.synopsis):"";
 let synopsisPanel=null;if(synopsis){synopsisPanel=document.createElement("section");synopsisPanel.className="movie-synopsis movie-synopsis-panel";const label=document.createElement("strong");label.textContent="STORY / SYNOPSIS";const text=document.createElement("p");text.textContent=synopsis;synopsisPanel.append(label,text)}
 const actions=document.createElement("div");actions.className="movie-fact-actions";
 const save=document.createElement("button");save.id="md-save-watchlist";save.className="md-tool-btn";save.type="button";save.textContent="♡ Save to Watchlist";save.onclick=()=>{const a=readWatch(),item={url:location.href,title:p.title||"Movie",image:p.poster_url||""},i=a.findIndex(x=>x.url===item.url);if(i>=0)a.splice(i,1);else a.unshift(item);writeWatch(a);renderWatchlist();updateSaveButton()};
 const share=document.createElement("button");share.className="md-tool-btn";share.type="button";share.innerHTML="<span class=\"md-share-icon\" aria-hidden=\"true\">↗</span><span>Share movie</span>";share.onclick=()=>{if(navigator.share)navigator.share({title:p.title,url:location.href}).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(location.href).then(()=>share.innerHTML="<span class=\"md-share-icon\" aria-hidden=\"true\">✓</span><span>Link copied</span>").catch(()=>prompt("Copy movie link",location.href));else prompt("Copy movie link",location.href)};
 actions.append(save,share);facts.append(actions);
 const watch=document.createElement("button");watch.className="md-tool-btn watch-now-btn";watch.type="button";watch.textContent="▶ Watch Now";posterBox.append(watch);
 const body=document.createElement("div");body.className="post-body post-description";body.append(safeHtml(p.description));
 // Remove empty leading paragraphs/line breaks that otherwise create a large black gap above the player.
 while(body.firstChild){const first=body.firstChild;if(first.nodeType===Node.TEXT_NODE&&!first.textContent.trim()){first.remove();continue}if(first.nodeType===Node.ELEMENT_NODE&&/^(P|BR|DIV)$/.test(first.tagName)&&!first.textContent.trim()&&!first.querySelector("video,iframe,img,audio,source")){first.remove();continue}break}
 const player=document.createElement("section");
 player.className="movie-player-overlay";player.hidden=true;
 player.setAttribute("role","dialog");player.setAttribute("aria-modal","true");
 player.setAttribute("aria-label",(p.title||"Movie")+" player");
 const playerStage=document.createElement("div");playerStage.className="movie-player-stage";
 const playerClose=document.createElement("button");playerClose.type="button";
 playerClose.className="movie-player-close";playerClose.textContent="✕";
 playerClose.setAttribute("aria-label","Close video");
 const playerFullscreen=makeFullscreenButton(playerStage);const playerReport=makeBlankScreenReportButton(p.title||"Movie");player.append(playerStage,playerFullscreen,playerReport,playerClose);document.body.append(player);
 const getMedia=()=>playerStage.querySelector("video,iframe");
 let mediaPlaceholder=null;
 const closePlayer=()=>{
  const exit=document.exitFullscreen||document.webkitExitFullscreen;if((document.fullscreenElement||document.webkitFullscreenElement)&&exit)Promise.resolve(exit.call(document)).catch(()=>{});
  player.hidden=true;document.body.classList.remove("movie-player-open");
  if(mediaPlaceholder&&mediaPlaceholder.parentNode){
   mediaPlaceholder.parentNode.insertBefore(mediaPlaceholder.media,mediaPlaceholder);
   mediaPlaceholder.remove();
  }
  mediaPlaceholder=null;watch.focus();
 };
 watch.addEventListener("click",()=>{
  const media=body.querySelector("video,iframe");if(!media)return;
  const placeholder=document.createComment("Moviesda video position");
  media.parentNode.insertBefore(placeholder,media);mediaPlaceholder=placeholder;mediaPlaceholder.media=media;
  playerStage.append(media);
  monitorPlayerForBlankScreen(media,p.title||"Movie");
  if(media.tagName==="VIDEO"){
   media.setAttribute("controls","");media.removeAttribute("controlslist");
   media.setAttribute("playsinline","");media.setAttribute("webkit-playsinline","");
  }else{
   enableIframeFullscreen(media);
   media.setAttribute("referrerpolicy","strict-origin-when-cross-origin");
  }
  player.hidden=false;document.body.classList.add("movie-player-open");
  moviesdaOpenPlayerHistory(closePlayer);

 });
 playerClose.addEventListener("click",moviesdaRequestPlayerClose);
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!player.hidden&&!document.fullscreenElement)moviesdaRequestPlayerClose()});
 article.append(hero);if(synopsisPanel)article.append(synopsisPanel);renderWatchlist();updateSaveButton();
 document.title=`${p.title||"Movie"} — Moviesda`;
 const hist=(()=>{try{return JSON.parse(localStorage.getItem("moviesda_history_v1")||"[]")}catch{return []}})();
 localStorage.setItem("moviesda_history_v1",JSON.stringify([{url:location.href,title:p.title||"Movie",image:p.poster_url||""},...hist.filter(x=>x.url!==location.href)].slice(0,12)));
}
run().catch(error=>{console.error("Moviesda post error:",error);status.hidden=false;status.textContent="Unable to load this movie. Please refresh or contact the site admin."});
