(() => {
  "use strict";
  const SUPABASE_URL = "https://lupnthdkgutpqjsqbgar.supabase.co";
  const SUPABASE_KEY = "sb_publishable_OMKju0wgs54kHq2yxEGlcw_i1IjV0uN";
  const PAGE_SIZE = 100;
  const $ = (s) => document.querySelector(s);
  const grid = $("#movies"), status = $("#status"), search = $("#md-search-input"), more = $("#loadMore");
  if (!grid || !status || !more) { console.error("Moviesda: required homepage elements are missing."); return; }
  const KEY_W="moviesda_watchlist_v1", KEY_H="moviesda_history_v1";
  let rows=[], offset=0, busy=false, exhausted=false, term=new URLSearchParams(location.search).get("q")||"", cat="", requestVersion=0;
  if(search)search.value=term;
  const read=(k)=>{try{return JSON.parse(localStorage.getItem(k)||"[]")}catch{return []}};
  const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
  const node=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
  function details(p){const raw=p.title||"Movie";return {title:raw.replace(/\s*\((?:19|20)\d{2}\)\s*$/,"").trim()||raw,img:p.poster_url||"",url:`/post.html?slug=${encodeURIComponent(p.slug||"")}`}}
  function syncButtons(){document.querySelectorAll(".card-watch").forEach(b=>{const yes=read(KEY_W).some(x=>x.url===b.dataset.url);b.classList.toggle("saved",yes);b.textContent=yes?"✓":"♡";b.setAttribute("aria-label",yes?"Remove from watchlist":"Add to watchlist")})}
  function makeCard(p,i){
    const x=details(p),card=node("article","movie-card"),a=node("a","movie-link"),poster=node("div","poster");
    a.href=x.url;a.title=x.title;
    if(x.img){
      const img=node("img");img.src=x.img;img.alt=x.title;
      img.loading=i===0?"eager":"lazy";img.decoding="async";
      if(i===0)img.fetchPriority="high";
      poster.append(img);
    }else poster.append(node("div","poster-empty","▶"));
    const title=node("h2","movie-title",x.title);
    a.append(poster,title);card.append(a);
    return card;
  }
  async function fetchBestPosterForTitle(title){
    const q=String(title||"").trim();if(!q)return "";
    const imdb=`https://v3.sg.media-imdb.com/suggestion/x/${encodeURIComponent(q).replace(/%20/g,"_")}.json?includeVideos=0`;
    const urls=[imdb,`https://corsproxy.io/?url=${encodeURIComponent(imdb)}`,`https://api.allorigins.win/raw?url=${encodeURIComponent(imdb)}`];
    const norm=s=>String(s||"").toLowerCase().replace(/\\b(the|a|an)\\b/g," ").replace(/\\b(19|20)\\d{2}\\b/g," ").replace(/[^a-z0-9]+/g," ").trim().replace(/\\s+/g," ");
    for(const url of urls){try{const r=await fetch(url,{headers:{Accept:"application/json"},credentials:"omit"});if(!r.ok)continue;const data=await r.json();const items=(data.d||[]).filter(x=>x?.i?.imageUrl||x?.i?.image?.url||x?.image?.url);if(!items.length)continue;const query=norm(q),year=q.match(/\\b(19|20)\\d{2}\\b/)?.[0]||"";items.sort((a,b)=>{const score=x=>{const name=norm(x.l||x.title),exact=name===query||query.startsWith(name+" ")||name.startsWith(query+" ");return (exact?10:0)+(year&&String(x.y||"")===year?5:0)-Math.abs(name.length-query.length)/100};return score(b)-score(a)});const x=items[0];return x.i?.imageUrl||x.i?.image?.url||x.image?.url||""}catch(e){console.debug("Poster lookup failed",e)}}return "";
  }
  function draw(){grid.replaceChildren(...rows.map(makeCard));status.hidden=rows.length>0;status.textContent=rows.length?"":"No published movies found.";more.hidden=exhausted;more.disabled=busy;syncButtons()}
  function makeUrl(useDate=true){
    const u=new URL(SUPABASE_URL+"/rest/v1/posts");
    u.searchParams.set("select","*");u.searchParams.set("published","eq.true");
    u.searchParams.set("order",useDate?"published_at.desc.nullslast,created_at.desc":"created_at.desc");
    u.searchParams.set("limit",String(PAGE_SIZE));u.searchParams.set("offset",String(offset));
    if(term){const safe=term.replace(/[\\%_,().]/g," ").trim();if(safe)u.searchParams.set("or",`(title.ilike.*${safe}*,description.ilike.*${safe}*)`)}
    if(cat)u.searchParams.set("categories",`cs.{${cat.replace(/[{},]/g,"")}}`);
    return u;
  }
  async function request(useDate=true){
    const response=await fetch(makeUrl(useDate),{method:"GET",headers:{apikey:SUPABASE_KEY,Authorization:`Bearer ${SUPABASE_KEY}`,Accept:"application/json"},cache:"no-store"});
    const body=await response.json().catch(()=>null);
    if(!response.ok){const msg=body?.message||body?.hint||body?.details||`HTTP ${response.status}`;const err=new Error(msg);err.code=body?.code;err.status=response.status;throw err}
    if(!Array.isArray(body))throw new Error("Supabase returned an unexpected response. Check the posts table and API settings.");
    return body;
  }
  async function load(reset=false){
    if(busy&&!reset)return;if(!reset&&exhausted)return;
    const version=reset?++requestVersion:requestVersion;
    if(reset){offset=0;rows=[];exhausted=false;grid.replaceChildren()}
    busy=true;more.disabled=true;status.hidden=false;status.textContent="Loading movies…";
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
    try{
      let data;
      try{data=await request(true)}catch(e){
        // Older installations may not have published_at; retry with created_at ordering.
        if(/published_at|column .* does not exist|42703/i.test(e.message))data=await request(false);else throw e;
      }
      if(version!==requestVersion)return;
      rows.push(...data);offset+=data.length;exhausted=data.length<PAGE_SIZE;draw();
    }catch(e){
      if(version!==requestVersion)return;
      status.hidden=false;
      status.textContent=e.name==="AbortError"?"Connection timed out. Check internet access and Supabase project status.":`Movie loading error: ${e.message}`;
      console.error("Moviesda Supabase request failed",e);
    }finally{clearTimeout(timer);if(version===requestVersion){busy=false;more.disabled=false;more.hidden=exhausted}}
  }
  function renderShelf(){const shelf=$("#md-watchlist-shelf"),sgrid=$("#md-watchlist-grid");if(!shelf||!sgrid)return;const data=read(KEY_W);sgrid.replaceChildren();if(!data.length){shelf.style.display="none";return}shelf.style.display="block";data.slice(0,40).forEach(x=>{const item=node("div","md-shelf-item"),a=node("a"),img=node("img"),span=node("span",null,x.title);a.href=x.url;img.src=x.image||"";img.alt=x.title;img.loading="lazy";a.append(img,span);item.append(a);const b=node("button",null,"×");b.type="button";b.onclick=()=>{write(KEY_W,read(KEY_W).filter(y=>y.url!==x.url));renderShelf();syncButtons()};item.append(b);sgrid.append(item)})}
  document.addEventListener("click",e=>{const b=e.target.closest(".card-watch");if(b){e.preventDefault();const a=read(KEY_W),x={url:b.dataset.url,title:b.dataset.title,image:b.dataset.image},i=a.findIndex(y=>y.url===x.url);if(i>=0)a.splice(i,1);else a.unshift(x);write(KEY_W,a.slice(0,100));renderShelf();syncButtons();return}const s=e.target.closest(".card-share");if(s){e.preventDefault();const d={title:s.dataset.title,url:s.dataset.url};if(navigator.share)navigator.share(d).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(d.url).then(()=>s.textContent="✓").catch(()=>prompt("Copy link",d.url));else prompt("Copy link",d.url)}});
  const toggle=$("#md-watchlist-toggle");if(toggle)toggle.onclick=()=>{const s=$("#md-watchlist-shelf");if(s){s.style.display=s.style.display==="block"?"none":"block";if(s.style.display==="block")s.scrollIntoView({behavior:"smooth"})}};
  let timer;if(search)search.addEventListener("input",()=>{clearTimeout(timer);timer=setTimeout(()=>{term=search.value.trim();load(true)},250)});
  const form=$("#md-search-form");if(form)form.addEventListener("submit",e=>{e.preventDefault();term=search?.value.trim()||"";load(true)});
  more.addEventListener("click",()=>load(false));
  function categoryFromLocation(){const m=location.hash.match(/^#category=(.*)$/);if(!m)return "";try{return decodeURIComponent(m[1])}catch{return ""}}
  function applyCategory(next){cat=next||"";const h=$("#heading");if(h)h.textContent=cat?`${cat} Movies`:"Latest Movies";document.querySelectorAll("[data-category]").forEach(a=>{const active=a.dataset.category===cat;a.classList.toggle("active",active);if(active)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});load(true)}
  function navigateCategory(next){const hash=next?`#category=${encodeURIComponent(next)}`:"#latest";if(location.hash!==hash)history.pushState({category:next||""},"",`${location.pathname}${location.search}${hash}`);applyCategory(next)}
  document.querySelectorAll("[data-category]").forEach(a=>a.addEventListener("click",e=>{e.preventDefault();navigateCategory(a.dataset.category||"")}));
  document.querySelectorAll('.main-nav a[href="./"], .brand[href="./"]').forEach(a=>a.addEventListener("click",e=>{e.preventDefault();navigateCategory("")}));
  window.addEventListener("popstate",()=>applyCategory(categoryFromLocation()));window.addEventListener("hashchange",()=>applyCategory(categoryFromLocation()));
  const menu=$("#menu-toggle"),nav=$("#main-navigation");if(menu&&nav){menu.addEventListener("click",()=>{const open=nav.classList.toggle("open");menu.setAttribute("aria-expanded",String(open))});nav.addEventListener("click",e=>{if(e.target.closest("a")){nav.classList.remove("open");menu.setAttribute("aria-expanded","false")}})}
  renderShelf();cat=categoryFromLocation();const heading=$("#heading");if(heading)heading.textContent=cat?`${cat} Movies`:"Latest Movies";const year=$("#year");if(year)year.textContent=new Date().getFullYear();load(true);
})();
