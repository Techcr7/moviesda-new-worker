import { supabase } from "./client.js";
const $=s=>document.querySelector(s),loginPanel=$("#loginPanel"),dash=$("#dashboard"),err=$("#loginError"),postsBox=$("#adminPosts"),previewFrame=$("#htmlPreview"),previewWrap=$("#htmlPreviewWrap");
const BUCKET="cms-files",WORKBOOK_PATH="moviesda/moviesda-content.xlsx",SHEET="Movies";
let allAdminPosts=[],visiblePosts=[],selectedIds=new Set(),busy=false;
const ADMIN_PAGE_SIZE=20;let adminPage=1;


// Content type switch and episode editor
let currentContentType="movie";
function setContentType(type){
 currentContentType=type==="series"?"series":"movie";
 $("#contentType").value=currentContentType;
 document.querySelectorAll(".type-tab").forEach(b=>{const active=b.dataset.contentType===currentContentType;b.classList.toggle("active",active);b.classList.toggle("secondary",!active)});
 $("#formTitle").textContent=( $("#postId").value?"Edit ":"Add ")+(currentContentType==="series"?"web series":"a movie");
 $("#titleFieldLabel").textContent=currentContentType==="series"?"Series title":"Movie title";
 $("#seriesEpisodes").hidden=currentContentType!=="series";$("#descriptionEditorWrap").hidden=currentContentType==="series";
}
document.querySelectorAll(".type-tab").forEach(b=>b.addEventListener("click",()=>setContentType(b.dataset.contentType)));
function addEpisodeRow(ep={}){
 const row=document.createElement("div");row.className="episode-row";
 const season=document.createElement("label");season.textContent="Season";const s=document.createElement("input");s.type="number";s.min="1";s.value=ep.season||1;s.className="episode-season";season.append(s);
 const title=document.createElement("label");title.textContent="Episode title";const t=document.createElement("input");t.type="text";t.placeholder="Episode 1";t.value=ep.title||"";t.className="episode-title";title.append(t);
 const url=document.createElement("label");url.textContent="Player URL / iframe";const u=document.createElement("input");u.type="text";u.placeholder="https://… or iframe embed code";u.value=ep.url||"";u.className="episode-url";url.append(u);
 const remove=document.createElement("button");remove.type="button";remove.className="button secondary";remove.textContent="Remove";remove.onclick=()=>row.remove();
 row.append(season,title,url,remove);$("#episodeRows").append(row);
}
function readEpisodes(){return [...document.querySelectorAll(".episode-row")].map(r=>({season:Math.max(1,Number(r.querySelector(".episode-season").value)||1),title:r.querySelector(".episode-title").value.trim()||"Episode",url:r.querySelector(".episode-url").value.trim()})).filter(e=>e.url)}
$("#addEpisode").addEventListener("click",()=>addEpisodeRow({season:document.querySelectorAll(".episode-row").length?1:1,title:"Episode "+(document.querySelectorAll(".episode-row").length+1)}));

function msg(s){$("#formMessage").textContent=s}
function status(s){const el=$("#workbookStatus");if(el)el.textContent=s}
function previewDoc(html){return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>*{box-sizing:border-box}html,body{max-width:100%;margin:0}body{font:16px/1.65 Arial,sans-serif;color:#eee;background:#111;padding:18px;overflow-wrap:anywhere}img,video,iframe{max-width:100%;height:auto}iframe{width:100%;aspect-ratio:16/9;border:0}table{width:100%;border-collapse:collapse;display:block;overflow-x:auto}pre{white-space:pre-wrap;overflow-wrap:anywhere}*{max-width:100%}</style></head><body>${html}</body></html>`}
function normalizeDescription(value){
 const raw=String(value||"").trim();
 if(!raw)return "";
 // Accept a URL by itself, or a pasted src="URL" attribute.
 let url="";
 if(/^https?:\/\//i.test(raw)&&!/[<>\s]/.test(raw))url=raw;
 else {
  const match=raw.match(/\bsrc\s*=\s*["'](https?:\/\/[^"']+)["']/i);
  if(match&&/^\s*(?:src\s*=|https?:\/\/)/i.test(raw))url=match[1].trim();
 }
 if(!url)return raw;
 if(!/^https?:\/\//i.test(url))throw Error("Player URL must start with http:// or https://");
 return playerSnippet.replace('https://play.onestream.today/stream/page/104046',url);
}
$("#previewHtml").onclick=()=>{try{previewFrame.srcdoc=previewDoc(normalizeDescription($("#description").value));previewWrap.hidden=false}catch(e){msg(e.message)}};
const playerSnippet=`<style>
html, body {
  margin: 0 !important;
  padding: 0 !important;
  width: 100% !important;
  height: 100% !important;
  overflow: hidden !important;
  background: #000 !important;
}
.full-frame {
  position: fixed !important;
  inset: 0 !important;
  width: 100vw !important;
  height: 100vh !important;
  height: 100dvh !important;
  z-index: 999999 !important;
  background: #000;
}
.full-frame iframe {
  width: 100% !important;
  height: 100% !important;
  border: 0 !important;
  display: block;
}
</style>
<div class="full-frame">
  <iframe
    src="https://play.onestream.today/stream/page/104046"
    title="Movie player"
    sandbox="allow-scripts allow-same-origin allow-forms allow-presentation allow-pointer-lock allow-orientation-lock"
    allow="autoplay; fullscreen; picture-in-picture; encrypted-media; accelerometer; gyroscope"
    allowfullscreen
    webkitallowfullscreen
    >
  </iframe>
</div>`;
$("#insertPlayerCode").onclick=()=>{const box=$("#description"),start=box.selectionStart??box.value.length,end=box.selectionEnd??box.value.length;box.value=box.value.slice(0,start)+playerSnippet+box.value.slice(end);box.focus();box.selectionStart=box.selectionEnd=start+playerSnippet.length;msg("Responsive video player code inserted with fullscreen enabled. Save the movie to publish it.")};
function plainValue(value){return String(value||"").replace(/<[^>]*>/g,"").replace(/\*\*/g,"").replace(/`/g,"").trim()}
function parseMoviePaste(raw){
 const lines=String(raw||"").replace(/\r/g,"").split("\n"),fields={};let synopsis=[],inSynopsis=false;
 for(const line of lines){const clean=line.replace(/^\s*[-*•]+\s*/,"").trim();if(!clean)continue;const m=clean.match(/^\*{0,2}([^:*]{2,40})\*{0,2}\s*:\s*(.*)$/);if(m){const key=m[1].replace(/\*+/g,"").trim().toLowerCase();const val=plainValue(m[2]);if(key.includes("synopsis")){inSynopsis=true;if(val)synopsis.push(val);continue}inSynopsis=false;fields[key]=val;continue}if(inSynopsis)synopsis.push(plainValue(clean));}
 const movie=fields.movie||fields.title||"",title=movie.replace(/\s*\(\d{4}\)\s*$/," ").trim()||movie;
 const genreText=fields.genres||fields.genre||"",allowed=["Action","Comedy","Drama","Romantic","Thriller","Horror","Crime","Adventure","Fantasy","Mystery","Documentary"],norm=x=>x.toLowerCase().replace(/[^a-z]/g,"");
 const categories=allowed.filter(c=>genreText.split(/[,;|]/).some(g=>norm(g)===norm(c)));
 const dateText=fields["publication date"]||fields["published date"]||fields["last updated"]||"";let date="";
 if(dateText){let m=dateText.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);let d;if(m)d=new Date(Number(m[3]),Number(m[2])-1,Number(m[1]));else d=new Date(dateText);if(!Number.isNaN(d.getTime()))date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
 const movieInfo={director:fields.director||"",starring:fields.starring||fields.cast||"",genres:genreText,quality:fields.quality||"",language:fields.language||"",rating:fields["movie rating"]||fields.rating||"",last_updated:fields["last updated"]||"",synopsis:synopsis.join(" ")};
 const found=Object.values(movieInfo).filter(Boolean).length;return {title,searchTitle:movie||title,date,categories,movieInfo,found};
}
$("#fetchMovieData").onclick=()=>{try{const data=parseMoviePaste($("#autoMovieData").value);if(!data.title)throw Error("Movie title not found. Include a line like **Movie:** Ramayana (2026).");$("#title").value=data.title;if(data.date)$("#publicationDate").value=data.date;if(data.categories.length)setCategories(data.categories);$("#movieInfoJson").value=JSON.stringify(data.movieInfo);$("#autoFetchMessage").textContent=`Fetched ${data.found} movie information fields${data.date?" and date":" (no date found; existing publication date kept)"}. Movie description / HTML was left unchanged. Poster search started automatically.`;msg("Movie information filled separately. Searching for its poster…");if(data.searchTitle)searchImdbPoster(data.searchTitle,{autoSelect:true})}catch(e){$("#autoFetchMessage").textContent=e.message}};
$("#clearAutoData").onclick=()=>{$("#autoMovieData").value="";$("#autoFetchMessage").textContent=""};

// IMDb title suggestions: fetch the official IMDb-hosted poster image URL directly in the browser.
let imdbSearchTimer=null,imdbSearchController=null,imdbSearchSerial=0;
const imdbStatus=$("#imdbPosterStatus"),imdbResults=$("#imdbPosterResults"),posterPreviewWrap=$("#posterPreviewWrap"),posterPreview=$("#posterPreview");
function setPosterPreview(url){if(url){posterPreview.src=url;posterPreviewWrap.hidden=false}else{posterPreview.removeAttribute("src");posterPreviewWrap.hidden=true}}
function posterFromImdb(item){return item?.i?.imageUrl||item?.i?.image?.url||item?.image?.url||""}
function chooseImdbMovie(item){
 const poster=posterFromImdb(item);if(!poster){imdbStatus.textContent="IMDb did not provide a poster for this result. Try another result.";return}
 $("#posterUrl").value=poster;const movieName=item.l||item.title||$("#title").value;const year=item.y?` (${item.y})`:"";
 if(movieName)$("#title").value=`${movieName}${year}`;setPosterPreview(poster);
 imdbResults.querySelectorAll(".imdb-poster-result").forEach(b=>b.classList.toggle("selected",b.dataset.poster===poster));
 imdbStatus.textContent=`Poster selected${item.y?` · ${item.y}`:""}. Other IMDb poster matches remain below; choose another anytime.`
}
function normalizedMovieName(value){return String(value||"").toLowerCase().replace(/\b(the|a|an)\b/g," ").replace(/\b(19|20)\d{2}\b/g," ").replace(/[^a-z0-9]+/g," ").trim().replace(/\s+/g," ")}
function pickBestImdbResult(items,query){
 const usable=(items||[]).filter(x=>posterFromImdb(x));if(!usable.length)return null;
 const q=normalizedMovieName(query),yearMatch=String(query).match(/\b(19|20)\d{2}\b/),year=yearMatch?yearMatch[0]:"";
 const scored=usable.map((item,index)=>{const name=normalizedMovieName(item.l||item.title||""),exact=name===q||q.startsWith(name+" ")||name.startsWith(q+" "),yearMatchScore=year&&String(item.y||"")===year?3:0;return {item,score:(exact?10:0)+yearMatchScore+(name?Math.max(0,4-Math.abs(name.length-q.length)/8):0)-index*.01}}).sort((a,b)=>b.score-a.score);
 return scored[0]?.item||usable[0];
}
function showImdbResults(items,query="",autoSelect=false){
 const usable=(items||[]).filter(x=>posterFromImdb(x));
 if(!usable.length){imdbResults.hidden=true;imdbStatus.textContent="No poster was found for this title. Try including the release year.";return}
 const best=autoSelect?pickBestImdbResult(usable,query):null;
 imdbResults.replaceChildren();usable.slice(0,12).forEach(item=>{const button=document.createElement("button");button.type="button";button.className="imdb-poster-result";button.dataset.poster=posterFromImdb(item);const img=document.createElement("img");img.src=posterFromImdb(item);img.alt="";img.loading="lazy";const info=document.createElement("span");const name=document.createElement("strong");name.textContent=item.l||item.title||"Untitled";const meta=document.createElement("small");meta.textContent=[item.y,item.q].filter(Boolean).join(" · ")||"IMDb result";info.append(name,meta);button.append(img,info);button.addEventListener("click",()=>chooseImdbMovie(item));imdbResults.append(button)});
 imdbResults.hidden=false;
 if(best){const bestPoster=posterFromImdb(best);const bestButton=[...imdbResults.children].find(b=>b.dataset.poster===bestPoster);if(bestButton){bestButton.classList.add("recommended");chooseImdbMovie(best)}}
 imdbStatus.textContent=`Found ${usable.length} IMDb poster matches. All available poster choices are shown below; select the correct one.`
}
async function searchImdbPoster(query,options={}){
 const serial=++imdbSearchSerial;if(imdbSearchController)imdbSearchController.abort();imdbSearchController=new AbortController();
 imdbStatus.textContent="Searching for movie poster…";imdbResults.hidden=true;
 const encoded=encodeURIComponent(query.trim()).replace(/%20/g,"_");const imdbUrl=`https://v3.sg.media-imdb.com/suggestion/x/${encoded}.json?includeVideos=0`;
 const target=encodeURIComponent(imdbUrl);
 const urls=[imdbUrl,`https://corsproxy.io/?url=${target}`,`https://api.allorigins.win/raw?url=${target}`,`https://proxy.cors.dev/${imdbUrl}`];let lastError=null;
 for(let i=0;i<urls.length;i++)try{
  const response=await fetch(urls[i],{signal:imdbSearchController.signal,credentials:"omit",headers:{Accept:"application/json"}});if(!response.ok)throw Error(`Poster lookup returned ${response.status}`);
  const data=await response.json();if(serial!==imdbSearchSerial)return;
  showImdbResults(data.d||[],query,!!options.autoSelect);
  if(i>0&&data.d?.length&&!options.autoSelect)imdbStatus.textContent="Poster results loaded. Select the correct movie.";
  return;
 }catch(error){if(error.name==="AbortError")return;lastError=error}
 if(serial!==imdbSearchSerial)return;imdbResults.hidden=true;imdbStatus.textContent="Poster search could not connect. You can retry by editing the movie title, or paste a poster URL manually.";console.warn("Movie poster lookup failed:",lastError)
}
$("#title").addEventListener("input",()=>{clearTimeout(imdbSearchTimer);const query=$("#title").value.trim();if(query.length<2){imdbResults.hidden=true;imdbStatus.textContent="Type a movie title to search IMDb and automatically fetch its poster.";return}imdbSearchTimer=setTimeout(()=>searchImdbPoster(query),650)});
$("#posterUrl").addEventListener("input",()=>setPosterPreview($("#posterUrl").value.trim()));
$("#loginForm").addEventListener("submit",async e=>{e.preventDefault();err.textContent="";const {error}=await supabase.auth.signInWithPassword({email:$("#email").value,password:$("#password").value});if(error)err.textContent=error.message});
$("#logout").onclick=async()=>{await supabase.auth.signOut()};
async function checkSession(){const {data:{session}}=await supabase.auth.getSession();if(!session){loginPanel.hidden=false;dash.hidden=true;return}const {data,error}=await supabase.from("admin_users").select("user_id").eq("user_id",session.user.id).maybeSingle();if(error||!data){await supabase.auth.signOut();loginPanel.hidden=false;dash.hidden=true;err.textContent="This account is not authorised as an admin.";return}loginPanel.hidden=true;dash.hidden=false;await loadPosts();await loadPlayerReports();await checkWorkbook()}
async function loadPlayerReports(){
 const box=$("#playerReports"),status=$("#reportStatus");if(!box||!status)return;status.textContent="Loading reports…";box.replaceChildren();
 const {data,error}=await supabase.from("player_reports").select("id,movie_title,movie_slug,page_url,message,status,created_at").order("created_at",{ascending:false}).limit(200);
 if(error){status.textContent="Could not load reports. Run supabase-player-reports.sql in Supabase SQL Editor. Details: "+error.message;return}
 status.textContent=`${data.length} report${data.length===1?"":"s"} · showing latest 200`;
 if(!data.length){box.textContent="No player reports yet.";return}
 for(const report of data){
  const row=document.createElement("article");row.className="player-report-row";
  const info=document.createElement("div");info.className="player-report-info";
  const title=document.createElement("strong");title.textContent=report.movie_title||"Unknown movie";
  const detail=document.createElement("p");detail.textContent=report.message||"Blank screen report";
  const meta=document.createElement("small");meta.textContent=[report.created_at?new Date(report.created_at).toLocaleString():"",report.status||"new",report.movie_slug?"Slug: "+report.movie_slug:""].filter(Boolean).join(" · ");
  info.append(title,detail,meta);
  const actions=document.createElement("div");actions.className="player-report-actions";
  if(report.page_url){const link=document.createElement("a");link.href=report.page_url;link.target="_blank";link.rel="noopener noreferrer";link.className="button small secondary";link.textContent="Open page";actions.append(link)}
  const state=document.createElement("select");state.className="player-report-state";[["new","New"],["reviewed","Reviewed"],["resolved","Resolved"]].forEach(([v,label])=>{const option=document.createElement("option");option.value=v;option.textContent=label;state.append(option)});state.value=report.status||"new";state.onchange=async()=>{state.disabled=true;const {error}=await supabase.from("player_reports").update({status:state.value}).eq("id",report.id);if(error){alert("Could not update report: "+error.message);state.value=report.status||"new"}else report.status=state.value;state.disabled=false};actions.append(state);
  const del=document.createElement("button");del.type="button";del.className="button small danger";del.textContent="Delete";del.onclick=async()=>{if(!confirm("Delete this report?"))return;del.disabled=true;const {error}=await supabase.from("player_reports").delete().eq("id",report.id);if(error){alert(error.message);del.disabled=false}else loadPlayerReports()};actions.append(del);
  row.append(info,actions);box.append(row);
 }
}
$("#refreshReports")?.addEventListener("click",loadPlayerReports);
supabase.auth.onAuthStateChange(()=>{setTimeout(checkSession,0)});await checkSession();
function slugify(s){return s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,70)||"movie"}
function selectedCategories(){return [...document.querySelectorAll('input[name="categories"]:checked')].map(x=>x.value)}
function setCategories(values){const list=Array.isArray(values)?values:String(values||"").split(",").map(x=>x.trim()).filter(Boolean);document.querySelectorAll('input[name="categories"]').forEach(x=>x.checked=list.includes(x.value))}
function clearForm(){$("#postForm").reset();$("#movieInfoJson").value="{}";setCategories([]);$("#postId").value="";$("#postSlug").value="";$("#formTitle").textContent="Add a movie";$("#published").checked=true;$("#publicationDate").value=new Date().toISOString().slice(0,10);previewWrap.hidden=true;setPosterPreview("");imdbResults.hidden=true;imdbStatus.textContent="Type a movie title to search IMDb and automatically fetch its poster.";msg("")}
const originalClearForm=clearForm;clearForm=function(){originalClearForm();$("#episodeRows").replaceChildren();setContentType("movie")};
$("#publicationDate").value=new Date().toISOString().slice(0,10);setContentType("movie");$("#resetForm").onclick=clearForm;
function toDb(row){const title=String(row.title||"").trim();if(!title)throw Error("Every imported row must have a movie title.");const categories=Array.isArray(row.categories)?row.categories:String(row.categories||row.category||"").split(/[;,]/).map(x=>x.trim()).filter(Boolean);const slug=String(row.slug||`${slugify(title)}-${crypto.randomUUID().slice(0,8)}`).trim();const date=String(row.publication_date||row.published_at||row.created_at||new Date().toISOString()).slice(0,10);const poster=String(row.poster_url||"").trim();if(poster&&!/^https?:\/\//i.test(poster))throw Error(`Invalid poster URL for ${title}`);const out={title,slug,categories,category:categories.join(", "),poster_url:poster||null,description:String(row.description_html??row.description??""),movie_info:typeof row.movie_info==="string"?(row.movie_info?JSON.parse(row.movie_info):{}):(row.movie_info||{}),content_type:row.content_type==="series"?"series":"movie",episodes:typeof row.episodes==="string"?(row.episodes?JSON.parse(row.episodes):[]):(row.episodes||[]),published_at:date,published:row.published===true||String(row.published).toLowerCase()==="true"||String(row.published)==="1"};if(row.id)out.id=String(row.id);if(row.created_at)out.created_at=row.created_at;if(row.updated_at)out.updated_at=row.updated_at;return out}
async function saveWorkbookToStorage(rows=allAdminPosts){if(!window.XLSX)throw Error("Excel library did not load. Check internet access and refresh.");const exportRows=rows.map(p=>({id:p.id||"",title:p.title||"",slug:p.slug||"",publication_date:p.published_at||"",poster_url:p.poster_url||"",categories:(p.categories||String(p.category||"").split(",").map(x=>x.trim()).filter(Boolean)).join(", "),description_html:p.description||"",movie_info:JSON.stringify(p.movie_info||{}),content_type:p.content_type||"movie",episodes:JSON.stringify(p.episodes||[]),published:!!p.published,created_at:p.created_at||"",updated_at:p.updated_at||""}));const wb=XLSX.utils.book_new();const headers=["id","title","slug","publication_date","poster_url","categories","description_html","movie_info","content_type","episodes","published","created_at","updated_at"];const ws=XLSX.utils.json_to_sheet(exportRows,{header:headers});if(!exportRows.length)XLSX.utils.sheet_add_aoa(ws,[headers],{origin:"A1"});ws["!cols"]=[{wch:38},{wch:32},{wch:42},{wch:16},{wch:48},{wch:28},{wch:80},{wch:80},{wch:12},{wch:26},{wch:26}];XLSX.utils.book_append_sheet(wb,ws,SHEET);const bytes=XLSX.write(wb,{bookType:"xlsx",type:"array"});const file=new Blob([bytes],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});const {error}=await supabase.storage.from(BUCKET).upload(WORKBOOK_PATH,file,{contentType:file.type,upsert:true,cacheControl:"0"});if(error)throw error;status(`Workbook synced · ${rows.length} movies · ${new Date().toLocaleString()}`);return rows.length}
async function checkWorkbook(){const {data,error}=await supabase.storage.from(BUCKET).list("moviesda",{search:"moviesda-content.xlsx"});if(error){status("Workbook storage not configured — run the SQL setup");return}status(data?.some(x=>x.name==="moviesda-content.xlsx")?"Saved workbook found in Supabase Storage":"Workbook not created yet — sync to create it")}
async function loadAllRows(){let result=[],from=0;while(true){const {data,error}=await supabase.from("posts").select("id,title,slug,description,published,created_at,updated_at,published_at,categories,category,poster_url,movie_info,content_type,episodes").order("created_at",{ascending:false}).range(from,from+999);if(error)throw error;result.push(...(data||[]));if(!data||data.length<1000)break;from+=1000}return result}
async function syncAfterChange(){try{await loadPosts();await saveWorkbookToStorage()}catch(e){status("Database saved; workbook sync needs attention: "+(e.message||e))}}

async function fetchBestPosterForTitle(title){
 const query=String(title||"").trim();if(!query)return "";
 const imdbUrl=`https://v3.sg.media-imdb.com/suggestion/x/${encodeURIComponent(query).replace(/%20/g,"_")}.json?includeVideos=0`;
 const urls=[imdbUrl,`https://corsproxy.io/?url=${encodeURIComponent(imdbUrl)}`,`https://api.allorigins.win/raw?url=${encodeURIComponent(imdbUrl)}`];
 const normalize=value=>String(value||"").toLowerCase().replace(/\b(the|a|an)\b/g," ").replace(/\b(19|20)\d{2}\b/g," ").replace(/[^a-z0-9]+/g," ").trim().replace(/\s+/g," ");
 const q=normalize(query),year=query.match(/\b(19|20)\d{2}\b/)?.[0]||"";
 for(const url of urls){
  try{
   const response=await fetch(url,{headers:{Accept:"application/json"},credentials:"omit"});
   if(!response.ok)continue;
   const data=await response.json(),items=(data.d||[]).filter(x=>x?.i?.imageUrl||x?.i?.image?.url||x?.image?.url);
   if(!items.length)continue;
   items.sort((a,b)=>{
    const score=x=>{const name=normalize(x.l||x.title),exact=name===q||q.startsWith(name+" ")||name.startsWith(q+" ");return (exact?10:0)+(year&&String(x.y||"")===year?5:0)-Math.abs(name.length-q.length)/100};
    return score(b)-score(a)
   });
   const best=items[0];return best.i?.imageUrl||best.i?.image?.url||best.image?.url||"";
  }catch(error){console.debug("Automatic poster lookup attempt failed",error)}
 }
 return "";
}

$("#postForm").addEventListener("submit",async e=>{e.preventDefault();const btn=$("#postForm").querySelector('[type="submit"]');btn.disabled=true;msg("Saving…");try{const title=$("#title").value.trim();let poster=$("#posterUrl").value.trim();const date=$("#publicationDate").value,categories=selectedCategories(),html=$("#description").value.trim();if(!title)throw Error("Enter a movie title.");if(!poster){msg("Finding the best IMDb poster automatically…");poster=await fetchBestPosterForTitle(title);if(poster){$("#posterUrl").value=poster;setPosterPreview(poster);msg("Best matching poster found. Saving post…")}else{msg("No automatic poster found; saving without poster.")}}if(!date)throw Error("Choose a publication date.");if(!categories.length)throw Error("Select at least one category.");if(poster&&!/^https?:\/\//i.test(poster))throw Error("Poster URL must start with http:// or https://.");const id=$("#postId").value;
 const normalizeTitle=value=>String(value||"").toLocaleLowerCase().replace(/\s*\((?:19|20)\d{2}\)\s*$/,"").replace(/[^a-z0-9]+/g," ").trim();
 const {data:existingRows,error:duplicateCheckError}=await supabase.from("posts").select("id,title,slug");
 if(duplicateCheckError)throw Error("Could not verify duplicate movies before saving: "+duplicateCheckError.message);
 const duplicate=(existingRows||[]).find(p=>p.id!==id&&normalizeTitle(p.title)===normalizeTitle(title));
 if(duplicate)throw Error(`Duplicate movie blocked: “${duplicate.title}” already exists. Open that movie from All movies and edit it instead.`);
 const slug=$("#postSlug").value||`${slugify(title)}-${crypto.randomUUID().slice(0,8)}`;
 const slugDuplicate=(existingRows||[]).find(p=>p.id!==id&&String(p.slug||"").toLowerCase()===slug.toLowerCase());
 if(slugDuplicate)throw Error(`This movie URL already exists for “${slugDuplicate.title}”. Edit the existing movie instead.`);
 const savedDescription=normalizeDescription(html);let movieInfo={};try{movieInfo=JSON.parse($("#movieInfoJson").value||"{}")}catch{throw Error("Movie information data is invalid. Please fetch it again.")}const contentType=$("#contentType").value||"movie",episodes=contentType==="series"?readEpisodes():[];
 if(contentType==="series"&&!episodes.length)throw Error("Add at least one episode with a player URL.");
 const payload={title,slug,categories,category:categories.join(", "),poster_url:poster||null,description:savedDescription,movie_info:movieInfo,content_type:contentType,episodes,published_at:date,published:$("#published").checked};const result=id?await supabase.from("posts").update(payload).eq("id",id):await supabase.from("posts").insert(payload);if(result.error)throw result.error;msg("Movie saved. Updating Excel workbook…");clearForm();await syncAfterChange();msg("Movie saved successfully; Excel workbook synchronized.")}catch(e){const message=e.message||"Could not save movie.";msg(message);if(message.startsWith("Duplicate movie blocked:")||message.startsWith("This movie URL already exists for ")){alert("DUPLICATE MOVIE — POST NOT PUBLISHED\n\n"+message+"\n\nNo new post was created.")}console.error(e)}finally{btn.disabled=false}});
function edit(p){$("#postId").value=p.id;setContentType(p.content_type||"movie");$("#episodeRows").replaceChildren();(p.episodes||[]).forEach(addEpisodeRow);$("#postSlug").value=p.slug;$("#title").value=p.title||"";$("#posterUrl").value=p.poster_url||"";setPosterPreview(p.poster_url||"");setCategories(p.categories?.length?p.categories:p.category||"");$("#publicationDate").value=(p.published_at||p.created_at||new Date().toISOString()).slice(0,10);$("#description").value=p.description||"";$("#movieInfoJson").value=JSON.stringify(p.movie_info||{});$("#published").checked=!!p.published;$("#formTitle").textContent="Edit movie";previewWrap.hidden=true;msg("Editing selected movie.");window.scrollTo({top:0,behavior:"smooth"})}
function updateBulkUi(){const n=selectedIds.size;$("#selectedCount").textContent=`${n} selected`;$("#bulkPublish").disabled=$("#bulkDraft").disabled=$("#bulkDelete").disabled=n===0}
function renderPosts(){const query=( $("#movieSearch")?.value||"").trim().toLocaleLowerCase();const filtered=allAdminPosts.filter(p=>(p.title||"").toLocaleLowerCase().includes(query));const pageCount=Math.max(1,Math.ceil(filtered.length/ADMIN_PAGE_SIZE));adminPage=Math.min(Math.max(1,adminPage),pageCount);visiblePosts=filtered.slice((adminPage-1)*ADMIN_PAGE_SIZE,adminPage*ADMIN_PAGE_SIZE);postsBox.replaceChildren();if(!filtered.length){postsBox.textContent=query?"No movies match your search.":"No movies added yet.";renderAdminPager(0,0);updateBulkUi();return}for(const p of visiblePosts){const row=document.createElement("div");row.className="admin-post";const pick=document.createElement("input");pick.type="checkbox";pick.className="admin-row-check";pick.checked=selectedIds.has(p.id);pick.setAttribute("aria-label",`Select ${p.title}`);pick.onchange=()=>{pick.checked?selectedIds.add(p.id):selectedIds.delete(p.id);updateBulkUi()};row.append(pick);if(p.poster_url){const img=document.createElement("img");img.src=p.poster_url;img.alt="";row.append(img)}const info=document.createElement("div");info.className="admin-post-info";const title=document.createElement("strong");title.textContent=p.title||"Untitled movie";const small=document.createElement("small");small.textContent=[(p.categories||String(p.category||"").split(",").filter(Boolean)).join(", "),p.published_at||p.created_at?.slice(0,10),p.published?"Published":"Draft"].filter(Boolean).join(" • ");info.append(title,small);const actions=document.createElement("div");actions.className="admin-actions";const vb=document.createElement("button");vb.className="button secondary";vb.textContent="View";vb.onclick=()=>{if(p.slug)window.open(`/post.html?slug=${encodeURIComponent(p.slug)}`,"_blank","noopener,noreferrer")};const eb=document.createElement("button");eb.className="button secondary";eb.textContent="Edit";eb.onclick=()=>edit(p);const db=document.createElement("button");db.className="button secondary";db.textContent="Delete";db.onclick=async()=>{if(!confirm(`Delete “${p.title}”?`))return;const {error}=await supabase.from("posts").delete().eq("id",p.id);if(error)alert(error.message);else await syncAfterChange()};actions.append(vb,eb,db);row.append(info,actions);postsBox.append(row)}$("#selectAllMovies").checked=visiblePosts.length>0&&visiblePosts.every(p=>selectedIds.has(p.id));renderAdminPager(filtered.length,pageCount);updateBulkUi()}
function renderAdminPager(total,pageCount){
 let pager=$("#adminPagination");
 if(!pager){pager=document.createElement("div");pager.id="adminPagination";pager.className="admin-pagination";postsBox.after(pager)}
 pager.replaceChildren();if(!total){pager.hidden=true;return}pager.hidden=false;
 const start=(adminPage-1)*ADMIN_PAGE_SIZE+1,end=Math.min(adminPage*ADMIN_PAGE_SIZE,total);
 const summary=document.createElement("span");summary.className="admin-page-summary";summary.textContent=`Showing ${start}–${end} of ${total} movies`;
 const controls=document.createElement("div");controls.className="admin-page-controls";
 const go=(page)=>{adminPage=Math.min(pageCount,Math.max(1,page));renderPosts();postsBox.scrollIntoView({behavior:"smooth",block:"start"})};
 const makeButton=(label,page,disabled=false,active=false)=>{const b=document.createElement("button");b.type="button";b.className="button small secondary admin-page-button"+(active?" is-current":"");b.textContent=label;b.disabled=disabled;b.setAttribute("aria-label",typeof label==="number"?`Go to page ${label}`:label);if(active)b.setAttribute("aria-current","page");b.onclick=()=>go(page);return b};
 controls.append(makeButton("« First",1,adminPage===1),makeButton("‹ Prev",adminPage-1,adminPage===1));
 // Show a compact window of numbered pages around the current page, with edge pages for quick jumps.
 const pages=new Set([1,pageCount]);for(let n=Math.max(1,adminPage-2);n<=Math.min(pageCount,adminPage+2);n++)pages.add(n);
 let previous=0;for(const page of [...pages].sort((a,b)=>a-b)){if(previous&&page-previous>1){const dots=document.createElement("span");dots.className="admin-page-ellipsis";dots.textContent="…";controls.append(dots)}controls.append(makeButton(String(page),page,false,page===adminPage));previous=page}
 controls.append(makeButton("Next ›",adminPage+1,adminPage===pageCount),makeButton("Last »",pageCount,adminPage===pageCount));
 const jump=document.createElement("form");jump.className="admin-page-jump";jump.setAttribute("aria-label","Jump to page");const input=document.createElement("input");input.type="number";input.min="1";input.max=String(pageCount);input.value=String(adminPage);input.inputMode="numeric";input.setAttribute("aria-label","Page number");const goButton=document.createElement("button");goButton.type="submit";goButton.className="button small secondary";goButton.textContent="Go";jump.append(input,goButton);jump.onsubmit=e=>{e.preventDefault();const value=Number.parseInt(input.value,10);if(Number.isFinite(value))go(value)};
 pager.append(summary,controls,jump);
}
async function loadPosts(){if(busy)return;busy=true;postsBox.textContent="Loading movies…";const countBox=$("#postCount");if(countBox)countBox.textContent="Total movies: loading…";try{allAdminPosts=await loadAllRows();adminPage=1;if(countBox)countBox.textContent=`Total movies available: ${allAdminPosts.length}`;selectedIds=new Set([...selectedIds].filter(id=>allAdminPosts.some(p=>p.id===id)));renderPosts()}catch(error){console.error(error);if(countBox)countBox.textContent="Total movies: unavailable";postsBox.textContent="Could not load movies: "+(error.message||error)}finally{busy=false}}
$("#movieSearch").addEventListener("input",()=>{adminPage=1;renderPosts()});$("#refresh").onclick=loadPosts;
$("#selectAllMovies").onchange=e=>{visiblePosts.forEach(p=>e.target.checked?selectedIds.add(p.id):selectedIds.delete(p.id));renderPosts()};
async function bulkUpdate(changes){const ids=[...selectedIds];if(!ids.length)return;const {error}=await supabase.from("posts").update(changes).in("id",ids);if(error)throw error;selectedIds.clear();await syncAfterChange()}
$("#bulkPublish").onclick=async()=>{try{await bulkUpdate({published:true});status("Selected movies published and workbook synced") }catch(e){alert(e.message)}};
$("#bulkDraft").onclick=async()=>{try{await bulkUpdate({published:false});status("Selected movies unpublished and workbook synced")}catch(e){alert(e.message)}};
$("#bulkDelete").onclick=async()=>{const ids=[...selectedIds];if(!ids.length||!confirm(`Permanently delete ${ids.length} selected movies?`))return;try{const {error}=await supabase.from("posts").delete().in("id",ids);if(error)throw error;selectedIds.clear();await syncAfterChange()}catch(e){alert(e.message)}};
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}
$("#exportExcel").onclick=async()=>{try{if(!window.XLSX)throw Error("Excel library unavailable");await loadPosts();const n=await saveWorkbookToStorage();const {data,error}=await supabase.storage.from(BUCKET).download(WORKBOOK_PATH);if(error)throw error;downloadBlob(data,"moviesda-content.xlsx");status(`Exported and saved ${n} movies`)}catch(e){alert("Excel export failed: "+e.message)}};
$("#downloadWorkbook").onclick=async()=>{try{const {data,error}=await supabase.storage.from(BUCKET).download(WORKBOOK_PATH);if(error)throw error;downloadBlob(data,"moviesda-content.xlsx")}catch(e){alert("No saved workbook yet. Use Sync workbook now first. "+e.message)}};
$("#syncWorkbook").onclick=async()=>{try{status("Syncing workbook…");await loadPosts();const n=await saveWorkbookToStorage();status(`Workbook synchronized · ${n} movies`)}catch(e){status("Sync failed: "+e.message);alert(e.message)}};
$("#importExcel").onclick=()=>$("#excelFile").click();
$("#excelFile").onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{if(!window.XLSX)throw Error("Excel library did not load.");status("Reading Excel workbook…");const wb=XLSX.read(await file.arrayBuffer(),{type:"array",cellDates:false});const ws=wb.Sheets[SHEET]||wb.Sheets[wb.SheetNames[0]];if(!ws)throw Error("The workbook has no worksheet.");const rows=XLSX.utils.sheet_to_json(ws,{defval:"",raw:false});if(!rows.length)throw Error("No movie rows found in the worksheet.");let done=0;for(const row of rows){const payload=toDb(row);const {error}=await supabase.from("posts").upsert(payload,{onConflict:payload.id?"id":"slug"});if(error)throw Error(`Row ${done+2} (${payload.title}): ${error.message}`);done++}await loadPosts();await saveWorkbookToStorage();status(`Imported ${done} movies and synchronized workbook`);alert(`Success: ${done} movie rows imported/updated.`)}catch(e){console.error(e);status("Import failed: "+e.message);alert("Excel import failed: "+e.message)}finally{e.target.value=""}};
