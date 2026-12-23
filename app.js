const API_URL = String(window.MAKNOVELS_API_URL || '').replace(/\/+$/, '');
const THEME_KEY='maknovels_theme';
function renderThemeSettings(){
 const light=document.documentElement.dataset.theme==='light';
 $('themeDark').setAttribute('aria-pressed',String(!light));
 $('themeLight').setAttribute('aria-pressed',String(light));
}
function requestContractInformation(id){
 xs(`<div style="font-size:19px;font-weight:800">Request additional information</div><div class="dim" style="margin:8px 0">Explain what the author needs to provide. The author will see this message.</div><textarea id="contractInformationRequest" class="edtx" maxlength="2000" placeholder="Information required"></textarea><div class="btnrow"><button class="mbtn2" onclick="xc()">Cancel</button><button class="mbtn" style="flex:1;width:auto" onclick="confirmContractInformationRequest('${escAttr(String(id))}')">Send request</button></div>`);
}
async function confirmContractInformationRequest(id){
 const rejectionReason=$('contractInformationRequest')?.value.trim()||'';
 if(!rejectionReason)return showToast('Explain what information is required');
 try{
  await apiFetch('/api/contracts/applications/'+encodeURIComponent(id)+'/review',{method:'POST',body:JSON.stringify({decision:'request_information',rejectionReason})});
  xc();await loadAdminContractApplications();showToast('Information request sent');
 }catch(e){showToast(e&&e.message||'Information request could not be saved')}
}
 async function resubmitContractApplication(id){
  const response=$('applicationResubmission_'+id)?.value.trim()||'';
  if(!response)return showToast('Enter the requested information before resubmitting');
  try{
   await apiFetch('/api/contracts/applications/'+encodeURIComponent(id)+'/resubmit',{method:'POST',body:JSON.stringify({response})});
   await refreshAuthorBooks();
   showToast('Application resubmitted for administrator review');
  }catch(e){showToast(e&&e.message||'Application could not be resubmitted')}
 }
function setTheme(theme){
 if(theme!=='dark'&&theme!=='light')return;
 document.documentElement.dataset.theme=theme;
 try{localStorage.setItem(THEME_KEY,theme)}catch(e){showToast('Theme changed, but could not be saved on this device.')}
 renderThemeSettings();
}
let isLogged=false,primaryNavRequested=false;
function openFreeGemsInfo(){
 xs(`<div style="font-size:20px;font-weight:800">How Free Gems Work</div><div class="dim" style="line-height:1.7;margin-top:12px">Claim your daily check-in once each day. Day 1 gives 2 Gems, Day 2 gives 3, Day 3 gives 5, and a 7-day streak gives 15 Gems plus a badge. Days 4-6 give 5 Gems each.<br><br>Use free Gems to unlock chapters; the unlock cost is shown before you confirm. If you do not have enough, come back tomorrow for free Gems. Contest entry and voting are FREE.</div><button class="mbtn" style="margin-top:16px" onclick="xc()">Got it</button>`);
}
function refreshGemBalanceHeaders(){
 document.querySelectorAll('.phase-h-gem-balance').forEach(el=>el.remove());
 if(!U)return;
 const balance=Math.max(0,Number(U.gems)||0);
 document.querySelectorAll('.view.active .topbar,.view.active .mh .hrow,.mflow.show .mtop,.mflow.show .bkbar').forEach(header=>{
  const chip=document.createElement('button');chip.type='button';chip.className='phase-h-gem-balance';chip.setAttribute('aria-label','Gem balance: '+balance);chip.innerHTML=GEMI+'<span>'+balance+'</span>';chip.onclick=()=>openSub('gemsSub');header.appendChild(chip);
 });
}
if(window.MutationObserver)new MutationObserver(refreshGemBalanceHeaders).observe(document.body,{attributes:true,attributeFilter:['class'],subtree:true});
let readerNotifications=[],readerNotificationUnread=0,dailyRewardState=null,contestList=[],activeContest=null,contestLeaderboard=null;
let contestLeaderboardType='booksByReads';
setInterval(updateContestCountdowns,1000);
window.addEventListener('load',()=>{setTimeout(()=>{const s=document.getElementById('splashScreen');if(s){s.classList.add('hide'); openMain('discoverView'); setTimeout(()=>s.style.display='none',600);}},3500);});
function showToast(m,ms){const t=document.getElementById('toast');t.textContent=m;t.classList.add('show');clearTimeout(window._tt2);window._tt2=setTimeout(()=>t.classList.remove('show'),ms||2500);}
function setPrimaryNavVisibility(show){primaryNavRequested=show;document.getElementById('bottomNav').style.display=show||window.matchMedia('(min-width: 1024px)').matches?'flex':'none'}
window.addEventListener('resize',()=>{document.getElementById('bottomNav').style.display=primaryNavRequested||window.matchMedia('(min-width: 1024px)').matches?'flex':'none'});
function openMain(id){stopAdminChatUpdates();document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));document.getElementById(id).classList.add('active');renderView(id);if(id==='discoverView'||id==='rankView')refreshReaderCatalog();document.querySelectorAll('.bottom div').forEach(d=>d.classList.remove('active'));const m={libraryView:'nav-library',discoverView:'nav-discover',shortsView:'nav-shorts',rankView:'nav-rank',profileView:'nav-profile'};if(m[id])document.getElementById(m[id]).classList.add('active');setPrimaryNavVisibility(!(id.includes('Sub')||id==='loginView'));refreshGemBalanceHeaders();}
function openSub(id){
 if(id==='payinfoSub'||id==='withdrawSub'){showToast('Payments and cash withdrawals are unavailable in Free Gems mode.');return}
 if(['authorSub','adminSub','notificationsSub'].includes(id)&&!U){needAcct('Please sign in or create an account to continue.');return}
 if(id==='authorSub'&&U&&(['admin','superadmin'].includes(U.role)||isPhaseFAdmin())){showToast('Author Center is disabled for admin accounts.');return}
 if(id==='adminSub'&&!isAuthorizedAdmin()){verifyAdminAccess(U).then(ok=>{if(ok)openSub(id);else showToast('Admin access is required')});return}
 if(id==='inboxSub')setTimeout(renderInbox,0);
 if(id==='commentsSub')setTimeout(renderComments,0);
 if(id==='profSub')setTimeout(renderProf,0);
 if(id==='themeSub')renderThemeSettings();
 if(id==='contestSub')setTimeout(renderContests,0);
 if(id==='leaderboardSub')setTimeout(renderLeaderboards,0);
 if(id==='notificationsSub')setTimeout(loadReaderNotifications,0);
 if(id==='gemsSub')setTimeout(renderGems,0);
 if(id==='helpSub')setTimeout(renderHelp,0);
 if(id==='adminSub')setTimeout(renderAdmin,0);
 if(id==='authorSub'){aT='stories';setTimeout(renderAuthor,0)}
 document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
 document.getElementById(id).classList.add('active');
 setPrimaryNavVisibility(false);
 refreshGemBalanceHeaders();
}
let books=[],S={},tmp={},curTab='Style';
const $=i=>document.getElementById(i);
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const escAttr=s=>String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/\r/g,'\\r').replace(/\n/g,'\\n').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const GEN=['Werewolf','Romance','Apocalypse','Mafia','Fantasy','Urban','LGBTQ+','YA/TEEN','Paranormal','Mystery/Thriller','Eastern','Games','History','MM Romance','Sci-Fi','War','System'];
const T={Style:'Action,Adventurous,Comedy,Contemporary,Dark Romance,Drama,Eastern,Fast-Paced Plot,First-Person POV,Girl Power,Mystery,Sweet Love,Third-Person POV,Tragedy,Werewolf,Xianxia,Family Ties,Devoted Love,Survival Game,Finance,Hidden Heir,Winning Her Back,Great Escape,Mecha,Witch,Slow Burn,Enemies to Lovers,Angst,Humor,Epic,Political Intrigue,Found Family,Redemption,Dark Fantasy,Suspense'.split(','),
Character:'Heir/Heiress,Hero/Heroine,Hidden Identity,Hunter,Hybrid,Independent,Intelligent,Lawyer,Luna,Lycan,Mafia,Genius Healer,Nanny,Omega,Playboy,Police,Professor,Rebel,Rogue,Ruthless,Secretary,Slave,Star,Teenager,Triplets,Twins,Vampire,Warrior,Witch / Wizard,War Hero,Beastman,Widow,Possessive,Protective,Optimism,Victim,Paranoid,Decisive,Brave,Sister-in-law,Alpha,Beta,Gamma,Billionaire CEO,Bodyguard,Chosen One,Cold-Hearted,Doctor,Fierce,Genius Baby,Orphan,Plus-Size,Princess,Shifter,Single Mom,Stepmother,Strong Female Lead,Villainess'.split(','),
Setting:'Rise of a War God,Hidden Gift,Harem,Hate to Love,Immortal Hero,Underestimated Son-in-Law,Sudden Fortune,Kingdom Building,Level up,Lit-RPG,Love after Marriage,Love at First Sight,Love-Triangle,Lovers Reunion,Misunderstanding,MxM,Office Relationship,Pregnant,Reborn,Regret,Reject,Revenge,Reverse Harem,Royal,Runaway Partner,Runaway with a Baby,Second Chance,Secret Love,Sports,Stand-In Bride,Academy,Apocalypse,Arranged Marriage,Betrayal,Contract Marriage,Fated Mates,Fake Relationship,Pack War,Rejected Mate,Rebirth Revenge,Moon Pack,Mafia War,Survival,Transmigration,Wolf Awakening'.split(',')};
const HINT={Style:'Pick tags that describe the style and tone of your story.',Character:'Pick tags that describe your main characters.',Setting:'Pick tags that describe the world and plot of your story.'};
const IC={h:'<path d="M12 21s-7-4.6-9.3-9A5.3 5.3 0 0 1 12 6a5.3 5.3 0 0 1 9.3 6c-2.3 4.4-9.3 9-9.3 9z"/>',e:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',t:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h8M12 8v8"/>',b:'<path d="M6 3h12v18l-6-4-6 4z"/>'};
const TIPS={h:'This is the number of people who have added this book to their library',e:'This is the number of people who have viewed the book',t:'This is your word count for the book',b:'This is the number of chapters you have published'};
function tip(el,t){document.querySelectorAll('.tip').forEach(x=>x.remove());const d=document.createElement('span');d.className='tip'+(el.dataset.r?' r':'');d.textContent=t;el.appendChild(d);clearTimeout(window._tt);window._tt=setTimeout(()=>d.remove(),3000)}
document.addEventListener('click',e=>{if(!e.target.closest('.stats div'))document.querySelectorAll('.tip').forEach(x=>x.remove())});
let aT='stories',cal={i:-1,y:null,m:null};
const TITLES={stories:'Stories',calendar:'Calendar',comments:'Comments',income:'Income'};
const pad2=n=>String(n).padStart(2,'0'),dkey=d=>d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());
function maknovelsDayKey(value){
 const date=value instanceof Date?new Date(value.getTime()):new Date(value||Date.now());
 if(Number.isNaN(date.getTime()))return '';
 date.setUTCHours(date.getUTCHours()-16);
 return date.getUTCFullYear()+'-'+pad2(date.getUTCMonth()+1)+'-'+pad2(date.getUTCDate());
}
function aTab(t){aT=t;inc.v=null;renderAuthor()}
function openAuthorBack(){openSub('authorSub');aT='income';renderAuthor()}
function addChapter(n){openCh(n)}
function calMove(d){cal.m+=d;if(cal.m<0){cal.m=11;cal.y--}if(cal.m>11){cal.m=0;cal.y++}renderAuthor()}
const FACE='<svg viewBox="0 0 60 40" width="64"><circle cx="18" cy="12" r="4" fill="#111"/><circle cx="42" cy="12" r="4" fill="#111"/><path d="M14 24 Q30 40 46 24" fill="none" stroke="#111" stroke-width="4" stroke-linecap="round"/></svg>';
function renderOther(b){
 if(aT==='comments'){renderComments(b);return}
 if(aT==='income'){b.innerHTML=incomeHTML();return}
 const mine=myBooks().map(k=>({k,i:books.indexOf(k)}));
 if(cal.i<0||!mine.some(item=>item.i===cal.i))cal.i=mine.length?mine[0].i:-1;
 const ghanaToday=maknovelsDayKey(new Date()).split('-').map(Number),now=new Date(ghanaToday[0],ghanaToday[1]-1,ghanaToday[2]);
 if(cal.y===null){cal.y=now.getFullYear();cal.m=now.getMonth()}
 const selected=books[cal.i],updated=(selected?.chapters||[]).map(chapter=>({
  date:maknovelsDayKey(chapter.upd||chapter.updated_at||chapter.created_at||chapter.pub),
  words:Number(chapter.w||chapter.word_count)||0
 })).filter(chapter=>chapter.date);
 const first=new Date(cal.y,cal.m,1),start=first.getDay(),daysInMonth=new Date(cal.y,cal.m+1,0).getDate();
 const previousMonthDays=new Date(cal.y,cal.m,0).getDate(),monthKey=cal.y+'-'+pad2(cal.m+1),todayKey=maknovelsDayKey(new Date());
 let cells='';
 for(let i=0;i<start;i++)cells+=`<div class="cd off">${previousMonthDays-start+1+i}</div>`;
 for(let day=1;day<=daysInMonth;day++){
  const key=monthKey+'-'+pad2(day),hasUpdate=updated.some(item=>item.date===key);
  cells+=`<div class="cd${hasUpdate?' up':''}${key===todayKey?' td':''}">${day}${hasUpdate?'<span class="dot"></span>':''}</div>`;
 }
 for(let day=1;day<=(7-(start+daysInMonth)%7)%7;day++)cells+=`<div class="cd off">${day}</div>`;
 const words=updated.filter(item=>item.date.startsWith(monthKey)).reduce((sum,item)=>sum+item.words,0);
 b.innerHTML=`<div class="ctitle">${selected?esc(selected.title):'Writing calendar'}</div>${mine.length>1?`<select class="csel" onchange="cal.i=+this.value;renderAuthor()">${mine.map(item=>`<option value="${item.i}" ${item.i===cal.i?'selected':''}>${esc(item.k.title)}</option>`).join('')}</select>`:''}<div class="cmon"><b onclick="calMove(-1)">‹</b>${first.toLocaleDateString('en-US',{month:'long',year:'numeric'})}<b onclick="calMove(1)">›</b></div><div class="dim" style="text-align:center;margin:0 0 6px"><span style="color:var(--orange)">${fmt(words)}</span> words updated this month</div><div class="cgrid">${['SUN','MON','TUE','WED','THU','FRI','SAT'].map(day=>`<div class="cw">${day}</div>`).join('')}${cells}</div><div class="dim" style="margin-top:18px;display:flex;align-items:center;gap:8px"><span class="dot" style="margin:0"></span>${selected?'Writing updated':'Updates will appear when you edit a chapter'}</div>`;
}
let cb=-1,ctab='d',ed=null,inc={y:null,m:null};
const wc=t=>t.trim()?t.trim().split(/\s+/).length:0;
const pubs=k=>(k.chapters||[]).filter(c=>c.st==='p');
const wordsOf=k=>pubs(k).reduce((a,c)=>a+c.w,0);
const fmt=n=>n>=1000?(n/1000).toFixed(1).replace(/\.0$/,'')+'K':String(n);
const MO=['Jan.','Feb.','Mar.','Apr.','May','Jun.','Jul.','Aug.','Sep.','Oct.','Nov.','Dec.'];
const fdt=s=>{const d=new Date(s);return MO[d.getMonth()]+' '+d.getDate()+', '+d.getFullYear()+' '+d.toTimeString().slice(0,8)};
function applyContract(n){const k=books[n];if(wordsOf(k)<5000){showToast('At least 5000 words are required for the contract application.');return}if(k.applied)return;cf={bi:n,step:1,d:{}};$('warn').classList.add('show')}
function openCh(n){cb=n;ctab='d';$('chTitle').textContent=books[n].title;$('chflow').classList.add('show');renderCh()}
function closeCh(){$('chflow').classList.remove('show');renderAuthor()}
function chTab(t){ctab=t;renderCh()}
function renderCh(){const k=books[cb],l=(k.chapters||[]).filter(c=>c.st===ctab).slice().reverse();$('ctD').classList.toggle('on',ctab==='d');$('ctP').classList.toggle('on',ctab==='p');$('chList').innerHTML=l.length?l.map(c=>`<div class="chi" ${c.st==='d'?`onclick="editCh('${c.id}')"`:''}><div style="display:flex;justify-content:space-between;align-items:center"><div class="chn">${esc(c.t)}</div><span onclick="event.stopPropagation();chMenu('${c.id}')" style="color:var(--orange);font-size:22px;padding:0 6px;cursor:pointer">···</span></div><div class="dim" style="margin:6px 0">Words: <span style="color:#fff">${fmt(c.w)}</span></div><div class="dim" style="margin:0">${c.sched&&c.st==='d'?'<span style="color:var(--orange)">Scheduled: '+fdt(c.sched)+'</span>':fdt(c.pub||c.upd)}</div></div>`).join(''):`<div class="dim" style="text-align:center;padding:70px 20px;font-size:14px">${ctab==='d'?'No drafts yet':'No published chapters yet'}</div>`}
function newCh(){ed={id:null};$('edT').value='';$('edX').value='';edCount();$('edflow').classList.add('show')}
function editCh(id){const c=books[cb].chapters.find(x=>x.id===id);ed={id};$('edT').value=c.t;$('edX').value=c.x;edCount();$('edflow').classList.add('show')}
function edCount(){$('edX').style.color='';$('edMsg').style.display='none';const w=wc($('edX').value);$('edW').textContent=w;$('edW').style.color=w>=700?'var(--orange)':'inherit'}
async function persist(st,scheduledAt){const k=books[cb];k.chapters=k.chapters||[];const x=$('edX').value;let c=ed.id&&k.chapters.find(q=>q.id===ed.id);if(!c){c={id:Date.now().toString(36)};k.chapters.push(c)}c.t=$('edT').value.trim()||('Chapter '+k.chapters.length);c.x=x;c.w=wc(x);c.st=(c.st==='p'&&st==='d')?'p':st;c.upd=new Date().toISOString();if(c.st==='p'&&!c.pub)c.pub=c.upd;ed.id=c.id;
 if(!U||!k.bookId){showToast('Save the book to the MakNovels server before saving chapters.');return false}
 const chapterNumber=Number(c.chapter_number)||k.chapters.indexOf(c)+1;
 try{
  const result=await apiFetch('/api/books/'+encodeURIComponent(k.bookId)+'/chapters/'+chapterNumber,{method:'PUT',body:JSON.stringify({title:c.t,content:c.x,status:c.st==='p'?'published':'draft',is_free:c.is_free===undefined?chapterNumber<=5:c.is_free,gem_cost:c.gem_cost===undefined?(chapterNumber<=5?0:5):c.gem_cost})});
  c.serverId=String(result.chapter.id);c.chapter_number=Number(result.chapter.chapter_number);saveState();return true;
 }catch(e){showToast(e&&e.message||'Chapter could not sync to the server');return false}
}
async function saveExit(){if($('edT').value.trim()||$('edX').value.trim()){if(!await persist('d'))return;ctab='d'}$('edflow').classList.remove('show');renderCh()}
function openRel(){const w=wc($('edX').value);$('rBook').textContent=books[cb].title;$('rW').textContent=w;$('rNote').style.display=w<700?'block':'none';$('rPub').disabled=w<700;if($('rSch'))$('rSch').value='';$('rsheet').classList.add('show')}
async function relSave(){if(!await persist('d'))return;{const v=$('rSch')&&$('rSch').value,c=books[cb].chapters.find(x=>x.id===ed.id);if(c){if(v&&c.st==='d')c.sched=Date.parse(v);else delete c.sched}}ctab='d';$('rsheet').classList.remove('show');$('edflow').classList.remove('show');renderCh();showToast('Saved to drafts')}
async function relPub(){if(wc($('edX').value)<700)return;{const r=chkText(books[cb],$('edX').value);if(r){$('rsheet').classList.remove('show');edFlag(r);return}}if(!await persist('p'))return;ctab='p';$('rsheet').classList.remove('show');$('edflow').classList.remove('show');renderCh();showToast('Chapter published')}
function incMove(d){inc.m+=d;if(inc.m<0){inc.m=11;inc.y--}if(inc.m>11){inc.m=0;inc.y++}renderAuthor()}
function incomeHTML(){return `<div class="bcard"><b>Free publishing is open to everyone.</b><div class="dim" style="line-height:1.6;margin-top:8px">There are no cash earnings or withdrawals in Free Gems mode. Publish for free, share your stories, and grow your readers.</div></div>`}
function incomeHTMLLegacy(){
 const now=new Date();if(inc.y===null){inc.y=now.getFullYear();inc.m=now.getMonth()}
 myBooks().forEach(k=>{if(qualifies(k)&&!k.bonusAt)k.bonusAt=dkey(now)});
 const q=myBooks().filter(qualifies),pre=inc.y+'-'+pad2(inc.m+1),mq=q.filter(k=>k.bonusAt&&k.bonusAt.startsWith(pre)),usd=n=>'$'+n.toFixed(2);
 if(inc.v){const sign=inc.v==='sign',list=sign?q:myBooks().filter(k=>k.signed&&k.contract==='Exclusive');
  return `<div class="cmon" style="margin:4px 0 16px"><b onclick="inc.v=null;renderAuthor()">‹</b><span style="font-size:17px">${sign?'Signing Bonus':'Monthly Streak Bonus'}</span><span style="width:40px"></span></div>`+list.map(k=>`<div class="bcard" style="display:flex;align-items:center;gap:14px"><img src="${k.cover}" style="width:54px;height:72px;border-radius:6px;object-fit:cover"><div style="flex:1;font-weight:700;word-break:break-word">${esc(k.title)}</div><b style="color:var(--orange);font-size:18px">${usd(sign?100:150)}</b></div>`).join('')}
 const C=[['Signing Bonus',mq.length*100,mq.length,'#FF7A18','#ff4d2d'],['Revenue Share',0,0,'#ff9a2e','#e8590c'],['Monthly Streak Bonus',mq.length*150,mq.length,'#c2410c','#7c2d12'],['Finish Bonus',0,0,'#ffb02e','#ff7a18'],['Reader Tips',0,0,'#2a2a2a','#4a2c12'],['Paid Chapter Income',0,0,'#ff6b1a','#8a2f00'],['Milestone Bonus',0,0,'#e8590c','#431407'],['Contest Prize',0,0,'#ffa94d','#d9480f'],['Referral Bonus',0,0,'#3a3a3a','#ff7a18']];
 return `<div style="display:flex;align-items:center;justify-content:space-between"><div class="dim" style="margin:0;font-size:14px">Total Revenue: <span style="color:#fff">${usd(q.length*250)}</span></div><button class="signin-btn" onclick="openSub('payinfoSub')">Payment Info</button></div><div class="bcard" style="margin:14px 0 0;display:flex;align-items:center;justify-content:space-between"><div><div class="dim" style="margin:0;font-size:12px">Available balance</div><b style="font-size:24px">${usd(avail(U))}</b></div><button class="cbtn" onclick="openSub('withdrawSub')">Withdraw</button></div><div class="cmon" style="margin:18px 0 8px"><b onclick="incMove(-1)">‹</b><span style="font-size:22px">${pre}</span><b onclick="incMove(1)">›</b></div><div style="display:flex;justify-content:space-between;align-items:baseline"><span class="dim" style="margin:0;font-size:14px">Month Revenue</span><b style="font-size:24px">${usd(mq.length*250)}</b></div><div class="dim">Latest Update At ${MO[now.getMonth()].replace('.','')},${now.getDate()},${now.getFullYear()}</div><div style="margin-top:14px">${C.map((c,i)=>`<div class="icard" onclick="incTap(${i})" style="background:radial-gradient(circle at 88% 8%,rgba(255,255,255,.16) 0 70px,transparent 71px),linear-gradient(135deg,${c[3]},${c[4]})"><div class="n">${c[0]}</div><div class="a"><small>$</small>${c[1].toFixed(2)}</div><div class="w">${c[2]} work(s)</div><span class="ch">›</span></div>`).join('')}</div><div class="rv">BY BOOK</div>${myBooks().length?myBooks().map(k=>`<div class="bcard" style="display:flex;justify-content:space-between;align-items:center"><span style="min-width:0;word-break:break-word">${esc(k.title)}</span><b style="color:var(--orange)">${usd(qualifies(k)?250:0)}</b></div>`).join(''):''}`}
let cf={bi:-1,step:1,d:{}};
const qualifies=k=>k.signed&&k.contract==='Exclusive'&&false; // MAB requires 20 server-recorded active days
const NOTES=['','This is the money gained from your share of the revenue your book earns from reader purchases and subscriptions.','','This is the money gained from finishing your book and reaching the planned length you promised in your contract.','This is the money gained from tips and gifts that readers send to show their support for your story.','This is the money gained when readers unlock your paid chapters with their gems.','This is the money gained from reaching reader milestones, like views and library adds.','This is the money gained from winning or placing in Maknovels writing contests.','This is the money gained from inviting new authors who sign a contract with Maknovels.'];
function note(t){showToast(t,4500)}
function incTap(i){const sg=myBooks().filter(k=>k.signed),q=myBooks().filter(qualifies);
 if(i===0){if(!sg.length)return note('Signing bonus is available for a fully signed Exclusive contract.');if(!sg.some(k=>k.contract==='Exclusive'))return note('Only exclusive books are eligible for the signing bonus.');inc.v='sign';renderAuthor();return}
 if(i===2){if(q.length){inc.v='mab';renderAuthor();return}return note('Only exclusive books are eligible for the Monthly Streak Bonus.')}
 note(NOTES[i])}
function toggleCt(){const b=books[menuIdx];b.contract=(b.contract||'Exclusive')==='Exclusive'?'Non-Exclusive':'Exclusive';b.bonusAt='';$('asheet').classList.remove('show');renderAuthor()}
const DOCS=['ID card',"Driver's License",'Passport'];
const COUNTRIES='Nigeria,Ghana,Kenya,South Africa,Cameroon,Uganda,Tanzania,United States,Canada,United Kingdom,India,Pakistan,Philippines,Indonesia,Malaysia,Brazil,Mexico,Germany,France,Spain,Italy,Australia,Other'.split(',');
const PHONE_CODES={Nigeria:'+234',Ghana:'+233',Kenya:'+254','South Africa':'+27',Cameroon:'+237',Uganda:'+256',Tanzania:'+255','United States':'+1',Canada:'+1','United Kingdom':'+44',India:'+91',Pakistan:'+92',Philippines:'+63',Indonesia:'+62',Malaysia:'+60',Brazil:'+55',Mexico:'+52',Germany:'+49',France:'+33',Spain:'+34',Italy:'+39',Australia:'+61'};
function setPhoneCode(country){const code=PHONE_CODES[country];if(!code)return;cf.d.code=code;const field=$('f_code');if(field)field.value=code}
const stepper=n=>`<div class="stp">${[1,2,3,4].map(i=>`<div class="sc ${i<n?'dn':i===n?'cur':''}">${i<n?'✓':i}</div>${i<4?`<div class="sl ${i<n?'dn':''}"></div>`:''}`).join('')}</div>`;
const LB=(t,req=true)=>`<div class="fl">${req?'<i>*</i>':''}${t}</div>`;
const IN=(id,ph='',t='text')=>`<input id="f_${id}" class="tin" type="${t}" placeholder="${ph}" value="${esc(cf.d[id]||'')}" oninput="cf.d.${id}=this.value">`;
const SEL=(id,o,ph='Select')=>`<select id="f_${id}" class="tin" onchange="cf.d.${id}=this.value${id==='country'?';setPhoneCode(this.value)':''}"><option value="">${ph}</option>${o.map(x=>`<option ${cf.d[id]===x?'selected':''}>${esc(x)}</option>`).join('')}</select>`;
const PLUS='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 8v8M8 12h8"/></svg>';
const UP=(k,w)=>`<div class="upw" id="u_${k}"><div class="upb">${cf.d[k]?cf.d[k+'Mime']==='application/pdf'?'<div class="dim" style="text-align:center;padding:24px">PDF uploaded</div>':`<img src="${esc(cf.d[k])}" alt="Uploaded ID document">`:''}</div><div class="upl">${PLUS}<span>Click to upload the ${w==='front'?'front image of the document':w==='back'?'back image of the document':'photo page of the passport'}</span></div><input type="file" accept="image/jpeg,image/png,application/pdf" onchange="cUp('${k}',this)"></div>`;
const btns=l=>`<div class="btnrow"><button class="mbtn2" onclick="cBack()">Back</button><button class="mbtn" style="flex:1;width:auto" onclick="cNext()">${l}</button></div>`;
function startContract(){$('warn').classList.remove('show');$('cflow').classList.add('show');['imgF','imgB'].forEach(k=>{delete cf.d[k];delete cf.d[k+'Ref'];delete cf.d[k+'Mime']});if(U){cf.d.pen=U.pen;cf.d.email=U.email;cf.d.real=U.fullName||''}cStep(1)}
async function cUp(k,inp){
 const f=inp.files&&inp.files[0];if(!f)return;
 if(!['image/jpeg','image/png','application/pdf'].includes(f.type)){inp.value='';return showToast('Upload a JPG, PNG or PDF document')}
 if(f.size>10*1024*1024){inp.value='';return showToast('Document image must be under 10 MB')}
 const book=books[cf.bi];
 if(!book||!book.bookId){inp.value='';return showToast('Save this book to MakNovels before uploading contract documents')}
 const side=cf.d.doctype==='Passport'?'passport':k==='imgF'?'front':'back';
 const form=new FormData();form.append('bookId',String(book.bookId));form.append('side',side);form.append('document',f);
 try{
  const result=await apiFetch('/api/contracts/documents',{method:'POST',body:form});
  const document=result.document||{};
  if(!document.id||!document.validated)throw new Error('The server did not validate the ID document.');
  if(cf.d[k]&&cf.d[k].startsWith('blob:'))URL.revokeObjectURL(cf.d[k]);
  cf.d[k]=URL.createObjectURL(f);cf.d[k+'Ref']=document.id;cf.d[k+'Mime']=document.mimeType;
  cStep(cf.step,true);showToast('ID document uploaded securely');
 }catch(e){showToast(e&&e.message||'ID document upload failed')}
 finally{inp.value=''}
}
async function pickC(el,v){cf.d.ctype=v;el.parentElement.querySelectorAll('.mchip').forEach(c=>c.classList.toggle('on',c===el));const contractType=v==='Exclusive Contract'?'exclusive':'non_exclusive';try{const result=await apiFetch('/api/contracts/form-config/'+contractType);cf.d.formConfig=result.config||null;cf.d.exclusivityAcknowledged=false;if(contractType==='exclusive')cf.d.link='';cStep(cf.step,true)}catch(e){showToast(e.message||'Could not load contract fields')}}
function cStep(n,keep){cf.step=n;const d=cf.d,k=books[cf.bi],dt=d.doctype||'ID card',two=dt!=='Passport';let x='';
 if(n===1)x=`<div class="ph">Personal Info</div>${stepper(1)}${LB('Email address')}${IN('email','name@example.com','email')}${LB('Real name')}${IN('real')}${LB('Pen name')}${IN('pen')}${LB('Facebook username',false)}${IN('fb')}${LB('Type of document')}${SEL('doctype',DOCS)}${LB('Document number')}${IN('docnum')}<button class="mbtn" style="margin:36px auto 16px;display:block;width:60%" onclick="cNext()">Next</button>`;
 if(n===2)x=`<div class="ph">Personal Info</div>${stepper(2)}${LB(dt)}${UP('imgF',two?'front':'photo')}${two?UP('imgB','back'):''}${LB('Country of Residence')}${SEL('country',COUNTRIES)}${LB('Permanent address')}${IN('addr')}${LB('City')}${IN('city')}${LB('State')}${IN('state')}${LB('Postal or zip code')}${IN('zip')}${LB('Age')}<div class="mchip ${d.age?'on':''}" id="f_age" onclick="cf.d.age=!cf.d.age;this.classList.toggle('on')">I am above 21 years of age</div>${LB('Telephone number')}<div style="display:flex;gap:10px"><div style="width:110px">${IN('code','+234','tel')}</div><div style="flex:1">${IN('phone','','tel')}</div></div>${btns('Next')}`;
 if(n===3)x=`<div class="ph">Book Info</div>${stepper(3)}${LB('Book Title')}<div class="tin" style="color:var(--gray)">${esc(k.title)}</div>${LB('Intended Contract')}<div class="mchips" id="f_ctype">${['Exclusive Contract','Non-Exclusive Contract'].map(c=>`<div class="mchip ${d.ctype===c?'on':''}" onclick="pickC(this,'${c}')">${c}</div>`).join('')}</div>${d.ctype==='Exclusive Contract'?`<div class="mchip ${d.exclusivityAcknowledged?'on':''}" id="f_exclusivity" onclick="cf.d.exclusivityAcknowledged=!cf.d.exclusivityAcknowledged;this.classList.toggle('on')">I understand this book will be exclusive to MakNovels</div>`:''}${LB('Synopsis')}<div class="rdo">${esc(k.syn||'')}</div>${LB('Outline',false)}<textarea id="f_outline" class="edtx" placeholder="An outline helps our editors to evaluate how successful this story will be." oninput="cf.d.outline=this.value;$('ow').textContent=wc(this.value)">${esc(d.outline||'')}</textarea><div class="dim" style="text-align:right"><span id="ow">${wc(d.outline||'')}</span> / 120000 words</div>${btns('Next')}`;
 if(n===4)x=`<div class="ph">Book Info</div>${stepper(4)}${d.ctype==='Non-Exclusive Contract'?`${LB('Existing publishing platform link')}${IN('link','https://example.com/your-book')}`:''}${LB('Planned Length')}${SEL('plen',['Under 50k','50k - 100k','100k - 200k','200k - 500k','500k+'])}${LB('Avg. Chapter Words')}${SEL('avgw',['700 - 1,099 words','1,100 - 1,499 words','1,500 - 2,999 words','3,000+ words'])}${LB('Update Rate')}${SEL('rate',['1 - 2 chaps/week','3 - 7 chaps/week','8+ chaps/week'])}${btns('Complete')}`;
 if(n===5){const R=(l,v)=>`<div class="rl">${l}</div><div class="rvv2">${esc(String(v||'None'))}</div>`,P=k=>cf.d[k+'Mime']==='application/pdf'?'<div class="dim">PDF document uploaded</div>':`<img class="rim" src="${esc(cf.d[k]||'')}" alt="Uploaded ID document">`;x=`<div class="ph">Confirm Your Details</div><div class="rc">${R('Email address',d.email)}${R('Real name',d.real)}${R('Pen name',d.pen)}${R('Facebook username',d.fb)}${R('Type of document',dt)}${R('Document number',d.docnum)}</div><div class="rc"><div class="rl">${dt}</div>${P('imgF')}${two?P('imgB'):''}${R('Country of Residence',d.country)}${R('Permanent address',d.addr)}${R('City',d.city)}${R('State',d.state)}${R('Postal or zip code',d.zip)}${R('Age','I am above 21 years of age')}${R('Telephone number',d.code+' '+d.phone)}</div><div class="rc">${R('Book Title',k.title)}${R('Intended Contract',d.ctype)}${d.ctype==='Exclusive Contract'?R('Exclusivity','Acknowledged'):R('Existing publishing platform',d.link)}${R('Synopsis',k.syn)}${R('Outline',d.outline)}</div><div class="rc">${R('Planned Length',d.plen)}${R('Avg. Chapter Words',d.avgw)}${R('Update Rate',d.rate)}</div><label style="display:flex;gap:10px;margin-top:22px;font-size:13px;color:var(--gray);align-items:flex-start"><input type="checkbox" ${d.agree?'checked':''} onchange="cf.d.agree=this.checked" style="margin-top:3px;accent-color:#FF7A18"><span>I have read and agree to the <b style="color:var(--orange)" onclick="event.preventDefault();legal('author')">Author Agreement</b>.</span></label><div class="btnrow"><button class="mbtn2" onclick="cBack()">Back</button><button class="mbtn" style="flex:1;width:auto" onclick="cSubmit()">Submit</button></div>`}
 const st=$('cflow').scrollTop;$('cBody').innerHTML=x;$('cflow').scrollTop=keep?st:0}
function cMissing(n){const d=cf.d,m=[],need=(id,l)=>{if(!String(d[id]||'').trim())m.push(['f_'+id,l])};
 if(n===1){need('email','Email address');need('real','Real name');need('pen','Pen name');need('doctype','Type of document');need('docnum','Document number');if(d.email&&!d.email.includes('@'))m.push(['f_email','a valid email address'])}
 if(n===2){if(!d.imgF&&!d.imgFRef)m.push(['u_imgF','Document image'+(d.doctype==='Passport'?'':' (front)')]);if(d.doctype!=='Passport'&&!d.imgB&&!d.imgBRef)m.push(['u_imgB','Document image (back)']);need('country','Country');need('addr','Permanent address');need('city','City');need('state','State');need('zip','Postal or zip code');if(!d.age)m.push(['f_age','Age confirmation']);need('code','Country code');need('phone','Telephone number')}
 if(n===3){need('ctype','Intended contract');if(d.ctype==='Exclusive Contract'&&!d.exclusivityAcknowledged)m.push(['f_exclusivity','Exclusivity acknowledgement']);const w=wc(d.outline||'');if(w>120000)m.push(['f_outline','Outline (at most 120000 words)'])}
 if(n===4){if(d.ctype==='Non-Exclusive Contract')need('link','Existing publishing platform link');need('plen','Planned length');need('avgw','Avg. chapter words');need('rate','Update rate')}
 return m}
function cNext(){document.querySelectorAll('.err').forEach(e=>e.classList.remove('err'));const m=cMissing(cf.step);if(m.length){m.forEach(([id])=>{const e=$(id);e&&e.classList.add('err')});const nm=m.map(x=>x[1]);showToast('Please fill in: '+nm.slice(0,4).join(', ')+(nm.length>4?' and '+(nm.length-4)+' more':''),3500);const f=$(m[0][0]);f&&f.scrollIntoView({block:'center'});return}cStep(cf.step+1)}
function cBack(){cf.step>1?cStep(cf.step-1):$('cflow').classList.remove('show')}
function viewContractOffer(bookIndex){
 const book=books[bookIndex];if(!book||!book.contractId||!book.contractAgreement)return showToast('Contract offer is not available');
 xs(`<div style="font-size:20px;font-weight:800">Contract offer · ${esc(book.title)}</div><div class="dim" style="margin:8px 0 12px">Review the complete terms. Signing is recorded by the MakNovels server.</div><div style="max-height:55vh;overflow:auto;white-space:pre-wrap;line-height:1.6;padding:12px;border:1px solid var(--border);border-radius:10px">${esc(book.contractAgreement)}</div><label style="display:flex;gap:8px;align-items:flex-start;margin:14px 0;font-size:13px"><input id="contractAcceptance" type="checkbox" style="margin-top:3px"><span>I have reviewed and accept these contract terms.</span></label><button class="mbtn" onclick="if(!$('contractAcceptance').checked)return showToast('Please confirm that you accept the terms');openSignaturePad('${escAttr(book.contractId)}','author')">Continue to sign</button>`);
}
function viewSavedContract(bookIndex){
 const book=myBooks()[bookIndex];if(!book||!book.contractAgreement)return showToast('Contract copy is not available');
 const signature=(image,label,name,date)=>image?`<div style="margin-top:12px"><b>${label}: ${esc(name||'')}</b><div class="dim">${date?new Date(date).toLocaleString():''}</div><img alt="${label} signature" src="data:image/png;base64,${image}" style="display:block;max-width:100%;height:80px;object-fit:contain;background:#fff;border-radius:6px;margin-top:6px"></div>`:'';
 const history=book.contractHistory.map(item=>`<div class="dim" style="margin-top:6px">${esc(item.status)} · ${item.created_at?new Date(item.created_at).toLocaleString():''}${item.note?' · '+esc(item.note):''}</div>`).join('');
 xs(`<div style="font-size:20px;font-weight:800">Agreement · ${esc(book.title)}</div><div style="max-height:48vh;overflow:auto;white-space:pre-wrap;line-height:1.6;padding:12px;border:1px solid var(--border);border-radius:10px;margin-top:10px">${esc(book.contractAgreement)}</div>${signature(book.authorSignature,'Author',book.authorSignedName,book.authorSignedAt)}${signature(book.administratorSignature,'Administrator',book.administratorSignedName,book.administratorSignedAt)}<div style="margin-top:12px"><b>Contract history</b>${history}</div><button class="mbtn2" style="width:100%;margin-top:12px;flex:none" onclick="xc()">Close</button>`);
}
function declineContractOffer(contractId){
 xs(`<div style="font-size:19px;font-weight:800">Decline this contract offer?</div><div class="dim" style="margin:8px 0 16px;line-height:1.5">The offer will be closed and MakNovels will be notified.</div><button class="mbtn" style="background:#b42332;color:#fff" onclick="confirmDeclineContractOffer('${escAttr(String(contractId))}')">Decline offer</button><button class="mbtn2" style="width:100%;margin-top:10px;flex:none" onclick="xc()">Keep offer</button>`);
}
async function confirmDeclineContractOffer(contractId){
 try{
  await apiFetch('/api/contracts/contracts/'+encodeURIComponent(contractId)+'/decline',{method:'POST',body:JSON.stringify({})});
  xc();await refreshAuthorBooks();showToast('Contract offer declined');
 }catch(e){showToast(e&&e.message||'Contract offer could not be declined')}
}
async function cSubmit(){
 if(!cf.d.agree)return showToast('Please accept the Author Agreement');
 const book=books[cf.bi],d=cf.d;
 if(!book||!book.bookId)return showToast('Save this book to MakNovels before submitting');
 const documentIds=d.doctype==='Passport'?[d.imgFRef]:[d.imgFRef,d.imgBRef];
 if(documentIds.some(id=>!id))return showToast('Upload all required identity documents before submitting');
 const contractType=d.ctype==='Exclusive Contract'?'exclusive':'non_exclusive';
 const details={
  email:d.email,fullName:d.real,penName:d.pen,facebookUsername:d.fb||'',
  documentType:d.doctype,documentNumber:d.docnum,country:d.country,
  address:d.addr,city:d.city,state:d.state,postalCode:d.zip,
  ageConfirmed:d.age===true,phoneCountryCode:d.code,phoneNumber:d.phone,
  plannedLength:d.plen,averageChapterWords:d.avgw,updateRate:d.rate,
  outline:d.outline||'',externalLink:d.link||'',
  exclusivityAcknowledged:d.ctype==='Exclusive Contract'?d.exclusivityAcknowledged===true:false
 };
 try{
  const result=await apiFetch('/api/contracts/applications',{method:'POST',body:JSON.stringify({
   bookId:book.bookId,contractType,agreementAccepted:true,details,documentIds
  })});
  book.applied=true;book.applicationId=String(result.application.id);book.applicationStatus=result.application.status;
  $('cflow').classList.remove('show');cf={bi:-1,step:1,d:{}};saveState();renderAuthor();
  showToast('Contract application submitted securely');
 }catch(e){showToast(e&&e.message||'Contract application could not be submitted')}
}
let signatureTouched=false;
function openSignaturePad(contractId, role='author'){
 signatureTouched=false;
 xs(`<div style="font-size:19px;font-weight:800;margin-bottom:8px">${role==='author'?'Author':'Administrator'} signature</div><div class="dim" style="margin:0 0 12px;font-size:13px">Draw your signature with a mouse or finger.</div><canvas id="signatureCanvas" width="360" height="180" style="width:100%;height:180px;border:1px solid var(--border);border-radius:10px;background:#fff;touch-action:none"></canvas><label style="display:flex;gap:8px;align-items:flex-start;margin:12px 0;font-size:13px"><input id="signatureAccepted" type="checkbox" style="margin-top:3px"> <span>${role==='author'?'I accept and agree to the contract terms shown before this signature step.':'I reviewed the complete contract and confirm the administrator signature section.'}</span></label><div class="btnrow" style="margin-top:12px"><button class="mbtn2" onclick="clearSignature()">Clear</button><button class="mbtn" style="flex:1;width:auto" onclick="submitSignature('${contractId}','${role}')">Sign contract</button></div>`);
 setTimeout(()=>{
  const c=$('signatureCanvas'); if(!c)return; const ctx=c.getContext('2d'); ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.strokeStyle='#111';ctx.lineWidth=3;ctx.lineCap='round';let drawing=false;
  const pos=e=>{const r=c.getBoundingClientRect(),p=e.touches?e.touches[0]:e;return{x:(p.clientX-r.left)*c.width/r.width,y:(p.clientY-r.top)*c.height/r.height}};
  c.onpointerdown=e=>{drawing=true;signatureTouched=true;const p=pos(e);ctx.beginPath();ctx.moveTo(p.x,p.y)};
  c.onpointermove=e=>{if(!drawing)return;const p=pos(e);ctx.lineTo(p.x,p.y);ctx.stroke()};
  c.onpointerup=c.onpointerleave=()=>{drawing=false};
 },0);
}
function clearSignature(){const c=$('signatureCanvas');if(!c)return;signatureTouched=false;const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height)}
async function submitSignature(contractId,role){
 const c=$('signatureCanvas');if(!c)return showToast('Signature pad unavailable');
 if(!signatureTouched)return showToast('Draw your signature before continuing');
 if(!$('signatureAccepted')?.checked)return showToast('Confirm the contract terms before signing');
 const data=c.toDataURL('image/png');
 try{
  const admin=role==='editor',path=admin?'/api/contracts/admin/contracts/':'/api/contracts/contracts/';
  await apiFetch(path+encodeURIComponent(contractId)+'/sign',{method:'POST',body:JSON.stringify({signature:data,accepted:true})});
  xc();showToast(admin?'Contract countersigned':'Contract signed');await refreshAuthorBooks();
  if(isAuthorizedAdmin())await loadContractApplications();
 }catch(e){showToast(e&&e.message||'Contract could not be signed')}
}
let dTab='Discover',rTab='ALL',rType=0,sTab='Home',sColl=0,sChip='All',libTab='read',libFilter='all',libMode='grid',libEdit=false,libSel=[],lib=[],hist=[],prog={},seenMsgs=0,rec=[],lang='English',curMain='discoverView',ibFrom='profileView',sT='Books',rdId='',rdI=0,_au=[],readerProgressTimer=null;
const DT=['Discover','New','Romance','Werewolves','Fantasy','MM','Urban'],DG={Romance:'Romance',Werewolves:'Werewolf',Fantasy:'Fantasy',MM:'MM Romance',Urban:'Urban'},RT=['ALL',...GEN],ST=['Home','Selected','New Arrivals'];
const sgn=()=>books.filter(k=>k.contractStatus==='signed'&&!k.hidden&&!k.short);
const gid=k=>k.id||(k.id=Date.now().toString(36)+Math.random().toString(36).slice(2,6));
const byId=i=>books.find(k=>k.id===i);
const pen=k=>k.pen||(k.app&&k.app.pen)||'Maknovels Author';
const vw=k=>Number(k.view_count)||(k.viewers||[]).length;
const topN=(a,n)=>a.slice().sort((x,y)=>vw(y)-vw(x)).slice(0,n);
const newest=a=>a.slice().sort((x,y)=>(y.signedAt||'').localeCompare(x.signedAt||''));
const alltags=k=>Object.values(k.tags||{}).flat();
const tagOf=k=>alltags(k)[0]||k.genre||'';
const ico=p=>`<svg viewBox="0 0 24 24">${p}</svg>`;
const P={srch:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',gift:'<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M12 8v13M5 13v7h14v-7M12 8c-2-4-6-3-5 0M12 8c2-4 6-3 5 0"/>',globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',flame:'<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4 0-6 1-9z"/>'};
function inboxMsgs(){return U?U.msgs:[]}
function renderInbox(){const b=$('inboxBody');if(!U){b.innerHTML='<div class="ae" style="min-height:50vh"><div class="dim" style="text-align:center;margin-bottom:16px">Sign in to see your messages.</div><button class="cbtn" onclick="openAuth(\'in\')">Sign in</button></div>';return}b.innerHTML=U.msgs.length?U.msgs.map(m=>`<div class="bcard" style="${m.r?'':'border-color:var(--orange)'}"><b>${esc(m.t)}</b><div class="dim" style="margin-top:6px;font-size:13px;line-height:1.5">${esc(m.b)}</div><div class="dim" style="font-size:11px;margin-top:8px">${new Date(m.at).toLocaleString()}</div></div>`).join(''):'<div class="dim" style="text-align:center;padding:60px 0">No messages yet</div>';U.msgs.forEach(m=>m.r=true)}
function openInbox(){ibFrom=curMain;openSub('inboxSub')}
function inboxBack(){const f=ibFrom;ibFrom='profileView';openMain(f)}
const giftHTML=()=>{const n=unreadMsgs();return `<div class="hic" onclick="openInbox()">${ico(P.gift)}${n?`<span class="bdg">${n}</span>`:''}<span>Rewards</span></div>`};
const langHTML=()=>`<div class="hic" onclick="openLang()">${ico(P.globe)}<span>${lang}</span></div>`;
function xs(h){$('xbox').innerHTML=h;$('xsheet').classList.add('show')}
function xc(){$('xsheet').classList.remove('show')}
function infoSheet(t,b,n){xs(`<div style="font-size:19px;font-weight:800;margin-bottom:10px">${t}</div><div class="dim" style="font-size:14px;line-height:1.6;margin:0">${b}</div>${n?`<div class="pgtxt" style="font-size:16px;margin:18px 0">${n}</div>`:''}<button class="mbtn" style="margin-top:8px" onclick="xc()">Got it</button>`)}
function openLang(){xs(`<div style="font-size:19px;font-weight:800;margin-bottom:6px">Language Setting</div>${['English','Français','Español','Português'].map(l=>`<div class="mitem" onclick="${l==='English'?"lang='English';xc();renderView(curMain)":"note('"+l+" is coming soon')"}">${l}<span class="radio ${l===lang?'on':''}"></span></div>`).join('')}`)}
function openCats(){xs(`<div style="font-size:19px;font-weight:800;margin-bottom:12px">Categories</div><div style="display:flex;flex-wrap:wrap;gap:10px">${GEN.map((g,i)=>`<div class="fchip" onclick="catGo(${i})">${g}</div>`).join('')}</div>`)}
function catGo(i){xc();closeSearch();const g=GEN[i],l=Object.keys(DG).find(x=>DG[x]===g);if(l){dTab=l;openMain('discoverView')}else{rTab=g;rType=0;openMain('rankView')}}
const ITEM={
 rank:(k,i)=>`<div class="ri" onclick="openBook('${gid(k)}')"><div class="rnb"><img class="cv" src="${k.cover}"><span class="rn${i<3?' g'+(i+1):''}">${i+1}</span></div><div class="rit"><b>${esc(k.title)}</b><span class="tg">${esc(tagOf(k))} · ${fmt(vw(k))} Views</span></div></div>`,
 grid:k=>`<div class="gi" onclick="openBook('${gid(k)}')"><img class="cv" src="${k.cover}"><div class="gt">${esc(k.title)}</div><div class="gg">${esc(tagOf(k))}</div></div>`,
 list:k=>`<div class="li" onclick="openBook('${gid(k)}')"><img class="cv" src="${k.cover}"><div class="rit"><b>${esc(k.title)}</b><div class="sy">${esc(k.syn||'')}</div><span class="tg">${esc(alltags(k).slice(0,2).join(' · '))} · ${fmt(vw(k))} Views</span></div></div>`,
 rl:(k,i)=>`<div class="li" onclick="openBook('${gid(k)}')"><div class="rnb"><img class="cv" src="${k.cover}"><span class="rn${i<3?' g'+(i+1):''}">${i+1}</span></div><div class="rit"><b>${esc(k.title)}</b><div class="sy">${esc(k.syn||'')}</div><span class="tg">${esc(alltags(k).slice(0,2).join(' · '))} · <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="#FF7A18" stroke-width="2">${P.flame}</svg> ${fmt(vw(k))}</span></div></div>`};
const SK={
 rank:n=>Array(n).fill('<div class="ri"><div class="rnb"><div class="cv sk"></div></div><div class="rit" style="flex:1"><i class="skl sk w90"></i><i class="skl sk w50"></i></div></div>').join(''),
 grid:n=>Array(n).fill('<div class="gi"><div class="cv sk"></div><i class="skl sk w80"></i><i class="skl sk w50"></i></div>').join(''),
 list:n=>Array(n).fill('<div class="li"><div class="cv sk"></div><div class="rit"><i class="skl sk w90"></i><i class="skl sk w50"></i><i class="skl sk w90"></i></div></div>').join('')};
function sec(title,type,arr,n,more,msg){const has=arr.length>0;let b;
 if(type==='rank')b=`<div class="r2">${has?arr.slice(0,n).map((k,i)=>ITEM.rank(k,i)).join(''):SK.rank(n)}</div>`;
 else if(type==='grid')b=`<div class="g4">${has?arr.slice(0,n).map(ITEM.grid).join(''):SK.grid(n)}</div>`;
 else if(type==='hrow')b=`<div class="hr">${has?arr.slice(0,n).map(ITEM.grid).join(''):SK.grid(n)}</div>`;
 else b=has?arr.slice(0,n).map(ITEM.list).join(''):SK.list(n);
 return `<div class="sec"><div class="sh"><b>${title}</b>${more||''}</div>${b}${has?'':`<div class="nbk">${msg||'New stories coming soon - Be the first author'}</div>`}</div>`}
function mhead(id,tabs,cur,fn,gift){return `<div class="mh"><div class="hrow"><div class="spill" onclick="openSearch()">${ico(P.srch)}Search...</div>${gift?giftHTML():''}${langHTML()}</div><div class="tabsx" id="${id}">${tabs.map((t,i)=>`<div class="tx ${t===cur?'on':''}" onclick="${fn}(${i})">${t}</div>`).join('')}</div></div>`}
function streakProgressHTML(streak){
 const day=Number(streak)>0?((Number(streak)-1)%7)+1:0;
 return Array.from({length:7},(_,i)=>{
  const complete=i<day,active=i===day&&day<7;
  return `<div style="flex:1;text-align:center;padding:8px 2px;border-radius:8px;background:${complete?'rgba(255,122,24,.2)':'var(--card2)'};border:1px solid ${active?'var(--orange)':'var(--border)'}"><div style="font-size:10px;color:#aaa">Day ${i+1}</div><div style="font-size:13px;margin-top:3px">${complete?'✓':active?'Today':'·'}</div></div>`;
 }).join('');
}
function readerHomeRewardsHTML(){
 if(!U)return '';
 const s=dailyRewardState||{};
 const checked=s.checkedIn===true;
 return `<div class="bcard" style="margin:12px 14px 0;padding:14px"><div style="display:flex;justify-content:space-between;align-items:center"><b>Daily Gems</b><span style="color:var(--orange);font-weight:800">${Number(s.streak)||0} day streak</span></div><div style="display:flex;gap:6px;margin-top:12px">${streakProgressHTML(s.streak)}</div><div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px"><span class="dim" style="margin:0;font-size:12px">${checked?'Claimed today':`Ready · ${Number(s.nextRewardGems)||2} Gems`}</span><button class="cbtn" style="padding:8px 14px" onclick="checkIn()">${checked?'Checked in':'Check-in'}</button></div><div class="dim" style="font-size:11px;margin-top:8px">A new check-in day starts at 4:00 PM Ghana time.</div></div>`;
}
async function loadDailyRewardStatus(){
 if(!U)dailyRewardState=null;
}
async function loadReaderNotifications(){
 try{
  const result=await apiFetch('/api/reader/notifications');
  readerNotifications=(result.notifications||[]).map(n=>({
   id:String(n.id),title:n.title,body:n.body,read:Boolean(n.read_at),
   createdAt:new Date(n.created_at),
   data:{page:n.page,applicationType:n.application_type,applicationId:n.application_id,bookId:n.linked_book_id||n.target_book_id}
  }));
  readerNotificationUnread=Number(result.unreadCount)||readerNotifications.filter(n=>!n.read).length;
  renderReaderNotifications();
  const badge=$('notificationBadge');
  if(badge){
   badge.textContent=readerNotificationUnread;
   badge.style.display=readerNotificationUnread?'inline-block':'none';
  }
 }catch(e){
  readerNotifications=[];
 }
}
function notificationTarget(item){
 const page=item&&item.data&&item.data.page;
 if(page==='book'&&item.data.bookId){const book=books.find(candidate=>String(candidate.bookId||candidate.id)===String(item.data.bookId));if(book)openBook(book.id);else openMain('discoverView')}
 else if(page==='contracts'){aT='stories';openSub('authorSub');renderAuthor()}
 else if(page==='gems')openSub('gemsSub');
 else if(page==='contest'||page==='contests')openSub('contestSub');
 else if(item&&item.data&&item.data.contestId)openContestDetails(item.data.contestId);
 else if(page==='comments')openMain('discoverView');
 else openSub('notificationsSub');
}
async function markReaderNotification(id){
 const item=readerNotifications.find(n=>n.id===id);
 if(!item)return;
 if(!item.read)readerNotificationUnread=Math.max(0,readerNotificationUnread-1);
 item.read=true;
 try{
  await apiFetch('/api/reader/notifications/'+encodeURIComponent(id)+'/read',{method:'POST'});
 }catch(e){
  await loadReaderNotifications();
 }
 renderReaderNotifications();
 const badge=$('notificationBadge');
 if(badge){
  badge.textContent=readerNotificationUnread;
  badge.style.display=readerNotificationUnread?'inline-block':'none';
 }
 notificationTarget(item);
}
function renderReaderNotifications(){
 const body=$('notificationsBody');if(!body)return;
 body.innerHTML=readerNotifications.length?readerNotifications.map(n=>`<div class="bcard" style="${n.read?'opacity:.65':''};cursor:pointer" onclick="markReaderNotification('${esc(n.id)}')"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(String(n.title||'Notification'))}</b><span style="color:${n.read?'#888':'var(--orange)'};font-size:11px">${n.read?'Read':'NEW'}</span></div><div class="dim" style="margin-top:7px">${esc(String(n.body||''))}</div><div class="dim" style="font-size:11px;margin-top:8px">${n.createdAt&&n.createdAt.toDate?esc(n.createdAt.toDate().toLocaleString()):''}</div></div>`).join(''):'<div class="dim" style="text-align:center;padding:35px 10px">You have no notifications.</div>';
}
const ctr=id=>{const t=$(id),a=t&&t.querySelector('.on');if(a)t.scrollLeft=a.offsetLeft-t.clientWidth/2+a.clientWidth/2};
function dSet(i){dTab=DT[i];renderView('discoverView');window.scrollTo(0,0)}
function rSetT(i){rTab=RT[i];renderView('rankView')}function rSetY(i){rType=i;renderView('rankView')}
function sSet(i){sTab=ST[i];renderView('shortsView')}
function renderView(id){curMain=id;const v=$(id);if(!v)return;
 if(id==='discoverView'){v.innerHTML=mhead('dtabs',DT,dTab,'dSet',true)+readerHomeRewardsHTML()+discBody();ctr('dtabs')}
 else if(id==='libraryView')v.innerHTML=libHTML();
 else if(id==='shortsView'){v.innerHTML=mhead('stabs',ST,sTab,'sSet',false)+shortBody();ctr('stabs')}
 else if(id==='rankView'){v.innerHTML=rankHTML();ctr('rtabs')}else if(id==='profileView')renderProfile();refreshGemBalanceHeaders()}
function discBody(){const s=vis(),n=newest(s);
 if(dTab==='Discover'){const featured=n.filter(k=>k.featured||k.discoverySection==='Discover');return (featured.length?sec('Featured on MakNovels','hrow',featured,4):'')+sec('Top Picks','rank',topN(s,8),8)+sec('Fresh Picks','grid',n,8)+sec('Exclusive Reads','hrow',n.filter(k=>k.contract==='Exclusive'),4)+authSec()}
 if(dTab==='New'){const curated=n.filter(k=>k.discoverySection==='New'),feed=curated.length?curated:n.filter(k=>!k.discoverySection);const f=feed[0];
  const ft=f?`<div class="ft" onclick="openBook('${gid(f)}')"><img class="cv" src="${f.cover}"><div class="fint">${esc(f.syn||'')}</div></div><div style="font-size:19px;font-weight:700;margin:12px 0 8px">${esc(f.title)}</div><div style="display:flex;align-items:center;justify-content:space-between"><div>${alltags(f).slice(0,2).map(t=>`<span class="chip2">${esc(t)}</span>`).join('')}</div><button class="cbtn" onclick="openBook('${f.id}')">Read Now</button></div>`:`<div class="ft"><div class="cv sk" style="width:150px;height:200px"></div><div class="fint sk" style="background:#1c1c1c"></div></div><i class="skl sk w80" style="height:16px;margin:14px 0"></i><i class="skl sk w50"></i>`;
  return `<div class="sec"><div class="sh"><b>Best Newcomers</b></div>${ft}${f?'':'<div class="nbk">New stories coming soon - Be the first author</div>'}</div>`+sec('More Newcomers','hrow',feed.slice(1),4)+sec('Trending','rank',topN(s,6),6)+sec('Picks for you','list',favSort(feed),10)}
 const g=s.filter(k=>k.discoverySection?k.discoverySection===dTab:k.genre===DG[dTab]);
 return sec('Most Read','rank',topN(g,6),6)+sec("Editors' Picks",'hrow',newest(g),4)+sec('Completed','rank',topN(g.filter(k=>k.completed),6),6)+sec('Picks For You','list',newest(g),10)}
function rankHTML(){const ty=['Bestsellers','Rising Stars','Completed','Hottest New',"Readers' Choice",'Exclusive'];let a=sgn();if(rTab!=='ALL')a=a.filter(k=>k.genre===rTab);
 const age=k=>k.signedAt?(Date.now()-new Date(k.signedAt))/864e5:9999;
 if(rType===1)a=a.filter(k=>age(k)<=30);if(rType===2)a=a.filter(k=>k.completed);if(rType===3)a=a.filter(k=>age(k)<=7);if(rType===5)a=a.filter(k=>k.contract==='Exclusive');
 a=a.slice().sort((x,y)=>rType===4?(y.hearts||0)-(x.hearts||0):vw(y)-vw(x)).slice(0,100);
 return mhead('rtabs',RT.map(t=>t),rTab,'rSetT',false).replace('Search...','Search...')+`<div class="rk"><div class="rside">${ty.map((t,i)=>`<div class="rs ${i===rType?'on':''}" onclick="rSetY(${i})">${t}</div>`).join('')}</div><div class="rmain"><div class="dim" style="margin:12px 0 0;font-size:12px">Top 100 · ranked by views</div>${a.length?a.map(ITEM.rl).join(''):SK.list(5)+'<div class="nbk">New stories coming soon - Be the first author</div>'}</div></div>`}
const pctOf=k=>{const n=pubs(k).length;return n&&prog[k.id]!==undefined?Math.round((prog[k.id]+1)/n*100):0};
function libT(t){libTab=t;libEdit=false;libSel=[];renderView('libraryView')}
function libF(f){libFilter=f;renderView('libraryView')}
function libHTML(){const ids=libTab==='read'?lib:hist;let it=ids.map(byId).filter(Boolean).filter(k=>libFilter==='all'||(libFilter==='shorts'?k.short:!k.short));
 const head=`<div class="mh"><div class="hrow" style="justify-content:space-between"><div style="display:flex;gap:22px;font-size:20px"><span class="tx ${libTab==='read'?'on':''}" onclick="libT('read')">Reading</span><span class="tx ${libTab==='viewed'?'on':''}" onclick="libT('viewed')">Viewed</span></div><div style="display:flex;gap:6px">${giftHTML()}<div class="hic" onclick="openLmenu()">${ico(P.menu)}<span>Menu</span></div></div></div><div class="hrow" style="padding:8px 0 12px">${['all','novels','shorts'].map(f=>`<div class="fchip ${libFilter===f?'on':''}" onclick="libF('${f}')">${f[0].toUpperCase()+f.slice(1)}</div>`).join('')}<div class="spill" onclick="openSearch()" style="padding:8px 12px">${ico(P.srch)}Search...</div></div></div>`;
 let b;
 if(!it.length)b=`<div class="ae" style="min-height:50vh"><div class="pgtxt" style="font-size:19px;margin-top:0">${libFilter==='shorts'?'No Shorts yet':libTab==='read'?'Your library is empty':'Nothing viewed yet'}</div><div class="dim" style="text-align:center;max-width:260px;margin:10px 0 18px;font-size:13px">${libFilter==='shorts'?'Shorts will show up here.':'Open a book from Discover and add it to your library.'}</div><button class="cbtn" onclick="openMain('discoverView')">Go to Discover</button></div>`;
 else{const last=libTab==='read'?(byId(hist.find(i=>lib.includes(i)))||it[0]):null;
  const ban=last?`<div class="sec" style="padding:10px;display:flex;gap:12px;cursor:pointer;margin:0 14px 4px" onclick="openBook('${gid(last)}')"><img class="cv" style="width:54px;height:72px" src="${last.cover}"><div class="rit"><span class="tg" style="margin:0 0 4px">Continue reading</span><b>${esc(last.title)}</b><div class="sy" style="-webkit-line-clamp:2">${esc(last.syn||'')}</div></div></div>`:'';
  const act=k=>libEdit?`libSelT('${gid(k)}')`:`openBook('${gid(k)}')`,on=k=>libSel.includes(k.id);
  b=ban+`<div class="dim" style="padding:6px 16px 0;margin:0">${it.length} book${it.length>1?'s':''}</div>`+(libMode==='grid'?`<div class="lg">${it.map(k=>`<div class="gi" onclick="${act(k)}"><img class="cv" src="${k.cover}">${libTab==='read'?`<span class="pgb">${pctOf(k)}%</span>`:''}${libEdit?`<span class="ck ${on(k)?'on':''}"></span>`:''}<div class="gt">${esc(k.title)}</div></div>`).join('')}</div>`:`<div style="padding:0 14px">${it.map(k=>`<div class="li" onclick="${act(k)}"><img class="cv" src="${k.cover}"><div class="rit"><b>${esc(k.title)}</b><div class="sy">${esc(k.syn||'')}</div>${libTab==='read'?`<span class="tg">Progress ${pctOf(k)}%</span>`:''}</div>${libEdit?`<span class="ck ${on(k)?'on':''}" style="position:static;flex-shrink:0"></span>`:''}</div>`).join('')}</div>`)}
 return head+b+(libEdit?`<div class="ebar"><button class="mbtn2" onclick="libEdit=false;libSel=[];renderView('libraryView')">Cancel</button><button class="mbtn" style="flex:1;width:auto" onclick="libRem()">Remove (${libSel.length})</button></div>`:'')}
function libSelT(id){libSel=libSel.includes(id)?libSel.filter(x=>x!==id):[...libSel,id];renderView('libraryView')}
async function libRem(){const selected=libSel.slice();try{await Promise.all(selected.map(id=>{const book=byId(id);if(!book||!book.bookId)return Promise.resolve();return apiFetch(libTab==='read'?'/api/reader/library/'+encodeURIComponent(book.bookId):'/api/reader/history/'+encodeURIComponent(book.bookId),{method:'DELETE'})}))}catch(e){showToast(e.message||'Library changes could not be saved');await loadReaderData();return}if(libTab==='read')lib=lib.filter(id=>!selected.includes(id));else hist=hist.filter(id=>!selected.includes(id));libSel=[];libEdit=false;syncU();saveState();renderView('libraryView')}
function openLmenu(){const I=p=>`<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#FF7A18" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
 xs([['wait','<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>','Wait For Free Chapter'],['lang','<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>','Language Setting'],['viewed','<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>','Viewed'],['edit','<path d="M4 20h4L19 9l-4-4L4 16z"/>','Edit Books'],['mode','<path d="M4 6h16M4 12h16M4 18h16"/>',libMode==='grid'?'List Mode':'Grid Mode']].map(m=>`<div class="mitem" onclick="lmAct('${m[0]}')">${I(m[1])}${m[2]}</div>`).join('')+`<div class="mitem" style="justify-content:center;color:var(--orange);border-bottom:0" onclick="xc()">Cancel</div>`)}
function lmAct(a){xc();if(a==='wait')infoSheet('Wait For Free Chapter','Some chapters unlock for free after a short wait. Books you are waiting on will be listed here, so you can come back when the next chapter is ready.','No books waiting yet');if(a==='lang')openLang();if(a==='viewed')libT('viewed');if(a==='edit'){libEdit=true;libSel=[];renderView('libraryView');if(!(libTab==='read'?lib:hist).length)note('Add a book to your library first, then you can remove books here')}if(a==='mode'){libMode=libMode==='grid'?'list':'grid';renderView('libraryView')}}
function openSearch(){up('srflow');renderSearch();setTimeout(()=>$('sq').focus(),150)}
function closeSearch(){$('srflow').classList.remove('show')}
function sCommit(){const q=$('sq').value.trim();if(q)rec=[q,...rec.filter(x=>x!==q)].slice(0,8);renderSearch()}
function sPickI(i){$('sq').value=rec[i];renderSearch()}
function sAu(i){$('sq').value=_au[i];sT='Books';renderSearch()}
function renderSearch(){const raw=$('sq').value.trim(),q=raw.toLowerCase(),b=$('sbody'),s=[...sgn(),...shorts()];$('sx').style.display=raw?'block':'none';s.forEach(gid);
 if(!q){const t9=topN(s,9);b.innerHTML=(rec.length?`<div class="sh" style="margin-bottom:8px"><b style="font-size:15px">Recent searches</b><span onclick="rec=[];renderSearch()">Clear</span></div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px">${rec.map((x,i)=>`<div class="fchip" onclick="sPickI(${i})">${esc(x)}</div>`).join('')}</div>`:'')+`<div class="sec" style="margin:14px 0"><div class="sh"><b>Novel Ranking</b><span onclick="closeSearch();openMain('rankView')">More ›</span></div>${t9.length?t9.map(ITEM.rl).join(''):SK.list(3)}${t9.length?'':'<div class="nbk">New stories coming soon - Be the first author</div>'}</div>${shortRankHTML()}`;return}
 const ti=k=>k.title.toLowerCase(),au=k=>pen(k).toLowerCase(),words=q.split(/\s+/).filter(w=>w.length>=3);
 const ex=s.filter(k=>ti(k)===q),am=s.filter(k=>au(k).includes(q)&&!ex.includes(k)).sort((a,c)=>upd(c)-upd(a)),used=new Set([...ex,...am]);
 const sc=k=>{let n=0;if(ti(k).includes(q))n+=60;words.forEach(w=>{if(ti(k).includes(w))n+=20;if((alltags(k).join(' ')+' '+(k.genre||'')).toLowerCase().includes(w))n+=8;if((k.syn||'').toLowerCase().includes(w))n+=3});return n};
 const rest=s.filter(k=>!used.has(k)).map(k=>[k,sc(k)]).filter(x=>x[1]>0).sort((a,c)=>c[1]-a[1]||vw(c[0])-vw(a[0])).map(x=>x[0]);
 const list=[...ex,...am,...rest],names=[...new Set(s.filter(k=>au(k).includes(q)).map(pen))];
 const cards=names.map(p=>{const st=auStyle(p);return `<div class="li" onclick="openAuthor(${ai(p)})"><div class="av" style="background:linear-gradient(135deg,hsl(${st.h},85%,60%),hsl(${st.h2},85%,50%))">${esc(p[0].toUpperCase())}</div><div class="rit"><b>${hl(p,raw)}</b><span class="tg">Author · ${books.filter(k=>pen(k)===p&&!k.short).length} book(s)</span></div><span style="color:var(--orange);font-size:22px">›</span></div>`}).join('');
 b.innerHTML=`<div class="sec" style="margin:0;padding:6px 14px">${cards}${list.length?list.map(k=>ITEM.sr(k,raw)).join(''):(names.length?'':'<div class="dim" style="text-align:center;padding:50px 0">No books or authors found</div>')}</div>`}
let bkMore=false,bkCh=false,bkId='',Z=51,fol={},folg=[],myRate={};
const AN=[],AS={},HUES=[];
const ai=p=>{let i=AN.indexOf(p);if(i<0){AN.push(p);i=AN.length-1}return i};
const visualSeed=s=>{let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0};
const upd=k=>Math.max(0,...(k.chapters||[]).map(c=>Date.parse(c.pub||c.upd||'')||0),Date.parse(k.signedAt||'')||0);
const hl=(t,q)=>{if(!q)return esc(t);const re=new RegExp('('+q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','gi');return t.split(re).map((p,i)=>i%2?`<mark class="hl">${esc(p)}</mark>`:esc(p)).join('')};
ITEM.sr=(k,q)=>`<div class="li" onclick="openBook('${gid(k)}')"><img class="cv" src="${k.cover}"><div class="rit"><b style="font-size:17px">${hl(k.title,q)}</b><div class="sy" style="-webkit-line-clamp:2">${hl(k.syn||'',q)}</div><span class="tg" style="color:var(--gray)">${esc(alltags(k).slice(0,4).join(' · '))}</span></div></div>`;
const mine=k=>!!U&&k.authorId===U.id;
function up(id){const OV=['srflow','bkflow','rdflow','auflow'];Z=OV.some(i=>$(i).classList.contains('show'))?Math.min(Z+1,68):51;$(id).style.zIndex=Z;$(id).classList.add('show')}
function auGender(p){const a=books.filter(k=>pen(k)===p&&!k.short).map(k=>k.aud),f=a.filter(x=>x==='Female').length,m=a.filter(x=>x==='Male').length;return m>f?'M':'F'}
const AFONT={F:["'Great Vibes',cursive","'Dancing Script',cursive","'Pacifico',cursive","'Cinzel Decorative',serif","'Playfair Display',serif","'Satisfy',cursive"],M:["'Bangers',cursive","'Orbitron',sans-serif","'Permanent Marker',cursive","'Righteous',sans-serif","'Special Elite',monospace","'Oswald',sans-serif"]};
const GT={Werewolf:'wolf',Romance:'rose',Mafia:'neon',Apocalypse:'ember',System:'cyber',Fantasy:'aurora',Urban:'sea','LGBTQ+':'candy','YA/TEEN':'garden',Paranormal:'lake','Mystery/Thriller':'space',Eastern:'garden',Games:'cyber',History:'lake','MM Romance':'aurora','Sci-Fi':'space',War:'ember',Other:'aurora'};
const TNAME={garden:'Enchanted Garden',aurora:'Aurora Dreams',candy:'Candy Sky',lake:'Moonlit Lake',rose:'Rose Gold Dusk',neon:'Neon City',ember:'Ember Forge',space:'Deep Space',sea:'Storm Sea',wolf:'Wolf Moon',cyber:'Cyber Grid'};
const MOODN={dark:'Dark & brooding',light:'Light & sweet',fast:'Fast-paced',calm:'Slow & dreamy'};
const DARKT=['Dark Romance','Tragedy','Revenge','Betrayal','Angst','Dark Fantasy','Reject','Regret','Victim','Ruthless'],LIGHTT=['Comedy','Sweet Love','Humor','Found Family','Girl Power','Optimism','Love at First Sight','Second Chance'],FASTT=['Action','Fast-Paced Plot','Survival Game','Adventurous','Level Up','Hunter','Warrior'];
const AH={};
function auStyle(p){const bs=books.filter(k=>pen(k)===p&&!k.short),g=auGender(p);
 if(!AH[p]){const x=visualSeed(p),R=g==='F'?[[290,350],[160,200],[20,45]]:[[195,255],[85,155],[355,360]],r=R[x%3];let hh=r[0]+(x>>>3)%(r[1]-r[0]+1);while(HUES.some(u=>Math.abs(u-hh)<9))hh=(hh+11)%360;HUES.push(hh);AH[p]={h:hh,x}}
 const {h,x}=AH[p],gc={};bs.forEach(k=>{const t=GT[k.genre]||'aurora';gc[t]=(gc[t]||0)+1+(k.signed?.5:0)});const prefUser=users.find(u=>u.pen===p),prefs=prefUser&&Array.isArray(prefUser.favs)?prefUser.favs:[];prefs.forEach((g,i)=>{const t=GT[g]||'aurora';gc[t]=(gc[t]||0)+(prefs.length-i)*1.5});
 const ks=Object.keys(gc).sort((a,b)=>gc[b]-gc[a]),key=ks[0]||'aurora',key2=ks[1]||'',tags=bs.flatMap(alltags),cnt=a=>tags.filter(t=>a.includes(t)).length,dark=cnt(DARKT),light=cnt(LIGHTT),fast=cnt(FASTT),chs=bs.flatMap(pubs),avgW=chs.length?chs.reduce((a,c)=>a+c.w,0)/chs.length:0;
 const mood=dark>light&&dark>=fast&&dark>0?'dark':light>=dark&&light>fast?'light':fast>0?'fast':'calm',F=AFONT[g];
 const fx=mood==='fast'?'glitch':mood==='dark'?(key==='ember'?'fire':'ink'):mood==='light'?'shimmer':(avgW>1500?'glow':FX[key]);
 const anim=mood==='fast'?0:mood==='light'?2:mood==='dark'?3:(x>>>11)%6,dur=mood==='fast'?1.1:mood==='light'?1.5:mood==='dark'?2.8:avgW>1500?2.6:2;
 return {g,h,h2:(h+35+(x>>>5)%50)%360,font:F[(x>>>7)%F.length],anim,dur,fx,mood,key,key2,th:[TNAME[key],key],th2:key2?TNAME[key2]:'',lt:mood==='dark'?9:mood==='light'?20:14,ch:(g==='F'?['✦','★','♥','✧','❀']:['◆','✦','▲','✹','☾'])[(x>>>14)%5]}}
const EX={garden:()=>fall('❀',false,5),aurora:()=>star(10),candy:()=>fall('✿',true,5),lake:()=>star(10),rose:()=>fall('✦',true,5),neon:()=>star(8),ember:()=>fall('✹',true,6),space:()=>star(14),sea:()=>fall('○',true,5),wolf:()=>star(8),cyber:()=>fall('0',true,6)};
function authSec(){const s=vis(),ns=[...new Set(s.map(pen))].map(p=>({p,v:s.filter(k=>pen(k)===p).reduce((a,k)=>a+vw(k),0)})).sort((a,b)=>b.v-a.v).slice(0,10),has=ns.length>0;
 return `<div class="sec"><div class="sh"><b>Rising Authors</b></div><div class="hr">${has?ns.map(n=>{const st=auStyle(n.p);return `<div class="gi" style="width:78px;text-align:center" onclick="openAuthor(${ai(n.p)})"><div class="av" style="width:62px;height:62px;margin:0 auto;font-size:26px;background:linear-gradient(135deg,hsl(${st.h},85%,60%),hsl(${st.h2},85%,50%))">${esc(n.p[0].toUpperCase())}</div><div class="gt" style="margin-top:8px">${esc(n.p)}</div></div>`}).join(''):Array(5).fill('<div class="gi" style="width:78px"><div class="av sk" style="width:62px;height:62px;margin:0 auto"></div><i class="skl sk w80" style="margin:8px auto"></i></div>').join('')}</div>${has?'':'<div class="nbk">No Authors yet</div>'}</div>`}
async function toggleFollow(p){if(!U)return needAcct('Sign in to follow authors');const following=!folg.includes(p);try{await apiFetch('/api/reader/following/'+encodeURIComponent(p),{method:following?'POST':'DELETE',body:following?'{}':undefined})}catch(e){showToast(e.message||'Follow status could not be saved');return}if(following)folg=[...folg,p];else folg=folg.filter(x=>x!==p);syncU();saveState();await refreshAuthorFollowers(p);showToast(following?'Following '+p:'Unfollowed '+p);if($('bkflow').classList.contains('show'))renderBook(bkId,true);if($('auflow').classList.contains('show')){const i=AN.indexOf(p);renderAuthorPage(i);renderAuthorHuman(i)}}
const THEMES={F:[['Enchanted Garden','garden'],['Aurora Dreams','aurora'],['Candy Sky','candy'],['Moonlit Lake','lake'],['Rose Gold Dusk','rose']],M:[['Neon City','neon'],['Ember Forge','ember'],['Deep Space','space'],['Storm Sea','sea'],['Wolf Moon','wolf'],['Cyber Grid','cyber']]};
const FX={garden:'shimmer',aurora:'glow',candy:'ext',lake:'ink',rose:'shimmer',neon:'neon',ember:'fire',space:'glitch',sea:'ext',wolf:'ink',cyber:'glitch'};
const star=n=>Array.from({length:n},(_,i)=>`<i class="st" style="left:${(i*53+17)%100}%;top:${(i*37+11)%85}%;animation-delay:${(i%7)*.4}s;width:${1+i%3}px;height:${1+i%3}px"></i>`).join('');
const blobs=(a,b)=>`<i class="bl" style="background:hsl(${a},85%,55%);left:-15%;top:-15%"></i><i class="bl b2" style="background:hsl(${b},85%,55%);right:-20%;top:15%"></i><i class="bl b3" style="background:hsl(${Math.round((a+b)/2)%360},85%,60%);left:15%;bottom:-30%"></i>`;
const fall=(ch,up,n)=>Array.from({length:n||16},(_,j)=>`<span class="pt ${up?'':'dn'}" style="left:${(j*37+j*j%23)%96}%;animation-delay:${(j*.7).toFixed(1)}s;animation-duration:${6+j%5}s;font-size:${12+j%4*3}px">${ch}</span>`).join('');
const waves=a=>`<svg class="wv" viewBox="0 0 400 60" preserveAspectRatio="none"><path d="M0 30Q50 0 100 30T200 30T300 30T400 30V60H0Z" fill="hsla(${a},80%,50%,.45)"/></svg><svg class="wv w2" viewBox="0 0 400 60" preserveAspectRatio="none"><path d="M0 30Q50 55 100 30T200 30T300 30T400 30V60H0Z" fill="hsla(${a},80%,35%,.6)"/></svg>`;
const moon=a=>`<div class="mn" style="--c:hsl(${a},60%,88%)"></div><svg class="tr2" viewBox="0 0 400 80" preserveAspectRatio="none"><path d="M0 80V52l14-28 10 24 14-34 12 38 16-26 12 30 18-36 14 38 20-28 14 32 18-34 16 36 16-24 14 28 18-30 16 34 18-25 14 27 26-32 18 36 14-22 8 22V80Z" fill="#05050a"/></svg>`;
const rainC=a=>Array.from({length:14},(_,i)=>`<span class="rcn" style="left:${i*7+2}%;animation-delay:${(i%5)*.6}s;animation-duration:${3+i%4}s;color:hsl(${a},90%,60%)">${'01'.repeat(7).split('').join('<br>')}</span>`).join('');
const grid=a=>`<div class="gd" style="--c:hsl(${a},90%,60%)"></div>`;
const LAYERS={garden:(a,b)=>blobs(a,b)+fall('❀',false),aurora:(a,b)=>blobs(a,b)+star(30),candy:(a,b)=>blobs(a,b)+fall('✿',true),lake:a=>star(26)+moon(a)+waves(a),rose:a=>star(34)+fall('✦',true,12),neon:a=>grid(a)+star(18),ember:(a,b)=>blobs(a,b)+fall('✹',true,20),space:()=>star(70)+'<i class="sh2"></i><i class="sh2 s2"></i>',sea:a=>waves(a)+fall('○',true,10),wolf:a=>star(30)+moon(a)+fall('·',true,10),cyber:a=>rainC(a)+grid(a)};
function auTap(ev){const hero=ev.currentTarget,r=hero.getBoundingClientRect();if(ev.target.closest('.auname')){const nm=hero.querySelector('.auname');nm.classList.remove('burst');void nm.offsetWidth;nm.classList.add('burst');setTimeout(()=>nm.classList.remove('burst'),1200)}
 for(let i=0;i<9;i++){const e=document.createElement('i');e.className='spk';e.style.cssText=`left:${ev.clientX-r.left}px;top:${ev.clientY-r.top}px;background:hsl(${hero.dataset.h},95%,70%);--dx:${Math.round(Math.random()*160-80)}px;--dy:${Math.round(Math.random()*160-80)}px`;hero.appendChild(e);setTimeout(()=>e.remove(),850)}}
function auTrail(){clearInterval(window._tri);window._tri=setInterval(()=>{const sp=$('spirit'),fl=$('auflow');if(!sp||!fl.classList.contains('show')){clearInterval(window._tri);return}const hero=sp.parentNode,r=sp.getBoundingClientRect(),q=hero.getBoundingClientRect(),d=document.createElement('i');d.className='tr';d.style.left=(r.left-q.left+r.width/2)+'px';d.style.top=(r.top-q.top+r.height/2)+'px';hero.appendChild(d);setTimeout(()=>d.remove(),900)},110)}
const HUMAN_SKIN=['#f3d0b4','#d9a17c','#b97955','#8d583f','#f0c4a0','#704632','#c68c69','#e2b494'];
const HUMAN_HAIR=['#231b1a','#51372d','#171820','#a46c32','#38243c','#273e55','#413b31','#733e2c'];
function authorHumanSeed(p){const names=Array.from(new Set(users.map(u=>u.pen).concat(books.map(pen)))).filter(Boolean).sort(),taken=new Set();for(const name of names){const account=users.find(u=>u.pen===name),prefs=account&&Array.isArray(account.favs)?account.favs.slice().sort().join('|'):'',id=visualSeed(String(account?account.id:name)+'|'+prefs);let seed=id;while(taken.has(seed))seed=(seed+1)>>>0;taken.add(seed);if(name===p)return seed}return visualSeed(p)}
function renderAuthorHuman(i){const p=AN[i],root=$('spirit');if(!p||!root)return;const user=users.find(u=>u.pen===p),s=auStyle(p),preferences=user&&Array.isArray(user.favs)?user.favs:[],fallback=books.find(k=>pen(k)===p&&!k.short),favorite=preferences.length?preferences[0]:fallback&&fallback.genre||'Fantasy',seed=authorHumanSeed(p),visits=window._authorHumanVisits||(window._authorHumanVisits={}),cycle=visits[p]||0;visits[p]=cycle+1;const variant=(seed+cycle*2654435761)>>>0,skin=HUMAN_SKIN[seed%HUMAN_SKIN.length],hair=HUMAN_HAIR[(seed>>>4)%HUMAN_HAIR.length],hue=(s.h+(visualSeed(favorite)%47)+360)%360,shirt='hsl('+hue+',58%,42%)',trim='hsl('+s.h2+',86%,68%)',walk=(.72+(variant%5)*.1).toFixed(2)+'s',id='human'+seed.toString(36),hairShape=variant%4;
 const hairBack=[`<path d="M43 39Q39 13 60 12Q82 13 78 40L76 59Q73 67 69 60L67 42L51 39L49 61Q45 67 42 57Z" fill="${hair}"/>`,`<path d="M43 38Q40 15 60 12Q81 14 78 39L76 55Q71 62 68 55L67 39Q61 32 54 39L49 56Q43 60 42 52Z" fill="${hair}"/>`,`<path d="M42 43Q38 12 60 12Q83 14 79 44L80 78Q74 84 70 76L68 44L51 43L49 76Q44 83 40 77Z" fill="${hair}"/>`,`<path d="M42 40Q41 13 60 12Q80 13 78 39L74 57Q70 63 67 55L66 43L53 42L50 57Q45 63 42 55Z" fill="${hair}"/>`][hairShape],photo=user&&user.photoURL&&user.photoURL.length<240000&&(user.photoURL.indexOf('https://')===0||user.photoURL.indexOf('data:image/jpeg;base64,')===0||user.photoURL.indexOf('data:image/png;base64,')===0||user.photoURL.indexOf('data:image/webp;base64,')===0)?`<clipPath id="face${id}"><ellipse cx="60" cy="37" rx="14" ry="17"/></clipPath><image href="${esc(user.photoURL)}" x="46" y="20" width="28" height="34" preserveAspectRatio="xMidYMid slice" clip-path="url(#face${id})"/>`:'',face=photo?photo:'<path d="M53 37h2m10 0h2" stroke="#38251f" stroke-width="2.2" stroke-linecap="round"/><path d="M58 44q2 2 4 0M55 50q5 4 10 0" fill="none" stroke="#7d4238" stroke-width="1.7" stroke-linecap="round"/>',accessory=(seed+cycle)%3===0?`<path d="M48 77Q60 83 72 77L69 89Q60 93 51 89Z" fill="${trim}" opacity=".95"/>`:(seed+cycle)%3===1?`<circle cx="69" cy="82" r="3" fill="${trim}"/><path d="M69 85v7" stroke="${trim}" stroke-width="1.5"/>`:`<path d="M48 73l5-3m14 0 5 3" stroke="${trim}" stroke-width="2" stroke-linecap="round"/>`;
 root.className='spirit author-person';root.style.setProperty('--walk-speed',walk);root.style.animationDelay='-'+((seed+cycle)%8)+'s';root.dataset.authorSeed=String(seed);
 root.innerHTML=`<svg viewBox="0 0 120 184" role="img" aria-label="${esc(p)}'s animated author portrait"><defs><linearGradient id="shirt${id}" x1="0" x2="1" y1="0" y2="1"><stop stop-color="${trim}"/><stop offset=".45" stop-color="${shirt}"/><stop offset="1" stop-color="#181a24"/></linearGradient><linearGradient id="skin${id}" x1="0" x2="1"><stop stop-color="${skin}"/><stop offset="1" stop-color="#8f5845"/></linearGradient><linearGradient id="hair${id}" x1="0" x2="1"><stop stop-color="${hair}"/><stop offset="1" stop-color="#17131a"/></linearGradient></defs><ellipse cx="60" cy="174" rx="22" ry="5" fill="#000" opacity=".45"/><g class="human-body"><g class="human-leg-left"><path d="M52 119Q48 140 47 161" fill="none" stroke="#282832" stroke-width="12" stroke-linecap="round"/><path d="M47 159q-8 3-8 9h15l2-5" fill="#171820"/></g><g class="human-leg-right"><path d="M68 119Q72 140 73 161" fill="none" stroke="#34343e" stroke-width="12" stroke-linecap="round"/><path d="M73 159q8 3 8 9H66l-2-5" fill="#171820"/></g><g class="human-arm-left"><path d="M44 69Q34 83 35 101" fill="none" stroke="url(#shirt${id})" stroke-width="11" stroke-linecap="round"/><path d="M35 100l1 12" fill="none" stroke="url(#skin${id})" stroke-width="7" stroke-linecap="round"/><circle cx="36" cy="113" r="3.5" fill="${skin}"/></g><g class="human-arm-right"><path d="M76 69Q86 83 85 101" fill="none" stroke="url(#shirt${id})" stroke-width="11" stroke-linecap="round"/><path d="M85 100l-1 12" fill="none" stroke="url(#skin${id})" stroke-width="7" stroke-linecap="round"/><circle cx="84" cy="113" r="3.5" fill="${skin}"/></g><path d="M53 55h14v16H53z" fill="url(#skin${id})"/><path d="M45 66Q60 58 75 66L82 115Q60 126 38 115Z" fill="url(#shirt${id})" stroke="#ffffff" stroke-opacity=".22" stroke-width="1.2"/><path d="M48 68L60 79L72 68M60 79v38" fill="none" stroke="${trim}" stroke-width="2.2" opacity=".9"/>${accessory}<g class="human-head"><ellipse cx="60" cy="37" rx="16" ry="20" fill="url(#skin${id})"/><ellipse cx="44.7" cy="39" rx="3.1" ry="5" fill="${skin}"/><ellipse cx="75.3" cy="39" rx="3.1" ry="5" fill="${skin}"/>${hairBack}<path d="M44 32Q46 14 60 13Q75 14 77 32Q68 24 61 24Q52 24 44 32Z" fill="url(#hair${id})"/>${face}<path d="M48 34q4-3 8 0m8 0q4-3 8 0" fill="none" stroke="${hair}" stroke-width="1.5" stroke-linecap="round"/></g></g><path d="M46 69l14 10 14-10" fill="none" stroke="${trim}" stroke-width="1" opacity=".8"/></svg>`}
function openAuthor(i){renderAuthorPage(i);renderAuthorHuman(i);up('auflow');auTrail();refreshAuthorFollowers(AN[i])}
function renderAuthorPage(i){const p=AN[i],s=auStyle(p),bs=books.filter(k=>pen(k)===p&&!k.short).sort((a,b)=>upd(b)-upd(a)),n=[...p].length,sz=p.length>16?30:p.length>11?38:p.length>7?48:58,fl=fols(p),other=!(U&&U.pen===p),key=s.th[1],usr=users.find(u=>u.pen===p),shs=shorts().filter(k=>pen(k)===p);
 const Ls=[...p].map((c,j)=>{const d=+(j*.12).toFixed(2);return c===' '?'<span style="display:inline-block;width:.3em"></span>':`<span class="lt" style="animation:rev .5s ease-out ${d}s both,a${s.anim} ${s.dur}s ease-in-out ${(d+.5).toFixed(2)}s infinite;--dx:${visualSeed(p+j)%200-100}px;--dy:${visualSeed(p+'y'+j)%160-120}px;--rt:${visualSeed(p+'r'+j)%720-360}deg;color:hsl(${Math.round(s.h+(s.h2-s.h)*j/Math.max(1,n-1))},92%,68%)">${esc(c)}</span>`}).join('');
 const path='M8 22 Q38 2 68 22 T128 22 T188 22 T232 20';
 $('auBody').innerHTML=`<div class="auhero" data-h="${s.h}" onclick="auTap(event)" style="--h:${s.h};--h2:${s.h2};background:linear-gradient(180deg,hsl(${s.h},50%,${s.lt}%),hsl(${s.h2},45%,5%))"><div class="aubg">${LAYERS[key](s.h,s.h2)}${s.key2?EX[s.key2]():''}</div><div class="athm">${s.ch} ${esc(s.th[0])}${s.th2?' × '+esc(s.th2):''} · ${MOODN[s.mood]} ${s.ch}</div><div class="auname fx-${s.fx}" style="font-family:${s.font};font-size:${sz}px">${Ls}</div><svg viewBox="0 0 240 36" width="240" height="36" style="position:relative;z-index:2;margin-top:6px"><defs><linearGradient id="wg"><stop offset="0" stop-color="hsl(${s.h},90%,65%)"/><stop offset="1" stop-color="hsl(${s.h2},90%,60%)"/></linearGradient></defs><path d="${path}" fill="none" stroke="url(#wg)" stroke-width="3" stroke-linecap="round" pathLength="1" class="wl"/><g><path d="M0 0L-3 -11L3 -11Z" fill="#fff" transform="rotate(30)"/><circle r="2.5" fill="hsl(${s.h},95%,70%)"/><animateMotion dur="3.2s" repeatCount="indefinite" path="${path}"/></g></svg><div class="dim" style="position:relative;z-index:2;margin-top:6px">${bs.length} stor${bs.length===1?'y':'ies'} · ${fl} follower${fl===1?'':'s'}</div>${usr&&usr.bio?`<div class="dim" style="position:relative;z-index:2;margin-top:8px;max-width:300px;font-size:13px">${esc(usr.bio)}</div>`:''}${other?`<button class="cbtn" style="position:relative;z-index:2;margin-top:12px" onclick="toggleFollow(AN[${i}])">${folg.includes(p)?'Following':'Follow'}</button>`:''}<div class="spirit" id="spirit"><svg viewBox="0 0 40 52" width="40" height="52"><path d="M20 2C9 2 4 11 4 22v26l6-5 5 5 5-5 5 5 5-5 6 5V22C36 11 31 2 20 2Z" fill="rgba(255,255,255,.9)"/><circle cx="14" cy="22" r="3" fill="#111"/><circle cx="26" cy="22" r="3" fill="#111"/><path d="M15 30q5 5 10 0" stroke="#111" fill="none" stroke-width="2" stroke-linecap="round"/><path d="M30 8l8-6" stroke="hsl(${s.h},95%,70%)" stroke-width="3" stroke-linecap="round"/></svg></div></div><div class="aulist"><div style="font-size:17px;font-weight:800;margin:10px 0 2px">Books by ${esc(p)}</div>${bs.length?bs.map(ITEM.list).join(''):'<div class="dim" style="padding:20px 0">No books yet</div>'}${shs.length?`<div style="font-size:17px;font-weight:800;margin:16px 0 2px">Shorts by ${esc(p)}</div>${shs.map(ITEM.list).join('')}`:''}</div>`}

const STAR=(on,sz)=>`<svg viewBox="0 0 24 24" width="${sz||18}" height="${sz||18}" fill="${on?'#FF7A18':'#3a3a3a'}"><path d="M12 2l3 6.5 7 .9-5.2 4.8 1.4 7L12 17.8 5.8 21.2l1.4-7L2 9.4l7-.9z"/></svg>`;
async function openBook(id){const k=byId(id);if(!k)return;if(k.status==='published'&&k.bookId){apiFetch('/api/books/'+encodeURIComponent(k.bookId)+'/view',{method:'POST',body:JSON.stringify({source:'book'})}).then(result=>{k.view_count=Number(result.viewCount)||k.view_count; if(curMain==='discoverView'||curMain==='rankView')renderView(curMain)}).catch(e=>console.warn('Book view could not be recorded:',e.message))}if(U&&k.authorId!==U.id&&!(k.viewers=k.viewers||[]).includes(U.id))k.viewers.push(U.id);hist=[id,...hist.filter(x=>x!==id)].slice(0,50);bkMore=false;bkCh=false;renderBook(id);up('bkflow');$('bkflow').scrollTop=0}
function closeBook(){$('bkflow').classList.remove('show');if(['discoverView','libraryView','shortsView','rankView'].includes(curMain))renderView(curMain);if($('srflow').classList.contains('show'))renderSearch()}
function shareBk(){try{navigator.clipboard.writeText(location.href);showToast('Link copied')}catch(e){showToast('Share link copied')}}
async function togLib(id){if(!U)return needAcct('Sign in to add books to your library');const k=byId(id);if(!k||!k.bookId)return showToast('This book is not connected to the MakNovels server yet.');const saved=!lib.includes(id);try{await apiFetch(saved?'/api/reader/library':'/api/reader/library/'+encodeURIComponent(k.bookId),{method:saved?'POST':'DELETE',body:saved?JSON.stringify({bookId:k.bookId,status:'reading'}):undefined})}catch(e){showToast(e.message||'Library change could not be saved');return}if(saved){lib.push(id)}else{lib=lib.filter(x=>x!==id)}saveState();renderBook(id,true);showToast(saved?'Added to library':'Removed from library')}
function supportBk(){note('Tipping opens once payments are connected.')}
function rateSheet(id){xs(`<div style="font-size:19px;font-weight:800;margin-bottom:12px">Rate this book</div><div style="display:flex;gap:10px;justify-content:center;margin:10px 0 18px">${[1,2,3,4,5].map(n=>`<span onclick="doRate('${id}',${n})" style="cursor:pointer">${STAR(n<=(myRate[id]||0),36)}</span>`).join('')}</div><div class="dim" style="text-align:center">Tap a star to rate.</div>`)}
async function doRate(id,n){if(!U){xc();return needAcct('Sign in to rate books')}const k=byId(id);k.ratings=k.ratings||[];if(myRate[id])k.ratings.splice(k.ratings.indexOf(myRate[id]),1);k.ratings.push(n);myRate[id]=n;xc();showToast('Thanks for rating!');renderBook(id,true)}
async function addCmt(id){if(!U)return needAcct('Sign in to comment');const v=$('cmI').value.trim();if(!v)return;const k=byId(id);k.comments=[{id:uid(),uid:U.id,u:U.pen,t:v,at:Date.now(),rp:[],rd:k.authorId===U.id},...(k.comments||[])];saveState();renderBook(id,true)}
function renderBook(id,keep){const k=byId(id),ch=pubs(k),inL=lib.includes(id),p=pen(k),st=auStyle(p),rt=k.ratings||[],avg=rt.length>=5?rt.reduce((a,b)=>a+b,0)/rt.length:0,cm=k.comments||[],all=sgn().filter(x=>x.id!==id).sort((a,b)=>(b.genre===k.genre)-(a.genre===k.genre)).slice(0,8),n1=books.filter(x=>pen(x)===p&&!x.short).length,fl=fols(p),sc=$('bkflow').scrollTop;bkId=id;$('bkT').textContent=k.title;
 $('bkBody').innerHTML=`<div class="bkhero"><div class="bkbg"><img src="${k.cover}"></div><div class="bkh2"><img class="cv" style="width:116px;height:156px;flex-shrink:0;border:1px solid var(--orange)" src="${k.cover}"><div style="min-width:0;padding-top:6px"><div style="font-size:21px;font-weight:800;word-break:break-word">${esc(k.title)}</div><div style="color:#ddd;margin-top:6px">${esc(p)}</div><div style="color:#bbb;font-size:13px;margin-top:4px">Language: English | ${esc(k.rating||'12+')}</div><div style="margin-top:26px;font-size:13px;color:#ddd">${fmt(wordsOf(k))} Words | ${k.completed?'Completed':'Ongoing'}</div></div></div></div>
 <div class="bc" style="display:flex;justify-content:space-between;align-items:center"><div><div style="font-size:28px">${fmt(vw(k))}</div><div class="dim" style="margin:4px 0 0">Views</div></div><div style="text-align:right;cursor:pointer" onclick="rateSheet('${id}')"><div class="dim" style="margin:0 0 8px;font-size:14px">${avg?'★ '+avg.toFixed(1)+' ('+rt.length+')':'not enough ratings'}</div><div style="display:flex;gap:2px;justify-content:flex-end;align-items:center">${[1,2,3,4,5].map(n=>STAR(n<=Math.round(avg))).join('')}<span class="dim" style="margin:0 0 0 8px">Rating ›</span></div></div></div>
 <div class="bc"><div style="font-size:15px;line-height:1.55;color:#ddd;white-space:pre-wrap;${bkMore?'':'display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden'}">${esc(k.syn||'')}</div><div style="text-align:right;color:var(--orange);cursor:pointer;margin:6px 0 10px" onclick="bkMore=!bkMore;renderBook('${id}',true)">${bkMore?'Less':'More'}</div><div class="hr">${alltags(k).map(t=>`<span class="chip2" style="flex-shrink:0;margin:0">${esc(t)}</span>`).join('')}</div><div style="border-top:1px solid var(--border);margin-top:14px;padding-top:14px;display:flex;justify-content:space-between;cursor:pointer" onclick="bkCh=!bkCh;renderBook('${id}',true)"><b style="font-size:17px">${ch.length} Chapter${ch.length===1?'':'s'}</b><span class="dim" style="margin:0">${k.completed?'Completed':'Ongoing'} ${bkCh?'⌃':'›'}</span></div>${bkCh?(ch.length?ch.map((c,i)=>`<div class="mrow" onclick="readCh('${id}',${i})"><span>${esc(c.t)}</span><span>${i>=FREE&&!(U&&U.unlocked.includes(c.id))?LOCK+' ':''}${fmt(c.w)} words</span></div>`).join(''):'<div class="dim" style="padding:14px 0">No chapters yet</div>'):''}</div>
 <div class="bc"><b style="font-size:17px">Tip the Author</b><div style="display:flex;align-items:center;justify-content:space-between;margin-top:12px;gap:10px"><span class="dim" style="margin:0;font-size:14px">Tips will use real money and open soon.</span><button class="mbtn2" style="flex:none;width:auto;padding:10px 18px;border-color:#555;color:#888" onclick="note('Tipping opens once payments are connected.')">Coming soon</button></div></div>
 <div class="bc"><b style="font-size:17px">About the Author</b><div style="display:flex;align-items:center;gap:12px;margin-top:12px"><div class="av" style="background:linear-gradient(135deg,hsl(${st.h},85%,60%),hsl(${st.h2},85%,50%))" onclick="openAuthor(${ai(p)})">${esc(p[0].toUpperCase())}</div><div style="flex:1;min-width:0;cursor:pointer" onclick="openAuthor(${ai(p)})"><b>${esc(p)}</b><div class="dim" style="margin:4px 0 0;font-size:13px">All ${n1} Stor${n1===1?'y':'ies'} | Followers ${fl}</div></div>${mine(k)?'':`<button class="cbtn" style="padding:8px 16px;font-size:13px" onclick="toggleFollow('${esc(p).replace(/'/g,"\\'")}')">${folg.includes(p)?'Following':'Follow'}</button>`}<span style="color:var(--orange);font-size:24px;cursor:pointer" onclick="openAuthor(${ai(p)})">›</span></div></div>
 <div class="bc"><div class="sh"><b>You might like</b></div><div class="hr">${all.length?all.map(ITEM.grid).join(''):SK.grid(4)}</div>${all.length?'':'<div class="nbk">No other books yet</div>'}</div>
 <div class="bc"><b style="font-size:17px">Comments${cm.length?' ('+cm.length+')':''}</b>${cm.length?cm.map(c=>`<div style="display:flex;gap:10px;margin-top:14px"><div class="av" style="width:36px;height:36px;font-size:16px">${esc(c.u[0])}</div><div><b style="font-size:13px">${esc(c.u)}</b><div style="font-size:14px;margin-top:3px;word-break:break-word">${esc(c.t)}</div>${(c.rp||[]).map(r=>`<div style="margin-top:6px;padding:6px 10px;background:var(--card2);border-radius:10px;font-size:13px"><b style="color:var(--orange)">${esc(r.u)}</b> ${esc(r.t)}</div>`).join('')}</div></div>`).join(''):'<div class="dim" style="text-align:center;padding:34px 0">No comment yet</div>'}<div style="display:flex;gap:8px;margin-top:14px;background:var(--card2);border-radius:22px;padding:6px 8px 6px 16px"><input id="cmI" autocomplete="off" placeholder="What do you think?" style="flex:1;min-width:0;background:transparent;border:0;color:#fff;outline:0;font-size:14px" onkeydown="if(event.key==='Enter')addCmt('${id}')"><span onclick="addCmt('${id}')" style="color:var(--orange);font-weight:700;padding:6px 8px;cursor:pointer">Send</span></div></div>`;
 $('bkFoot').innerHTML=`<div class="bplus" onclick="togLib('${id}')">${inL?'✓':'+'}</div><button class="mbtn" style="flex:1;width:auto" onclick="${ch.length?`readCh('${id}',${Math.min(prog[id]===undefined?0:prog[id],ch.length-1)})`:"note('No chapters yet')"}">${prog[id]!==undefined?'CONTINUE':'READ'}</button>`;
 $('bkflow').scrollTop=keep?sc:0}
 async function readCh(id,i){const k=byId(id),ch=pubs(k),c=ch[i];if(!c)return;let text=c.x||'';if(k.bookId&&c.serverId){try{const result=await apiFetch('/api/chapters/'+encodeURIComponent(c.serverId));text=result.chapter&&result.chapter.content||'';c.x=text}catch(e){if(e.code==='CHAPTER_LOCKED')return paywall(id,i);showToast(e.message||'Chapter could not be loaded');return}}
 rdApply();$('rdwm').style.backgroundImage="url(\"data:image/svg+xml,"+encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' width='230' height='150'><text x='10' y='90' transform='rotate(-25 115 75)' font-size='16' font-family='sans-serif' fill='white'>Maknovels · "+RID+"</text></svg>")+"\")";rdId=id;rdI=i;prog[id]=Math.max(prog[id]===undefined?0:prog[id],i);if(U){saveState();if(k.bookId&&c.serverId){try{await apiFetch('/api/reader/progress/'+encodeURIComponent(k.bookId),{method:'PUT',body:JSON.stringify({chapterId:c.serverId,position:0,progressPercent:Math.round((i+1)/ch.length*100)})});if(!lib.includes(id)){await apiFetch('/api/reader/library',{method:'POST',body:JSON.stringify({bookId:k.bookId,status:'reading'})});lib.push(id);saveState()}}catch(e){showToast(e.message||'Reading progress could not sync')}}}
 $('rdBody').innerHTML=`<div style="font-size:21px;font-weight:800;margin-bottom:16px">${esc(c.t)}</div><div class="rdtx">${esc(text)}</div><div class="btnrow"><button class="mbtn2" onclick="saveReaderBookmark()">Bookmark</button><button class="mbtn2" onclick="viewReaderBookmarks()">My bookmarks</button><button class="mbtn2" ${i?'':'disabled style="opacity:.3"'} onclick="readCh('${id}',${i-1})">Previous</button><button class="mbtn" style="flex:1;width:auto" ${i<ch.length-1?'':'disabled'} onclick="readCh('${id}',${i+1})">Next</button></div>`;up('rdflow');$('rdflow').scrollTop=0}
async function saveReaderBookmark(){if(!U)return needAcct('Sign in to save bookmarks');const book=byId(rdId),chapter=book&&pubs(book)[rdI];if(!book||!chapter||!chapter.serverId)return showToast('This chapter is not connected to the MakNovels server.');let highlightedText='',position=0;const selection=window.getSelection(),textElement=$('rdBody').querySelector('.rdtx');if(selection&&selection.rangeCount&&textElement&&selection.toString().trim()){const range=selection.getRangeAt(0);if(textElement.contains(range.startContainer)&&textElement.contains(range.endContainer)){const start=range.cloneRange();start.selectNodeContents(textElement);start.setEnd(range.startContainer,range.startOffset);position=start.toString().length;highlightedText=selection.toString().trim().slice(0,5000)}}try{await apiFetch('/api/reader/bookmarks',{method:'POST',body:JSON.stringify({chapterId:chapter.serverId,position,highlightedText})});showToast('Bookmark saved')}catch(e){showToast(e.message||'Bookmark could not be saved')}}
async function viewReaderBookmarks(){if(!U)return needAcct('Sign in to view bookmarks');try{const result=await apiFetch('/api/reader/bookmarks');const list=result.bookmarks||[];xs(list.length?list.map(item=>`<div class="mitem" style="align-items:flex-start"><span style="flex:1;white-space:normal">${esc(item.highlighted_text||item.note||'Chapter '+item.chapter_id)}</span><b style="color:#ff7777" onclick="deleteReaderBookmark('${esc(item.id)}')">Delete</b></div>`).join(''):'<div class="dim" style="padding:18px">No bookmarks saved yet.</div>')}catch(e){showToast(e.message||'Bookmarks could not load')}}
async function deleteReaderBookmark(id){try{await apiFetch('/api/reader/bookmarks/'+encodeURIComponent(id),{method:'DELETE'});await viewReaderBookmarks()}catch(e){showToast(e.message||'Bookmark could not be removed')}}
async function saveReaderPosition(){const book=byId(rdId),chapter=book&&pubs(book)[rdI],flow=$('rdflow'),text=$('rdBody').querySelector('.rdtx');if(!U||!book||!book.bookId||!chapter||!chapter.serverId||!text||!flow.classList.contains('show'))return;const ratio=Math.max(0,Math.min(1,flow.scrollTop/Math.max(1,flow.scrollHeight-flow.clientHeight))),position=Math.round(ratio*text.textContent.length);try{await apiFetch('/api/reader/progress/'+encodeURIComponent(book.bookId),{method:'PUT',body:JSON.stringify({chapterId:chapter.serverId,position,progressPercent:Math.round((rdI+ratio)/Math.max(1,pubs(book).length)*100)})})}catch(e){showToast(e.message||'Reading position could not sync')}}
function scheduleReaderPositionSave(){clearTimeout(readerProgressTimer);readerProgressTimer=setTimeout(saveReaderPosition,1200)}
let hideB=[],hideA=[],admTab='b',adminUserQuery='',adminUserResult=null,adminUserLoading=false,applicationAuthorReview=null;
let adminContests=[],adminJudiciary={contests:[],entries:[]};
const FREE=5,RID='R-'+Math.random().toString(36).slice(2,8).toUpperCase();
const LOCK='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#FF7A18" stroke-width="2.2" stroke-linecap="round" style="vertical-align:-2px"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const vis=()=>sgn().filter(k=>!hideB.includes(gid(k))&&!hideA.includes(pen(k)));
function admTogB(id){hideB=hideB.includes(id)?hideB.filter(x=>x!==id):[...hideB,id];renderAdmin()}
function admTogA(i){const p=AN[i];hideA=hideA.includes(p)?hideA.filter(x=>x!==p):[...hideA,p];renderAdmin()}

function payWait(){xc();note('Payments are unavailable in Free Gems mode.')}
document.addEventListener('visibilitychange',()=>$('rdflow').classList.toggle('hid',document.hidden));window.addEventListener('blur',()=>$('rdflow').classList.add('hid'));window.addEventListener('focus',()=>$('rdflow').classList.remove('hid'));window.addEventListener('keyup',e=>{if(e.key==='PrintScreen'){try{navigator.clipboard.writeText('')}catch(x){}showToast('Screenshots are not allowed on chapters')}});
const normT=t=>t.toLowerCase().replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
const shing=t=>{const w=normT(t).split(' '),s=new Set();for(let i=0;i+4<=w.length;i++)s.add(w.slice(i,i+4).join(' '));return s};
function dupOf(k,text){const a=shing(text);if(a.size<10)return false;const me=ed&&ed.id;for(const b of books)for(const c of (b.chapters||[])){if(c.st!=='p'||c.id===me)continue;const q=shing(c.x||'');if(!q.size)continue;let m=0;a.forEach(s=>{if(q.has(s))m++});if(m/Math.min(a.size,q.size)>=.8)return true}return false}
const AIW=['delve','tapestry','testament to','in the realm of','symphony of','a dance of','shivers ran down','little did she know','little did he know',"couldn't help but",'it is important to note','moreover','furthermore','in conclusion','nestled','bustling','unwavering','intricate','navigate the complexities','whispers of','a sense of','the air was thick with','sent a shiver','eyes sparkled','mind racing','a wave of','steeled herself','steeled himself'];
function looksAI(t){const w=wc(t);if(w<300)return false;const low=t.toLowerCase();let hits=0;AIW.forEach(p=>{hits+=low.split(p).length-1});const per=hits/w*1000,L=t.split(/[.!?]+\s/).map(s=>s.trim().split(/\s+/).length).filter(n=>n>2),mean=L.reduce((a,b)=>a+b,0)/(L.length||1),sd=Math.sqrt(L.reduce((a,b)=>a+(b-mean)**2,0)/(L.length||1)),cv=L.length>=20?sd/mean:1;return per>=6||(per>=3&&cv<.32)}
function chkText(k,x){if(!k.signed)return null;if(dupOf(k,x))return 'dup';if(looksAI(x))return 'ai';return null}
function edFlag(r){const isAi=r==='ai',c=isAi?'#4ade80':'#60a5fa';$('edX').style.color=c;const m=$('edMsg');m.style.display='block';m.style.color=c;m.textContent=isAi?'No AI work':'Chapter already uploaded'}
let users=[],U=null,reports=[],payReqs=[],authMode='in',onStep=0,onPick=[],rs={fs:16,th:'dark'},payM='wire',adminAccess={uid:'',allowed:false,loading:false},adminAccessUnsub=null,adminAccessWatchUid='';
const LS='maknovels_v2',MINPAY=50;let CHG=5;try{localStorage.removeItem('maknovels_v1')}catch(e){}
const LOGOURI=()=>document.querySelector('#splashScreen img').src;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function newLocalUserId(){for(let i=0;i<100;i++){const a=new Uint32Array(1);if(window.crypto&&crypto.getRandomValues)crypto.getRandomValues(a);else a[0]=Math.floor(Math.random()*4294967296);const id=String(100000000+(a[0]%900000000));if(!users.some(u=>u.userId===id))return id}throw new Error('Could not generate an unused account ID')}
const myBooks=()=>U?books.filter(k=>k.authorId===U.id&&!k.short):[];
const unreadMsgs=()=>U?U.msgs.filter(m=>!m.r).length:0;
const unreadCm=()=>myBooks().reduce((a,k)=>a+(k.comments||[]).filter(c=>!c.rd).length,0);
const readerFollowerCounts=Object.create(null);
const fols=p=>Object.prototype.hasOwnProperty.call(readerFollowerCounts,p)?readerFollowerCounts[p]:users.filter(u=>u.folg.includes(p)).length;
const favSort=a=>a.slice().sort((x,y)=>(U&&U.favs.includes(y.genre)?1:0)-(U&&U.favs.includes(x.genre)?1:0));
function bind(u){if(!u||!U||U.id!==u.id){pendingProfilePhoto=null;adminAccess={uid:'',allowed:false,loading:false};adminAccessWatchUid='';if(adminAccessUnsub){adminAccessUnsub();adminAccessUnsub=null}}U=u;lib=u?u.lib:[];hist=u?u.hist:[];prog=u?u.prog:{};folg=u?u.folg:[];myRate=u?u.myRate:{};refreshGemBalanceHeaders()}
function syncU(){if(U){U.lib=lib;U.hist=hist;U.prog=prog;U.folg=folg;U.myRate=myRate}}
function needAcct(m){showToast(m||'Please sign in first');openAuth('in')}
function notify(id,t,b){const u=users.find(x=>x.id===id);if(u)u.msgs.unshift({t,b,at:Date.now(),r:false})}
function saveState(){try{syncU();const o={users:users.map(u=>{const c=Object.assign({},u);delete c.pay;delete c.token;delete c.accessToken;delete c.refreshToken;return c}),books,reports,payReqs:payReqs.map(r=>{const c=Object.assign({},r);delete c.details;return c}),hideB,hideA,rs,cur:U?U.id:null};let s=JSON.stringify(o);s=s.split(LOGOURI()).join('@LOGO').replace(/"blob:[^"]*"/g,'"@LOGO"');localStorage.setItem(LS,s)}catch(e){}}
function loadState(){try{let s=localStorage.getItem(LS);if(!s)return;s=s.split('@LOGO').join(LOGOURI());const o=JSON.parse(s);users=o.users||[];users.forEach(u=>{if(!/^[1-9]\d{8}$/.test(String(u.userId||''))){u.userId=newLocalUserId();u.userIdSource='local';u.userIdVerified=false}});books.length=0;(o.books||[]).forEach(b=>books.push(b));reports=o.reports||[];payReqs=o.payReqs||[];hideB=o.hideB||[];hideA=o.hideA||[];rs=o.rs||rs;bind(users.find(u=>u.id===o.cur)||null)}catch(e){console.warn('Could not load saved MakNovels data:',e&&e.message)}}
function clearAccountsOnce(){try{if(localStorage.getItem('maknovels_accounts_cleared_v1')==='1')return;localStorage.setItem('maknovels_accounts_cleared_v1','1');users=[];payReqs=[];bind(null);hideB=[];hideA=[];for(const key of ['maknovels_v2_wallet','maknovels_v2_referrals','maknovels_v2_sessions',API_TOKEN_KEY])localStorage.removeItem(key);if(typeof saveState==='function')saveState()}catch(e){}}
function resetData(){xs('<div style="font-size:19px;font-weight:800;margin-bottom:8px">Reset app data?</div><div class="dim" style="font-size:14px;line-height:1.6;margin:0 0 16px">This deletes every account, book and message saved in this browser. It cannot be undone.</div><button class="mbtn" style="background:#ff5a5a" onclick="try{localStorage.removeItem(LS);localStorage.removeItem(API_TOKEN_KEY)}catch(e){}location.reload()">Delete everything</button><button class="mbtn2" style="width:100%;margin-top:10px;flex:none" onclick="xc()">Cancel</button>')}
/* ---- auth ---- */
function openAuth(m){authMode=m||'in';renderAuth();$('authflow').classList.add('show')}
/* ---- API: sign in + registration ---- */
const API_TOKEN_KEY='maknovels_api_token';
let authBusy=false,pendingProfilePhoto=null;
function isAuthorizedAdmin(){return !!U&&adminAccess.uid===U.id&&adminAccess.allowed===true&&['admin','superadmin'].includes(adminAccess.role)}
function isPhaseFAdmin(){return !!U&&adminAccess.uid===U.id&&['admin','superadmin'].includes(adminAccess.role)}
async function verifyAdminAccess(u){if(!u)return false;try{const result=await apiFetch('/api/auth/me'),account=result.user||{},role=String(account.role||'reader');if(String(account.id)!==String(u.id))throw new Error('The active MakNovels account changed while permissions were checked.');u.role=role;const allowed=role==='admin'||role==='superadmin';if(U&&String(U.id)===String(u.id)){adminAccess={uid:u.id,allowed,loading:false,role};renderProfile()}return allowed}catch(e){if(U&&String(U.id)===String(u.id)){u.role='reader';adminAccess={uid:u.id,allowed:false,loading:false,role:'reader'};renderProfile()}console.warn('Admin permission check failed:',e.message||e);return false}}
function blobDataUrl(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('Could not read the selected profile photo.'));reader.readAsDataURL(blob)})}
function backendAssetUrl(value){
 const url=String(value||'').trim();
 if(!url)return '';
 if(/^https?:\/\//i.test(url)||/^data:/i.test(url)||/^blob:/i.test(url))return url;
 return API_URL+url;
}
async function lookupUserById(){const input=$('adminUserId');if(input)adminUserQuery=input.value.replace(/\D/g,'').slice(0,9);if(!/^[1-9]\d{8}$/.test(adminUserQuery)){adminUserResult={error:'Enter the 9-digit MakNovels ID.'};adminUserLoading=false;renderAdmin();return}adminUserLoading=true;adminUserResult=null;renderAdmin();try{const result=await apiFetch('/api/admin/users/'+encodeURIComponent(adminUserQuery));const user=result.user||{};adminUserResult=Object.assign({},user,{userId:user.user_id||'',pen:user.username||'',fullName:user.full_name||'',books:Array.isArray(user.books)?user.books:[]})}catch(e){adminUserResult={error:e.message||'Could not search for that account.'}}finally{adminUserLoading=false;renderAdmin()}}
async function apiFetch(path,options){
 const settings=options||{},headers=new Headers(settings.headers||{});
 if(settings.body&&!headers.has('Content-Type')&&!(settings.body instanceof FormData))headers.set('Content-Type','application/json');
 let token='';try{token=localStorage.getItem(API_TOKEN_KEY)||''}catch(e){}
 if(token)headers.set('Authorization','Bearer '+token);
 if(!API_URL&&location.protocol==='file:')throw new Error('Open MakNovels through its backend at http://localhost:5000. The file preview cannot reach the sign-in API.');
 const response=await fetch(API_URL+path,Object.assign({},settings,{headers}));
 let payload={};try{payload=await response.json()}catch(e){}
 if(!response.ok){
  if(response.status===403&&!API_URL&&path==='/api/auth/login'&&location.hostname!=='localhost'&&location.hostname!=='127.0.0.1')throw new Error('This static site is not connected to the MakNovels API. Configure MAKNOVELS_API_URL with the backend origin or serve the frontend from the backend.');
  const error=new Error(payload.message||payload.error||'Request failed ('+response.status+')');
  error.status=response.status;error.code=payload.code||'';error.data=payload;
  throw error;
 }
 return payload;
}
function setApiSession(payload){
 const data=payload&&payload.data||payload,user=data&&data.user,token=data&&(data.token||data.accessToken);
 if(!user||!token)throw new Error('The server response did not include a user and access token.');
 const id=String(user.id||user._id||user.userId||'');
 if(!id)throw new Error('The server response did not include a user ID.');
 const pen=user.pen||user.penName||user.username||user.fullName||user.email||'Writer';
 const userId=String(user.userId||user.user_id||newLocalUserId());
 const profile=Object.assign({},user);delete profile.token;delete profile.accessToken;delete profile.refreshToken;
 const u=Object.assign({id,email:user.email||'',pen,userId,bio:'',favs:[],photoURL:user.avatar_url||'',lib:[],hist:[],prog:{},folg:[],myRate:{},gems:0,unlocked:[],msgs:[],gl:[],ci:'',onb:false,at:Date.now()},profile,{id,pen,userId});
 localStorage.setItem(API_TOKEN_KEY,token);
 const existing=users.findIndex(x=>x.id===u.id);if(existing<0)users.push(u);else users[existing]=u;
 bind(u);saveState();return u;
}
function bookApiPayload(book){
 const synopsis=book.syn||book.description||'',cover=book.cover||book.coverImage||'',genre=book.genre||(book.genres||[])[0]||'';
 const payload={title:book.title,subtitle:book.subtitle||'',description:synopsis,synopsis,genres:genre?[genre]:(book.genres||[]),genre,tags:book.tags||{},language:book.language||'English',audience:book.aud||book.audience||'',authorPenName:book.pen||U&&U.pen,chapters:book.chapters||[]};
 if(book.coverAssetId)payload.coverAssetId=book.coverAssetId;
 return payload;
}
async function createPayment(payload){return apiFetch('/api/payments',{method:'POST',body:JSON.stringify(payload)})}
let readerServerCatalog={discover:[],rank:[],lastLoaded:0};
async function refreshReaderCatalog(){
 try{
  const result=await apiFetch('/api/books');
  const catalog=Array.isArray(result)?result:Array.isArray(result.books)?result.books:[];
  const normalized=catalog.map(book=>{
   const bookId=String(book.bookId||book.id||book._id||'');
   const chapters=Array.isArray(book.chapters)?book.chapters:[];
   return Object.assign({},book,{id:bookId,bookId,authorId:String(book.author_id||book.authorId||''),title:book.title||'',cover:backendAssetUrl(book.cover||book.coverImage||book.cover_url||''),syn:book.syn||book.description||book.synopsis||'',genre:book.genre||(Array.isArray(book.genres)?book.genres[0]:''),discoverySection:book.discovery_section||'',completed:Boolean(book.completed_at),aud:book.aud||book.audience||'',pen:book.pen||book.authorPenName||book.author_pen_name||'',contractStatus:book.contract_status||book.contractStatus,signedAgEligible:book.signed_ag_eligible===true,signedAt:book.contract_signed_at||book.signedAt,chapters:chapters.map(chapter=>Object.assign({},chapter,{id:String(chapter.id||chapter.chapterId||chapter._id||''),serverId:String(chapter.chapterId||chapter.id||chapter._id||''),chapter_number:Number(chapter.chapter_number)||undefined,t:chapter.t||chapter.title||'',x:chapter.x||chapter.content||'',w:chapter.w||chapter.word_count||0,st:chapter.st||(chapter.status==='published'?'p':'d')}))});
  }).filter(book=>book.id);
  normalized.forEach(book=>{const index=books.findIndex(local=>local.bookId===book.bookId||local.id===book.id);if(index<0)books.push(book);else books[index]=Object.assign({},books[index],book)});
  readerServerCatalog.discover=normalized.slice(0,20);
  readerServerCatalog.rank=normalized.slice().sort((a,b)=>(Number(b.reads)||0)-(Number(a.reads)||0)).slice(0,50);
  readerServerCatalog.lastLoaded=Date.now();
  if(['discoverView','rankView'].includes(curMain))renderView(curMain);
 }catch(e){console.warn('Reader catalog could not sync:',e&&e.message||e)}
}
async function refreshAuthorBooks(){
 if(!U||String(U.role||'')!=='author')return;
 try{
  const [result,applicationResult]=await Promise.all([
   apiFetch('/api/books/mine'),apiFetch('/api/contracts/applications/mine')
  ]);
  const applications=Array.isArray(applicationResult.applications)?applicationResult.applications:[];
  const mine=(Array.isArray(result.books)?result.books:[]).map(book=>{
   const id=String(book.id);
   const chapters=(Array.isArray(book.chapters)?book.chapters:[]).map(chapter=>({
    id:String(chapter.id),serverId:String(chapter.id),chapter_number:Number(chapter.chapter_number),
    t:chapter.title||'',x:chapter.content||'',w:Number(chapter.word_count)||0,
    st:chapter.status==='published'?'p':chapter.status==='archived'?'a':'d',status:chapter.status,pub:chapter.status==='published'?chapter.created_at:null,
    upd:chapter.updated_at||chapter.created_at,is_free:chapter.is_free,gem_cost:chapter.gem_cost
   }));
   const application=applications.find(item=>String(item.book_id)===id);
   const activeApplication=application&&!['rejected','fully_executed'].includes(application.status);
   return {id,bookId:id,authorId:String(book.author_id),pen:U.pen,title:book.title||'',
    syn:book.synopsis||'',cover:backendAssetUrl(book.cover_url||''),genre:book.genre||'',status:book.status,
    views:Number(book.view_count)||0,
    applied:!!activeApplication,applicationId:application&&String(application.id),
    applicationStatus:application&&application.status,
    contractId:application&&application.contract_id&&String(application.contract_id),
    contractStatus:application&&application.contract_status,
    contractAgreement:application&&application.agreement_text,
    rejectionReason:application&&application.review_notes,
    informationRequest:application&&application.information_request,
    informationRequestAt:application&&application.information_request_at,
    informationResponse:application&&application.information_response,
    informationResponseAt:application&&application.information_response_at,
    signed:application&&application.contract_status==='signed',
    signedAt:application&&application.signed_at,signedAgEligible:book.signed_ag_eligible===true,
    contractDownloadedAt:application&&application.contract_downloaded_at||book.contract_downloaded_at,
    authorCompletedAt:book.author_completed_at,completedAt:book.completed_at,
    publicationBlockReason:book.publication_block_reason||'',
    authorSignature:application&&application.author_signature_base64,
    administratorSignature:application&&application.administrator_signature_base64,
    authorSignedName:application&&application.author_signed_name,
    administratorSignedName:application&&application.admin_signed_name,
    authorSignedAt:application&&application.author_signed_at,
    administratorSignedAt:application&&application.editor_signed_at,
    contractHistory:Array.isArray(application&&application.contract_history)?application.contract_history:[],chapters};
  });
  const others=books.filter(book=>String(book.authorId)!==String(U.id));
  books.splice(0,books.length,...others,...mine);
  saveState();
  if(curMain==='profileView')renderProfile();
  if(curMain==='authorView')renderAuthor();
 }catch(e){console.warn('Author books could not sync:',e&&e.message||e);showToast(e.message||'Author books could not sync')}
}
async function loadReaderData(){
 if(!U)return;
 try{
  const [libraryResult,progressResult,historyResult,followingResult]=await Promise.all([
   apiFetch('/api/reader/library'),apiFetch('/api/reader/progress'),
   apiFetch('/api/reader/history'),apiFetch('/api/reader/following')
  ]);
  lib=(libraryResult.books||[]).map(book=>String(book.book_id));
  hist=[...new Set((historyResult.history||[]).map(entry=>String(entry.book_id)))];
  prog={};
  (progressResult.progress||[]).forEach(entry=>{
   const book=books.find(item=>String(item.bookId||item.id)===String(entry.book_id));
   const chapterNumber=Number(entry.chapter_number);
   if(book&&chapterNumber>0)prog[book.id]=chapterNumber-1;
  });
  folg=(followingResult.authors||[]).map(author=>author.username);
  syncU();saveState();
 }catch(e){console.warn('Reader records could not sync:',e&&e.message||e);showToast(e.message||'Reader records could not sync')}
}
async function refreshAuthorFollowers(username){
 try{
  const result=await apiFetch('/api/reader/authors/'+encodeURIComponent(username)+'/followers');
  readerFollowerCounts[username]=Number(result.follower_count)||0;
  if($('auflow').classList.contains('show')){const index=AN.indexOf(username);if(index>=0)renderAuthorPage(index)}
 }catch(e){console.warn('Author follower count could not sync:',e&&e.message||e)}
}
function renderAuth(){const up=authMode==='up';$('authT').textContent=up?'Create account':'Sign in';
 $('authBody').innerHTML=`<div style="text-align:center;margin:10px 0 18px"><div style="font-family:'Playfair Display',Georgia,serif;font-style:italic;font-weight:900;font-size:32px;color:var(--orange);margin-top:6px">Maknovels</div><div class="dim" style="margin:2px 0 0">Know Your Genre</div></div>${up?'<input id="aN" class="input" placeholder="Full Name" autocomplete="name" maxlength="60"><input id="aP" class="input" placeholder="Pen name" autocomplete="off" maxlength="30">':''}<input id="aE" class="input" type="email" placeholder="Email" autocomplete="off"><input id="aW" class="input" type="password" placeholder="Password (min 6 characters)" autocomplete="off">${up?'<input id="aW2" class="input" type="password" placeholder="Confirm password" autocomplete="off"><label style="display:flex;gap:10px;align-items:flex-start;font-size:13px;color:var(--gray);margin:12px 0"><input type="checkbox" id="aT" style="margin-top:3px;accent-color:#FF7A18"><span>I agree to the <b style="color:var(--orange)" onclick="event.preventDefault();legal(\'terms\')">Terms of Service</b> and <b style="color:var(--orange)" onclick="event.preventDefault();legal(\'privacy\')">Privacy Policy</b></span></label>':'<div style="text-align:right;margin:-2px 0 6px"><b style="color:var(--orange);font-size:13px;cursor:pointer" onclick="forgotPw()">Forgot password?</b></div>'}<button class="mbtn" style="margin-top:8px" onclick="${up?'doSignUp()':'doSignIn()'}">${up?'Create account':'Sign in'}</button><div class="dim" style="text-align:center;margin-top:18px;font-size:14px">${up?'Already have an account?':'New to Maknovels?'} <b style="color:var(--orange);cursor:pointer" onclick="authMode='${up?'in':'up'}';renderAuth()">${up?'Sign in':'Create account'}</b></div><div class="dim" style="font-size:11px;text-align:center;margin-top:16px;line-height:1.5">Secured by your MakNovels API</div>`}
async function finishSignUp(u){delete u._new;notify(u.id,'Welcome to MakNovels','Know Your Genre. Create your first story from the Author Center, or start reading from Discover.');saveState();await verifyAdminAccess(u);await Promise.all([loadWallet(),refreshReaderCatalog(),loadReaderData(),refreshAuthorBooks()]);$('authflow').classList.remove('show');showToast('Account created');openOnboard();renderView(curMain)}
async function finishSignIn(u){await verifyAdminAccess(u);await Promise.all([loadWallet(),refreshReaderCatalog(),loadReaderData(),refreshAuthorBooks()]);$('authflow').classList.remove('show');showToast('Welcome back, '+U.pen);renderView(curMain)}
let pendingEmailVerification=null;
async function verifyPendingSignup(){
 if(!pendingEmailVerification)return showToast('No pending email verification');
 authBusy=true;
 try{
  const verified=await apiFetch('/api/auth/verify-email',{method:'POST',body:JSON.stringify({token:pendingEmailVerification.token})});
  const pending=pendingEmailVerification,u=setApiSession(verified);u.fullName=pending.fullName||u.fullName;u.pen=pending.pen||u.pen;
  pendingEmailVerification=null;xc();
  if(pending.action==='signin')await finishSignIn(u);else await finishSignUp(u);
 }catch(e){showToast(e&&e.message||'Email verification failed')}
 finally{authBusy=false}
}
async function doSignUp(){
 if(authBusy)return;
 const fn=$('aN').value.trim(),pn=$('aP').value.trim(),em=$('aE').value.trim().toLowerCase(),pw=$('aW').value;
 if(fn.length<2)return showToast('Enter your full name');
 if(pn.length<2)return showToast('Enter a pen name (at least 2 characters)');
 if(!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(em))return showToast('Please enter a valid email');
 if(pw.length<6)return showToast('Password must be at least 6 characters');
 if(pw!==$('aW2').value)return showToast('Passwords do not match');
 if(!$('aT').checked)return showToast('Please accept the Terms and Privacy Policy');
 if(users.some(u=>u.pen.toLowerCase()===pn.toLowerCase()))return showToast('That pen name is taken');
 authBusy=true;
 try{
  const registration=await apiFetch('/api/auth/register',{method:'POST',body:JSON.stringify({fullName:fn,penName:pn,username:pn,email:em,password:pw,role:'author'})});
  if(registration.emailVerificationRequired){
   if(!registration.emailVerificationToken)return showToast('Account created. Verify your email before signing in. Email delivery is not configured in this environment.');
   pendingEmailVerification={token:registration.emailVerificationToken,fullName:fn,pen:pn,action:'signup'};
   xs(`<div style="font-size:19px;font-weight:800;margin-bottom:8px">Verify your email</div><div class="dim" style="line-height:1.5">This local preview has no email delivery provider. Use the development-only verification token to complete registration.</div><div class="dim" style="word-break:break-all;margin:14px 0;padding:12px;background:var(--card);border-radius:8px">${esc(registration.emailVerificationToken)}</div><button class="mbtn" onclick="verifyPendingSignup()">Verify email and continue</button>`);
   return;
  }
  const u=setApiSession(registration);u.fullName=fn;u.pen=pn;await finishSignUp(u);
 }catch(e){showToast(e&&e.message||'Account creation failed')}
 finally{authBusy=false}
}
async function doSignIn(){if(authBusy)return;const em=$('aE').value.trim().toLowerCase(),pw=$('aW').value;if(!/^\S+@\S+\.\S+$/.test(em))return showToast('Please enter a valid email');if(!pw)return showToast('Enter your password');
 authBusy=true;try{const u=setApiSession(await apiFetch('/api/auth/login',{method:'POST',body:JSON.stringify({email:em,password:pw})}));await finishSignIn(u)}catch(e){
  if(e.code==='EMAIL_VERIFICATION_REQUIRED'){
   try{
    const result=await apiFetch('/api/auth/dev-verification-token',{method:'POST',body:JSON.stringify({email:em,password:pw})});
    if(result.emailVerificationToken){
     pendingEmailVerification={token:result.emailVerificationToken,fullName:'',pen:'',action:'signin'};
     xs(`<div style="font-size:19px;font-weight:800;margin-bottom:8px">Verify your email</div><div class="dim" style="line-height:1.5">This local preview has no email delivery provider. Confirm your account with this development-only verification token.</div><div class="dim" style="word-break:break-all;margin:14px 0;padding:12px;background:var(--card);border-radius:8px">${esc(result.emailVerificationToken)}</div><button class="mbtn" onclick="verifyPendingSignup()">Verify email and continue</button>`);
    }else showToast('Email verification is not configured for this environment');
   }catch(requestError){showToast(requestError&&requestError.message||'Could not request an email verification token')}
  }else showToast(e&&e.message||'Sign-in failed')
 }finally{authBusy=false}}
async function forgotPw(){showToast('Password reset is not available with the configured API.')}
function doSignOut(){syncU();try{localStorage.removeItem(API_TOKEN_KEY)}catch(e){}bind(null);saveState();showToast('Signed out');openMain('profileView')}
function openOnboard(){onStep=-1;onPick=[];renderOn();$('onflow').classList.add('show')}
function renderOn(){if(onStep<0){$('onBody').innerHTML=`<div class="ae" style="min-height:90vh"><img src="${LOGOURI()}" style="height:150px;object-fit:contain"><div style="font-size:26px;font-weight:800;margin:20px 0 10px;text-align:center">Welcome to MakNovels!</div><div class="dim" style="text-align:center;max-width:300px;font-size:15px;line-height:1.6">For now, everything is FREE. Come back every day to claim your FREE Gems and unlock chapters. No payment needed.</div><button class="mbtn" style="max-width:280px;margin-top:26px" onclick="onStep=0;renderOn()">Continue</button></div>`;return}const S3=[['Welcome to MakNovels','Know Your Genre. Discover free novels from authors around the world.'],['Read your way','Claim FREE Gems every day and use them to unlock chapters. No payment needed.'],['Write and share','Authors: Publish for FREE. You will earn Gems from readers. When we turn on payments later, your Gems will turn into real money. Join early and grow your fans now.']];
 if(onStep<3){const [t,b]=S3[onStep];$('onBody').innerHTML=`<div class="ae" style="min-height:90vh"><img src="${LOGOURI()}" style="height:150px;object-fit:contain"><div style="font-size:26px;font-weight:800;margin:20px 0 10px;text-align:center">${t}</div><div class="dim" style="text-align:center;max-width:280px;font-size:15px;line-height:1.6">${b}</div><div style="display:flex;gap:8px;margin:26px 0">${[0,1,2].map(i=>`<i style="width:${i===onStep?22:8}px;height:8px;border-radius:4px;background:${i===onStep?'#FF7A18':'#333'}"></i>`).join('')}</div><button class="mbtn" style="max-width:280px" onclick="onStep++;renderOn()">Next</button><div class="dim" style="margin-top:14px;cursor:pointer" onclick="onStep=3;renderOn()">Skip</div></div>`;return}
 $('onBody').innerHTML=`<div style="padding:30px 0"><div style="font-size:24px;font-weight:800">What do you love to read?</div><div class="dim" style="font-size:14px">Pick a few genres. You can change them later.</div><div style="display:flex;flex-wrap:wrap;gap:10px;margin:22px 0">${GEN.map((g,i)=>`<div class="fchip ${onPick.includes(g)?'on':''}" onclick="onTog(${i})">${g}</div>`).join('')}</div><button class="mbtn" onclick="onDone()">Start exploring</button></div>`}
function onTog(i){const g=GEN[i];onPick=onPick.includes(g)?onPick.filter(x=>x!==g):[...onPick,g];renderOn()}
function onDone(){U.favs=onPick;U.onb=true;saveState();$('onflow').classList.remove('show');renderView(curMain)}
/* ---- profile ---- */
const USERSVG='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#FF7A18" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6"/></svg>';
function shownUserId(u){return u.userId||'Pending'}
function profileAvatar(u,size){return u.photoURL?`<img src="${esc(u.photoURL)}" alt="Profile photo" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover">`:esc(u.pen[0].toUpperCase())}
function renderProfile(){const bar=$('pbar');if(!bar)return;
 if(U){const s=auStyle(U.pen);bar.innerHTML=`<div class="v-left"><div class="v-avatar" style="background:linear-gradient(135deg,hsl(${s.h},85%,60%),hsl(${s.h2},85%,50%));border-color:transparent;color:#000;font-weight:800;font-size:22px">${profileAvatar(U,58)}</div><div style="min-width:0"><b id="userName" style="display:block">${esc(U.pen)}</b><span class="profile-user-id">${esc(shownUserId(U))}</span></div></div><button class="signin-btn" onclick="openSub('profSub')">Edit</button>`}
 else bar.innerHTML=`<div class="v-left"><div class="v-avatar">${USERSVG}</div><b id="userName">Visitor</b></div><button class="signin-btn" onclick="openAuth('in')">Sign in</button>`;
 const am=$('adminMenu');if(am)am.style.display=isAuthorizedAdmin()?'flex':'none';
 const set=(id,n)=>{const e=$(id);if(e){e.textContent=n;e.style.display=n?'inline-block':'none'}};set('ibBadge',unreadMsgs());set('cmBadge',unreadCm());const cr=$('commentsRow');if(cr)cr.style.display=myBooks().some(k=>k.signed)?'flex':'none'}
function renderProf(){if(!U)return;const locked=!!U.contractSigned;$('profBody').innerHTML=`${U.local?'<div class="dim" style="font-size:12px;margin:0 0 8px">This account is saved on this device only.</div>':''}<div class="profile-user-id profile-edit-id">${esc(shownUserId(U))}</div><div class="fl">Profile photo</div><div style="display:flex;align-items:center;gap:14px;margin:8px 0 16px"><div id="pfPhoto" class="v-avatar" style="width:72px;height:72px">${profileAvatar(U,72)}</div><label class="mbtn2" style="width:auto;flex:none;margin:0;padding:10px 16px;cursor:pointer">Choose photo<input type="file" accept="image/*" style="display:none" onchange="pickProfilePhoto(this)"></label></div><div class="fl" style="margin-top:6px">Full Name</div><input id="pfN" class="tin" value="${esc(U.fullName||U.pen)}" maxlength="60" ${locked?'disabled':''}><div class="dim" style="margin:4px 0 10px">${locked?'Full Name is locked after a contract is signed.':'Full Name is used on contracts and all withdrawal methods.'}</div><div class="fl">Pen name</div><input id="pfP" class="tin" value="${esc(U.pen)}" maxlength="30"><div class="fl">Bio</div><textarea id="pfB" class="edtx" style="min-height:90px" maxlength="300" placeholder="Tell readers about yourself">${esc(U.bio||'')}</textarea><div class="fl">Favorite genres</div><div style="display:flex;flex-wrap:wrap;gap:10px">${GEN.map((g,i)=>`<div class="fchip ${U.favs.includes(g)?'on':''}" onclick="pfFav(${i})">${g}</div>`).join('')}</div><button class="mbtn" style="margin-top:26px" onclick="saveProf()">Save changes</button><button class="mbtn2" style="width:100%;margin-top:12px;flex:none" onclick="openAuthor(ai(U.pen))">View my author page</button><button class="mbtn2" style="width:100%;margin-top:12px;flex:none;border-color:#555;color:#ccc" onclick="doSignOut()">Sign out</button>`}
function pickProfilePhoto(input){const file=input.files&&input.files[0];if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)){input.value='';return showToast('Choose a JPG, PNG, or WebP image for your profile photo.')}const url=URL.createObjectURL(file),img=new Image();img.onerror=()=>{URL.revokeObjectURL(url);input.value='';showToast('Could not open that image. Choose a JPG, PNG, or WebP file.')};img.onload=()=>{const side=Math.min(img.naturalWidth,img.naturalHeight),canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;const ctx=canvas.getContext('2d');if(!ctx){URL.revokeObjectURL(url);input.value='';return showToast('Could not process that image.')}try{ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,512,512);canvas.toBlob(blob=>{URL.revokeObjectURL(url);input.value='';if(!blob)return showToast('Could not process that image.');pendingProfilePhoto=blob;blobDataUrl(blob).then(src=>{const preview=$('pfPhoto');if(preview&&pendingProfilePhoto===blob)preview.innerHTML=`<img src="${src}" alt="Selected profile photo" style="width:72px;height:72px;border-radius:50%;object-fit:cover">`}).catch(e=>showToast(e.message))},'image/jpeg',.82)}catch(e){URL.revokeObjectURL(url);input.value='';showToast('Could not process that image.')}};img.src=url}
function pfFav(i){const g=GEN[i];U.favs=U.favs.includes(g)?U.favs.filter(x=>x!==g):[...U.favs,g];U.pen=$('pfP').value.trim()||U.pen;renderProf()}
async function saveProf(){const pn=$('pfP').value.trim(),fn=$('pfN').value.trim();if(fn.length<2)return showToast('Full Name is required');if(pn.length<2)return showToast('Pen name is too short');if(users.some(u=>u!==U&&u.pen.toLowerCase()===pn.toLowerCase()))return showToast('That pen name is taken');let photoURL=U.photoURL||'';if(pendingProfilePhoto){try{photoURL=await blobDataUrl(pendingProfilePhoto)}catch(e){console.error('Profile photo read failed:',e&&e.message);return showToast('Could not save your profile photo. Please try again.')}}if(!U.contractSigned)U.fullName=fn;if(pn!==U.pen){const old=U.pen;U.pen=pn;books.forEach(k=>{if(k.authorId===U.id)k.pen=pn});delete AH[old]}U.bio=$('pfB').value.trim();U.photoURL=photoURL;pendingProfilePhoto=null;saveState();showToast('Profile saved on this device');openMain('profileView')}
/* ---- writer comments ---- */
function renderComments(target){
 const root=target||($('authorSub')?.classList.contains('active')&&aT==='comments'?$('authorBody'):$('commentsBody'));
 if(!root)return;
 const L=myBooks().flatMap(k=>(k.comments||[]).map(c=>({k,c}))).sort((a,b)=>b.c.at-a.c.at);
 root.innerHTML=L.length?L.map(({k,c})=>{const s=auStyle(c.u);return `<div class="bcard" style="${c.rd?'':'border-color:var(--orange)'}"><div style="display:flex;gap:10px"><div class="av" style="width:38px;height:38px;font-size:17px;background:linear-gradient(135deg,hsl(${s.h},85%,60%),hsl(${s.h2},85%,50%))">${esc(c.u[0].toUpperCase())}</div><div style="flex:1;min-width:0"><b>${esc(c.u)}</b> <span class="dim" style="font-size:11px;margin:0">on</span> <span style="color:var(--orange);cursor:pointer;font-size:13px" onclick="openBook('${k.id}')">${esc(k.title)}</span><div style="font-size:14px;margin-top:6px;word-break:break-word">${esc(c.t)}</div>${(c.rp||[]).map(r=>`<div style="margin-top:8px;padding:8px 10px;background:var(--card2);border-radius:10px;font-size:13px"><b style="color:var(--orange)">${esc(r.u)}</b> ${esc(r.t)}</div>`).join('')}<div style="margin-top:8px;display:flex;justify-content:space-between"><span class="dim" style="font-size:11px;margin:0">${new Date(c.at).toLocaleString()}</span><span style="color:var(--orange);cursor:pointer;font-size:13px" onclick="replyBox('${k.id}','${c.id}')">Reply</span></div></div></div></div>`}).join(''):'<div class="ae" style="min-height:50vh"><div class="dim" style="text-align:center;max-width:260px">No comments yet. When readers comment on your books, you will see them here.</div></div>';
 L.forEach(({c})=>c.rd=true);renderProfile()
}
function replyBox(b,c){xs(`<div style="font-size:19px;font-weight:800;margin-bottom:10px">Reply</div><textarea id="rpT" class="edtx" style="min-height:90px;margin:0" placeholder="Write a reply..."></textarea><button class="mbtn" style="margin-top:14px" onclick="sendReply('${b}','${c}')">Send reply</button>`)}
async function sendReply(b,c){if(!U)return needAcct('Sign in to reply');const t=$('rpT').value.trim();if(!t)return;const k=byId(b),cm=(k.comments||[]).find(x=>x.id===c);cm.rp=cm.rp||[];cm.rp.push({u:U.pen,t});saveState();xc();renderComments()}
/* ---- money ---- */
const MNAME={wire:'Wire Transfer',payoneer:'Payoneer',paypal:'PayPal'},GEMI='<svg viewBox="0 0 24 24" width="18" height="18" fill="rgba(255,122,24,.25)" stroke="#FF7A18" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px"><path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M9 3l3 6 3-6M12 21L9 9M12 21l3-12"/></svg>',PACKS=[[100,'$0.99'],[550,'$4.99'],[1200,'$9.99']];
const MOMO_COUNTRIES=[
 ['Ghana','+233',['MTN MoMo','Telecel Cash','AirtelTigo Money']],['Nigeria','+234',['OPay','PalmPay','MTN MoMo Nigeria']],['Kenya','+254',['M-Pesa','Airtel Money']],['Cameroon','+237',['MTN MoMo','Orange Money']],['Uganda','+256',['MTN MoMo','Airtel Money']],['Tanzania','+255',['M-Pesa','Tigo Pesa','Airtel Money','Halopesa']],['Zambia','+260',['MTN MoMo','Airtel Money','Zamtel Kwacha']],['Rwanda','+250',['MTN MoMo','Airtel Money']],['Senegal','+221',['Orange Money','Wave','Free Money']],['Ivory Coast','+225',['Orange Money','MTN MoMo','Moov Money','Wave']],['Mali','+223',['Orange Money','Moov Money']],['Benin','+229',['MTN MoMo','Moov Money']],['Togo','+228',['T-Money','Moov Money']],['Burkina Faso','+226',['Orange Money','Moov Money']],['Guinea','+224',['Orange Money','MTN MoMo']],['Congo','+242',['MTN MoMo','Airtel Money']],['DRC','+243',['M-Pesa','Orange Money','Airtel Money']],['Mozambique','+258',['M-Pesa','e-Mola','mKesh']],['Malawi','+265',['Airtel Money','TNM Mpamba']],['Zimbabwe','+263',['EcoCash','OneMoney']]
];
const momoCountry=name=>MOMO_COUNTRIES.find(c=>c[0]===name);
const earnedOf=u=>books.filter(k=>k.authorId===u.id&&!k.short&&qualifies(k)).length*200;
const withdrawn=u=>payReqs.filter(r=>r.uid===u.id&&r.status!=='Rejected').reduce((a,r)=>a+r.amt,0);
const avail=u=>Math.max(0,earnedOf(u)-withdrawn(u));
const maskPay=p=>p.m==='wire'?'····'+String(p.acct||'').slice(-4):String(p.m==='payoneer'?p.pemail:p.ppemail||'').replace(/^(.).*(@.*)$/,'$1***$2');
function renderPay(){return note('Payments are unavailable in Free Gems mode.');const V=k=>esc((U.pay&&U.pay[k])||''),countryList=['Ghana','Nigeria','Kenya','Cameroon','Uganda','Tanzania','Zambia','Rwanda','Senegal','Ivory Coast','Mali','Benin','Togo','Burkina Faso','Guinea','Congo','DRC','Mozambique','Malawi','Zimbabwe','United States','United Kingdom','Canada','France','Germany','South Africa','Australia','India','Other'];let country=V('payCountry'),mc=momoCountry(country),form='';
 if(payM==='momo'){form=`<div class="fl"><i>*</i>What is your Country?</div><select id="pi_payCountry" class="tin" onchange="U.pay=Object.assign({},U.pay||{},{m:'momo',payCountry:this.value,network:'',momoNumber:''});renderPay()"><option value="">Select country</option>${countryList.map(c=>`<option ${country===c?'selected':''}>${c}</option>`).join('')}</select>`;
 if(mc){form+=`<div class="fl"><i>*</i>Network</div><select id="pi_network" class="tin" onchange="$('pi_momoNumber').value='${mc[1]} '"><option value="">Select network</option>${mc[2].map(n=>`<option ${V('network')===n?'selected':''}>${n}</option>`).join('')}</select><div class="fl"><i>*</i>MoMo Number</div><input id="pi_momoNumber" class="tin" type="tel" value="${V('momoNumber')||mc[1]+' '}" placeholder="${mc[1]}"><div class="fl"><i>*</i>Full Name</div><input id="pi_holder" class="tin" value="${esc(U.fullName||U.pen)}" disabled>`}
 else if(country)form+=`<div class="bcard"><b>Bank Transfer / Card</b><div class="fl"><i>*</i>Bank Name</div><input id="pi_bank" class="tin" value="${V('bank')}"><div class="fl"><i>*</i>Account Number</div><input id="pi_acct" class="tin" value="${V('acct')}"><div class="fl"><i>*</i>Account Name</div><input id="pi_holder" class="tin" value="${esc(U.fullName||U.pen)}" disabled></div>`;}
 if(payM==='wire')form=`<div class="fl"><i>*</i>Bank Name</div><input id="pi_bank" class="tin" value="${V('bank')}"><div class="fl"><i>*</i>Account Number</div><input id="pi_acct" class="tin" value="${V('acct')}"><div class="fl"><i>*</i>Account Name</div><input id="pi_holder" class="tin" value="${esc(U.fullName||U.pen)}" disabled>`;
 if(payM==='paypal')form=`<div class="fl"><i>*</i>PayPal email</div><input id="pi_ppemail" class="tin" type="email" value="${V('ppemail')}">`;
 $('payBody').innerHTML=`<div class="dim" style="margin:0 0 14px;font-size:13px">Choose how you want to be paid.</div><div class="mchips"><div class="mchip ${payM==='momo'||payM==='wire'?'on':''}" onclick="payM='momo';renderPay()">Mobile Money / Bank</div><div class="mchip ${payM==='paypal'?'on':''}" onclick="payM='paypal';renderPay()">PayPal</div></div>${form}<button class="mbtn" style="margin-top:28px" onclick="savePay()">Save payment details</button>${U.pay?`<div class="bcard" style="margin-top:18px"><div class="dim" style="margin:0;font-size:12px">Saved method</div><b>${esc(U.pay.m==='momo'?(U.pay.payCountry||''):(U.pay.m||''))} · ${esc(U.pay.holder||U.fullName||U.pen||'')}</b></div>`:''}`;
}
function savePay(){return showToast('Saving payment details is disabled in Free Gems mode.');const g=id=>(($('pi_'+id)||{value:''}).value||'').trim();
 if(payM==='momo'||payM==='wire'){const country=g('payCountry')||(U.pay&&U.pay.payCountry)||'';const mc=momoCountry(country);if(!country)return showToast('Select your country first');if(mc){const network=g('network'),number=g('momoNumber');if(!network)return showToast('Select a network');if(!number.startsWith(mc[1]))return showToast('MoMo number must start with '+mc[1]);U.pay={m:'momo',payCountry:country,network,momoNumber:number,holder:U.fullName||U.pen}}else{const bank=g('bank'),acct=g('acct');if(!bank||!acct)return showToast('Enter bank name and account number');U.pay={m:'bank',payCountry:country,bank,acct,holder:U.fullName||U.pen}}}
 else {const pp=g('ppemail');if(!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(pp))return showToast('Please enter a valid PayPal email');U.pay={m:'paypal',ppemail:pp,holder:U.fullName||U.pen}}
 showToast('Payment details saved');saveState();renderPay()}
function renderWd(){return note('Cash withdrawals are unavailable in Free Gems mode.');const a=avail(U),mq=payReqs.filter(r=>r.uid===U.id).sort((x,y)=>y.at-x.at),pend=mq.filter(r=>r.status==='Pending').reduce((x,r)=>x+r.amt,0),paid=mq.filter(r=>r.status==='Paid').reduce((x,r)=>x+r.amt,0),usd=n=>'$'+n.toFixed(2);
 $('wdBody').innerHTML=`<div class="bcard" style="text-align:center"><div class="dim" style="margin:0">Available to withdraw</div><div style="font-size:38px;font-weight:800;color:var(--orange)">${usd(a)}</div><div class="dim" style="font-size:12px;margin:0">Pending ${usd(pend)} · Paid ${usd(paid)}</div></div><div class="fl" style="margin-top:20px">Payout method</div>${U.pay?`<div class="bcard" style="margin:8px 0;display:flex;justify-content:space-between;align-items:center"><b>${MNAME[U.pay.m]} · ${esc(maskPay(U.pay))}</b><span style="color:var(--orange);cursor:pointer" onclick="openSub('payinfoSub')">Change</span></div>`:'<button class="mbtn2" style="width:100%;margin-top:8px;flex:none" onclick="openSub(\'payinfoSub\')">Add payment details</button>'}<div class="fl">Amount (USD)</div><input id="wdA" class="tin" type="number" inputmode="decimal" placeholder="Minimum $${MINPAY}" value="${a>=MINPAY?a.toFixed(2):''}"><button class="mbtn" style="margin-top:22px" onclick="reqWd()">Request withdrawal</button><div class="dim" style="font-size:12px;margin-top:12px">Minimum withdrawal is $${MINPAY}. Requests are reviewed by the Maknovels team.</div><div class="rv">HISTORY</div>${mq.length?mq.map(r=>`<div class="bcard" style="display:flex;justify-content:space-between;align-items:center"><div><b>${usd(r.amt)}</b><div class="dim" style="font-size:12px;margin:3px 0 0">${MNAME[r.method]} · ${new Date(r.at).toLocaleDateString()}</div></div><span style="color:${r.status==='Paid'?'#4ade80':r.status==='Rejected'?'#ff5a5a':'var(--orange)'};font-weight:700">${r.status}</span></div>`).join(''):'<div class="dim">No withdrawals yet</div>'}`}
function reqWd(){return showToast('Cash withdrawals are unavailable in Free Gems mode.');const a=avail(U),v=parseFloat($('wdA').value);if(!U.pay)return note('Add your payment details first');if(!(v>=MINPAY))return showToast('Minimum withdrawal is $'+MINPAY);if(v>a)return showToast('That is more than your available balance');payReqs.push({id:uid(),uid:U.id,pen:U.pen,amt:v,method:U.pay.m,mask:maskPay(U.pay),details:Object.assign({},U.pay),status:'Pending',at:Date.now()});notify(U.id,'Withdrawal requested','Your request for $'+v.toFixed(2)+' via '+MNAME[U.pay.m]+' is pending review.');showToast('Withdrawal requested');renderWd()}
async function renderGems(){
 if(!U)return;
 let balance=Number(U.gems)||0,daily=Number(dailyRewardState&&dailyRewardState.nextRewardGems)||2;
 const s=dailyRewardState||{},checked=s.checkedIn===true;
 const history=(U.gl||[]).filter(g=>/daily check-in|contest|unlock/i.test(String(g.t||'')));
 $('gemsBody').innerHTML=`<div class="bcard" style="text-align:center"><div class="dim" style="margin:0">Your Gems balance</div><div style="font-size:40px;font-weight:800;color:var(--orange)">${GEMI} ${balance}</div><div class="dim" style="font-size:12px;margin:0">${CHG} Gems unlock one chapter</div></div><div class="bcard"><div style="display:flex;justify-content:space-between"><b>Daily check-in streak</b><b style="color:var(--orange)">${Number(s.streak)||0} days</b></div><div style="display:flex;gap:6px;margin-top:12px">${streakProgressHTML(s.streak)}</div><div class="dim" style="font-size:12px;margin-top:10px">Day 1: 2 Gems · Day 2: 3 Gems · Day 3: 5 Gems · Day 7: 15 Gems + badge. Missing a day resets your streak to Day 1.</div><div class="dim" style="font-size:11px;margin-top:6px">New check-in day: 4:00 PM Ghana time.</div></div><button class="mbtn" style="margin-top:14px" onclick="checkIn()">${checked?'Checked in today ✓':`Daily check-in · +${daily} Gems`}</button>${checked?'<div class="dim" style="text-align:center;margin-top:8px">Come back after 4:00 PM Ghana time for your next check-in.</div>':''}<button class="mbtn2" style="width:100%;margin-top:12px;flex:none" onclick="openFreeGemsInfo()">How Free Gems Work</button><div class="rv">FREE GEMS HISTORY</div>${history.length?history.map(g=>`<div class="mrow" style="cursor:default"><span>${esc(String(g.t||''))}</span><span style="color:${g.d>0?'#4ade80':'#ff8a8a'}">${g.d>0?'+':''}${Number(g.d)||0}</span></div>`).join(''):'<div class="dim">No free Gem activity yet</div>'}`;
 refreshGemBalanceHeaders();
}
async function loadWallet(){
 if(!U)return false;
 let token='';try{token=localStorage.getItem(API_TOKEN_KEY)||''}catch(e){}
 if(!token)return false;
 try{
  const result=await apiFetch('/api/wallet');
  U.gems=Number(result.balance)||0;
  U.unlocked=Array.isArray(result.unlockedChapterIds)?result.unlockedChapterIds.map(String):[];
  U.gl=Array.isArray(result.transactions)?result.transactions.map(item=>({t:item.description,d:Number(item.amount)||0,at:item.created_at})):U.gl||[];
  dailyRewardState=result.daily||null;
  saveState();refreshGemBalanceHeaders();
  return true;
 }catch(e){console.warn('Wallet could not be loaded:',e.message||e);return false}
}
async function checkIn(){
 if(!U)return needAcct('Sign in to receive gems');
 try{
  const result=await apiFetch('/api/wallet/check-in',{method:'POST',body:'{}'});
  U.gems=Number(result.balance)||0;
  dailyRewardState=Object.assign({},dailyRewardState,{streak:result.streak,checkedIn:result.checkedIn,nextRewardGems:result.gemsAwarded||dailyRewardState&&dailyRewardState.nextRewardGems});
  await loadWallet();renderGems();
  showToast(result.gemsAwarded?'+'+result.gemsAwarded+' Gems added':'You already checked in today.');
 }catch(e){showToast(e.message||'Daily reward could not be claimed')}
}

function isSuperadminClient(){return !!U&&adminAccess.uid===U.id&&adminAccess.role==='superadmin'}
 async function loadAdminContests(){
  try{const result=await apiFetch('/api/admin/contests');adminContests=Array.isArray(result.contests)?result.contests:[]}catch(e){adminContests=[];showToast(e.message||'Could not load contest workspace')}
 }
 async function loadContestJudiciary(contestId){
  try{const suffix=contestId?'?contestId='+encodeURIComponent(contestId):'';const result=await apiFetch('/api/admin/contest-judiciary'+suffix);adminJudiciary={contests:result.contests||[],entries:result.entries||[]}}catch(e){adminJudiciary={contests:[],entries:[]};showToast(e.message||'Could not load Judiciary')}
 }
 function contestWorkspaceHTML(){
  const grouped=status=>adminContests.filter(c=>String(c.status||'draft').toLowerCase()===status);
  const card=c=>`<article class="admin-book-card" style="margin-top:12px"><div class="admin-book-heading">${c.cover_url?`<img class="admin-book-cover" src="${esc(backendAssetUrl(c.cover_url))}" alt="">`:''}<div style="flex:1"><b>${esc(c.title||'Untitled contest')}</b><div class="dim">${esc(c.status||'draft')} · ${Number(c.entry_count)||0} entries · v${Number(c.version)||1}</div><div class="dim">${c.starts_at?new Date(c.starts_at).toLocaleString():''} – ${c.ends_at?new Date(c.ends_at).toLocaleString():''}</div></div></div><div class="admin-action-row">${c.status==='draft'?`<button class="cbtn" onclick="publishContestFromAdmin('${c.id}')">Publish immediately</button>`:''}<button class="mbtn2" onclick="contestFormOpen=true;admTab='cw';renderAdmin()">Create or reopen contest</button></div></article>`;
  return `<section class="admin-search-panel"><div class="admin-section-heading"><div><div class="dim" style="margin:0;text-transform:uppercase;letter-spacing:.1em">WORKSPACE</div><h2>Contest creation & configuration</h2></div><button class="contest-add" onclick="contestFormOpen=!contestFormOpen;renderAdmin()"><span>+</span><b>New contest</b></button></div>${contestFormOpen?contestCreateFormHTML():''}</section>${[['draft','Drafts'],['scheduled','Scheduled'],['live','Published / Live'],['closed','Closed'],['completed','Completed']].map(([status,label])=>`<section class="admin-search-panel" style="margin-top:14px"><div class="admin-section-heading"><h2>${label}</h2><span class="contest-status active">${grouped(status).length}</span></div>${grouped(status).length?grouped(status).map(card).join(''):'<div class="admin-empty">No contests in this status.</div>'}</section>`).join('')}`;
 }
 function contestJudiciaryHTML(){
  return `<section class="admin-search-panel"><div class="admin-section-heading"><div><div class="dim" style="margin:0;text-transform:uppercase;letter-spacing:.1em">JUDICIARY</div><h2>Entry evaluation</h2></div><select class="tin" style="max-width:280px" onchange="loadContestJudiciary(this.value).then(()=>renderAdmin())"><option value="">All contests</option>${adminJudiciary.contests.map(c=>`<option value="${escAttr(String(c.id))}">${esc(c.title||'Contest')} · ${esc(c.status||'')}</option>`).join('')}</select></div></section><section class="admin-search-panel" style="margin-top:14px">${adminJudiciary.entries.length?adminJudiciary.entries.map(entry=>`<article class="admin-book-card" style="margin-top:12px"><div class="admin-section-heading"><div><h2>${esc(entry.book_title||'Untitled book')}</h2><div class="dim">${esc(entry.author_username||'Author')} · ID ${esc(entry.author_public_id||'—')} · ${esc(entry.genre||'')}</div></div><span class="contest-status active">${esc(entry.status||'pending')}</span></div><p>${esc(entry.synopsis||'No synopsis')}</p><div class="admin-action-row"><button class="mbtn2" onclick="judgeContestEntry('${entry.id}','reviewed')">Mark reviewed</button><button class="mbtn2" onclick="judgeContestEntry('${entry.id}','shortlist')">Shortlist</button><button class="mbtn2" onclick="judgeContestEntry('${entry.id}','finalist')">Finalist</button><button class="mbtn2 admin-danger" onclick="judgeContestEntry('${entry.id}','removed')">Remove</button><button class="cbtn" onclick="judgeContestEntry('${entry.id}','restored')">Restore</button></div></article>`).join(''):'<div class="admin-empty">No entries match the selected contest.</div>'}</section>`;
 }
 async function publishContestFromAdmin(id){
  try{await apiFetch('/api/admin/contests/'+encodeURIComponent(id)+'/publish',{method:'POST',body:'{}'});showToast('Contest published');await loadAdminContests();renderAdmin()}catch(e){showToast(e.message||'Could not publish contest')}
 }
 async function judgeContestEntry(id,action){
  let reason='',evidence='';
  if(['removed','restored','flagged'].includes(action)){reason=window.prompt(action==='removed'?'Removal reason:':'Reason:')||'';if(!reason)return;if(action==='removed')evidence=window.prompt('Supporting evidence or explanation (optional):')||''}
  try{await apiFetch('/api/admin/contest-entries/'+encodeURIComponent(id)+'/action',{method:'POST',body:JSON.stringify({action,reason,evidence})});showToast('Judging action recorded');await loadContestJudiciary();renderAdmin()}catch(e){showToast(e.message||'Judging action could not be saved')}
 }
let contestFormOpen=false;
function contestCreateFormHTML(){return `<div class="admin-contest-form"><div style="display:flex;justify-content:space-between;align-items:center"><b>New contest</b><button class="admin-icon-btn" aria-label="Close contest form" onclick="contestFormOpen=false;renderContests()">×</button></div><div class="fl">Contest name</div><input id="contestTitle" class="tin" maxlength="100" placeholder="Give the contest a clear title"><div class="fl">Description</div><textarea id="contestDescription" class="edtx" maxlength="4000" style="min-height:75px" placeholder="What should authors and readers know?"></textarea><div class="fl">Start date</div><input id="contestStart" class="tin" type="datetime-local"><div class="fl">End date</div><input id="contestEnd" class="tin" type="datetime-local"><div style="display:flex;gap:12px"><div style="flex:1"><div class="fl">Prize Gems</div><input id="contestPrizeGems" class="tin" type="number" min="0" step="1" value="0"></div><div style="flex:1"><div class="fl">Book limit</div><input id="contestMaxBooks" class="tin" type="number" min="1" max="500" value="50"></div></div><div class="fl">Rules</div><textarea id="contestRules" class="edtx" maxlength="12000" style="min-height:100px" placeholder="Contest rules and eligibility"></textarea><button class="mbtn" style="margin-top:14px" onclick="createContestFromForm()">Create contest</button></div>`}
async function createContestFromForm(){
 if(!isSuperadminClient())return showToast('Only Superadmins can create contests');
 const title=$('contestTitle').value.trim(),startsAt=$('contestStart').value,endsAt=$('contestEnd').value;
 if(!title||!startsAt||!endsAt)return showToast('Add a title, start date and end date.');
 try{await apiFetch('/api/admin/contests',{method:'POST',body:JSON.stringify({title,description:$('contestDescription').value.trim(),rules:$('contestRules').value.trim(),startsAt:new Date(startsAt).toISOString(),endsAt:new Date(endsAt).toISOString(),prizeGems:Number($('contestPrizeGems').value),maxBooks:Number($('contestMaxBooks').value)})});contestFormOpen=false;showToast('Contest created');await renderContests()}catch(e){showToast(e.message||'Contest could not be created')}
}
async function renderContests(){
 const target=$('contestBody');if(!target)return;
 target.innerHTML='<div class="dim">Loading contests…</div>';
 try{const result=await apiFetch('/api/contests'),contests=Array.isArray(result.contests)?result.contests:[];target.innerHTML=`<div class="contest-heading"><div><div class="dim" style="margin:0;text-transform:uppercase;letter-spacing:.12em">MakNovels events</div><h2>Contests</h2><p>Discover writing challenges and opportunities for the community.</p></div>${isSuperadminClient()?`<button class="contest-add" aria-label="Add contest" onclick="contestFormOpen=!contestFormOpen;renderContests()"><span>+</span><b>Create contest</b></button>`:''}</div>${contestFormOpen&&isSuperadminClient()?contestCreateFormHTML():''}${contests.length?`<div class="contest-grid">${contests.map(c=>`<article class="contest-card" role="button" tabindex="0" onclick="openContestDetails('${escAttr(String(c.id))}')" onkeydown="if(event.key==='Enter')openContestDetails('${escAttr(String(c.id))}')"><div class="contest-card-top"><span class="contest-status ${esc(c.status)}">${esc(c.status)}</span><span>${Number(c.prize_gems)||0} Gems</span></div><h3>${esc(c.title||'Contest')}</h3><p>${esc(c.description||c.introduction||'Contest details coming soon.')}</p><div class="contest-dates">${new Date(c.starts_at).toLocaleDateString()} – ${new Date(c.ends_at).toLocaleDateString()}</div></article>`).join('')}</div>`:empty('No contests have been announced yet.')}`}catch(e){target.innerHTML=`<div class="admin-error">${esc(e.message||'Could not load contests.')}</div>`}
}
function updateContestCountdowns(){
 document.querySelectorAll('[data-contest-countdown]').forEach(el=>{const end=Number(el.getAttribute('data-contest-countdown')),left=Math.max(0,end-Date.now()),days=Math.floor(left/86400000),hours=Math.floor(left%86400000/3600000),mins=Math.floor(left%3600000/60000),secs=Math.floor(left%60000/1000);el.textContent=left?`${days}d ${hours}h ${mins}m ${secs}s`:'ending soon'});
}
function openContestDetails(id){activeContest={id};openSub('contestSub');setTimeout(renderContestDetails,0)}
async function renderContestDetails(){
 if(!activeContest)return;
 const target=$('contestBody');if(!target)return;
 target.innerHTML='<div class="dim">Loading contest…</div>';
 try{
  const result=await apiFetch('/api/contests/'+encodeURIComponent(activeContest.id));
  const c=result.contest||{},books=Array.isArray(result.books)?result.books:[];
  target.innerHTML=`<button class="mbtn2" onclick="activeContest=null;renderContests()">← All contests</button><article class="contest-card" style="margin-top:12px"><div class="contest-heading"><div><span class="contest-status ${esc(c.status||'live')}">${esc(c.status||'live')}</span><h2>${esc(c.title||'Contest')}</h2></div></div>${c.cover_url?`<img src="${esc(backendAssetUrl(c.cover_url))}" alt="" style="width:100%;max-height:260px;object-fit:cover;border-radius:12px">`:''}<h3>Introduction</h3><p>${esc(c.introduction||c.description||'Contest details coming soon.')}</p><h3>Prizes</h3><div>${Array.isArray(c.prizes)?c.prizes.map(p=>`<div class="bcard"><b>${esc(p.title||'Award')}</b><div class="dim">${esc(p.description||p.reward||'')}</div></div>`).join(''):'<div class="dim">Prize details have not been configured.</div>'}</div><h3>Rules</h3><div class="dim">${esc(c.rules||'Contest rules have not been published.')}</div><h3 style="text-align:center">Salutation</h3><p style="text-align:center">${esc(c.salutation||'Good luck to all participants.')}</p></article><section class="contest-heading"><div><div class="dim">BOOKS</div><h2>Participating books</h2></div></section><div class="contest-grid">${books.length?books.map(b=>`<article class="contest-card"><h3>${esc(b.title||'Untitled book')}</h3><div class="dim">${esc(b.genre||'')} · ${Number(b.view_count)||0} views</div></article>`).join(''):'<div class="admin-empty">No approved entries are currently visible.</div>'}</div>`;
 }catch(e){target.innerHTML=`<div class="admin-error">${esc(e.message||'Contest could not be loaded.')}</div>`}
}
async function enterContestFromForm(){if(!U)return needAcct('Sign in to enter a contest');showToast('Contest entry is not available with the configured API.')}
async function voteContest(){if(!U)return needAcct('Sign in to vote');showToast('Contest voting is not available with the configured API.')}
async function renderLeaderboards(){
 const target=$('leaderboardBody');if(!target)return;
 target.innerHTML='<div class="dim">Leaderboard endpoints are not available with the configured API.</div>';
}
function setLeaderboardType(type){contestLeaderboardType=type;renderLeaderboards()}
async function paywall(id,i){
 if(!U)return needAcct('Sign in to unlock chapters');
 const k=byId(id),chapter=pubs(k)[i];
 if(!chapter)return;
 if(!await loadWallet())return showToast('Sign in through the MakNovels API to unlock this chapter.');
 const cost=Number(chapter.gem_cost)||CHG,balance=Number(U.gems)||0;
 xc();
 xs(`<div style="font-size:20px;font-weight:800;margin-bottom:6px">Keep reading</div><div class="dim" style="font-size:14px;line-height:1.6;margin:0 0 12px">${esc(k.title)} has a locked chapter. Unlock it with free Gems.</div><div style="margin:0 0 14px">${GEMI} Your balance: <b>${balance}</b> Gems</div><button class="mbtn" onclick="unlockCh('${id}',${i})">Unlock this chapter · ${cost} Gems</button>${balance<cost?'<div class="dim" style="font-size:13px;margin-top:14px;text-align:center">Come back tomorrow for free Gems.</div>':''}<div style="font-size:13px;margin-top:14px;text-align:center;cursor:pointer;color:var(--orange)" onclick="openFreeGemsInfo()">How Free Gems Work</div>`);
}
async function unlockCh(id,i){
 if(!U)return needAcct('Sign in to unlock chapters');
 const chapter=pubs(byId(id))[i];
 if(!chapter)return;
 try{
  const result=await apiFetch('/api/wallet/chapters/'+encodeURIComponent(chapter.serverId||chapter.id)+'/unlock',{method:'POST',body:'{}'});
  U.gems=Number(result.balance===undefined?U.gems:result.balance)||0;
  await loadWallet();
  xc();showToast(result.alreadyUnlocked?'This chapter is already unlocked':'Chapter unlocked');
  await readCh(id,i);
 }catch(e){if(e.status===402)return paywall(id,i);showToast(e.message||'Chapter could not be unlocked')}
}
/* ---- help, legal, reports ---- */
const LEGAL={terms:['Terms of Service',`1. Using Maknovels\nBy creating an account or using Maknovels you agree to these Terms.\n\n2. Your content\nAuthors own the stories they publish. By publishing, you give Maknovels permission to display, distribute and promote your work on the platform. You promise your work is your own, is not copied, and is not written by AI.\n\n3. Prohibited content\nNo plagiarism, hate speech, harassment, illegal content, sexual content involving minors, spam or scams. We may remove content and accounts that break these rules.\n\n4. Free Gems\nFree Gems are used to unlock chapters. They cannot be purchased or exchanged for cash in the current Free Gems mode.\n\n5. Contracts\nAny author contract terms are governed by the Author Agreement. The app does not process payments in Free Gems mode.\n\n6. Ending your account\nYou can stop using Maknovels at any time. We may suspend accounts that break these Terms.\n\n7. Contact\nmaknovels@gmail.com`],
privacy:['Privacy Policy',`What we collect\nYour email, pen name, bio, reading activity, library, comments and messages. For contract applications: the personal and identity details you submit.\n\nHow we use it\nTo run the platform, review contract applications, prevent abuse and keep MakNovels safe.\n\nSharing\nWe do not sell your information. We share it only when needed to operate MakNovels or when the law requires it.\n\nYour choices\nYou can edit your profile at any time. To delete your account or data, email maknovels@gmail.com.\n\nStorage\nThis early version stores data in your browser. A secure server will replace this before launch.`],
author:['Author Agreement',`MAKNOVELS AUTHOR AGREEMENTS\n\nMakNovels maintains separate Exclusive and Non-Exclusive agreements. After an application is reviewed, the Administrator selects the contract type and issues the complete matching agreement for the Book. Read that entire agreement before accepting or signing it; this application information is not the contract.\n\nThe Author signs first. The agreement becomes fully executed only after an authorised Administrator countersigns it. Full execution does not itself publish the Book: the Book also needs complete information, a valid cover, required publication checks, and separate Administrator publication approval.\n\nThe Author retains copyright. Exclusive and Non-Exclusive agreements have different publishing permissions, chapter access provisions, and earnings terms. The exact terms, including the US$100 Exclusive signing bonus and the Exclusive Monthly Attendance Bonus requirements, are stated in the selected complete agreement. Non-Exclusive chapters 1–5 are free and its stated revenue share applies as written.\n\nCompany legal name, registered address, and governing jurisdiction remain pending configuration. Do not issue a real agreement until those legal details are completed and reviewed. The platform records drawn signatures and signer timestamps; they are not a cryptographic or legally verified electronic signature unless a recognised provider is integrated.`],
copyright:['Copyright Complaints',`If you believe a story on Maknovels copies your work, tell us.\n\nWhat to include\nThe title of your work, where it is published, the title or link of the Maknovels book, and a short description.\n\nWhat happens next\nOur team reviews the report. If it is valid, the book may be taken down and the author notified. The author can reply and ask for a review.\n\nRepeat infringers\nAccounts with repeated violations may be removed.\n\nHow to report\nUse the Copyright complaint form in Help, or the flag icon on any book page.`],
ai:['AI Content Policy',`Maknovels is for human-written stories.\n\nNot allowed\nPublishing chapters that were written by AI tools.\n\nAllowed\nSpelling and grammar tools.\n\nChecks\nFor signed books, chapters are checked when you publish. A chapter flagged as AI shows "No AI work" and is not published. A repeated chapter shows "Chapter already uploaded".\n\nMistakes happen\nIf you think a check was wrong, email maknovels@gmail.com and our team will review it.`],
refund:['Free Gems Policy',`Free Gems\nGems are currently earned through daily check-ins and contest prizes. They cannot be purchased or exchanged for cash.\n\nUnlocked chapters\nUnlocks made with Gems are final.\n\nQuestions\nEmail maknovels@gmail.com with your account email and details.`]};
function legal(k){const [t,b]=LEGAL[k];xs(`<div style="font-size:20px;font-weight:800">${t}</div><div style="color:#e0a050;font-size:12px;margin:4px 0 10px">Draft. Have a lawyer review this before launch.</div><div style="max-height:52vh;overflow:auto;font-size:14px;line-height:1.6;color:#ddd;white-space:pre-wrap">${esc(b)}</div><button class="mbtn" style="margin-top:16px" onclick="xc()">Close</button>`)}
const FAQ=[['How do I start writing?','Sign in, open Profile, tap Author Center and choose Create Your First Story. Add a cover, title and details, then add chapters of at least 700 words. Publishing is free.'],['How do I apply for a contract?','Publish at least 5,000 words, then tap Apply for contract on your book and fill in the form. Our team reviews it and messages you in your Inbox.'],['How do I earn Gems?','Readers claim free Gems with the daily check-in and can win Gems through contests. Authors can publish for free and build a readership.'],['How do I unlock chapters?','The first 5 chapters of Non-Exclusive books are free. Other locked chapters can be unlocked with free Gems.'],['How are views counted?','A view counts once per account per book per day.'],['What is the AI check?','When you publish a chapter in a signed book, we check it is not AI-written or a repeat of an earlier chapter.'],['How do I get paid?','Payments and cash withdrawals are not available in Free Gems mode. No payment method is required.'],['I need more help','Email maknovels@gmail.com and we will reply as soon as we can.']];
function renderHelp(){$('helpBody').innerHTML=`<div class="bcard" style="text-align:center"><div class="dim" style="margin:0">Need help? Email us</div><a href="mailto:maknovels@gmail.com" style="color:var(--orange);font-weight:800;font-size:18px;text-decoration:none">maknovels@gmail.com</a></div><div class="rv">FAQ</div>${FAQ.map(q=>`<details class="bcard"><summary>${q[0]}</summary><div class="dim" style="margin-top:10px;font-size:13px;line-height:1.6">${q[1]}</div></details>`).join('')}<div class="rv">REPORT A PROBLEM</div><textarea id="hr_problem" class="edtx" style="min-height:90px" placeholder="Tell us what went wrong"></textarea><button class="mbtn" style="margin-top:12px" onclick="sendHelpReport('problem')">Send report</button><div class="rv">COPYRIGHT COMPLAINT</div><textarea id="hr_copyright" class="edtx" style="min-height:90px" placeholder="Your work's title, where it is published, and the Maknovels book that copies it"></textarea><button class="mbtn" style="margin-top:12px" onclick="sendHelpReport('copyright')">Send complaint</button><div class="rv">LEGAL</div>${[['terms','Terms of Service'],['privacy','Privacy Policy'],['author','Author Agreement'],['copyright','Copyright Complaints'],['ai','AI Content Policy'],['refund','Refund Policy']].map(l=>`<div class="mrow" onclick="legal('${l[0]}')"><span>${l[1]}</span><span>›</span></div>`).join('')}<div class="rv">APP DATA</div><button class="mbtn2" style="width:100%;flex:none;border-color:#555;color:#ccc" onclick="resetData()">Reset app data</button>`}
function reportBook(){if(!bkId)return;xs(`<div style="font-size:19px;font-weight:800;margin-bottom:6px">Report this book</div>${['Copyright infringement','AI-generated content','Inappropriate content','Spam or scam','Something else'].map(r=>`<div class="mitem" onclick="doReport('${r}')">${r}</div>`).join('')}`)}
async function doReport(r){if(!U)return needAcct('Sign in to report content');const k=byId(bkId);reports.unshift({id:uid(),kind:'book',bid:bkId,title:k.title,reason:r,by:U.pen,at:Date.now(),st:'Open'});saveState();xc();showToast('Reports are saved on this device; submission is unavailable with the configured API.')}
async function sendHelpReport(kind){if(!U)return needAcct('Sign in to send a report');const t=$('hr_'+kind).value.trim();if(t.length<10)return showToast('Please add a few more details');reports.unshift({id:uid(),kind,bid:'',title:kind==='copyright'?'Copyright complaint':'Problem report',reason:kind==='copyright'?'Copyright complaint':'Problem',text:t,by:U.pen,at:Date.now(),st:'Open'});saveState();$('hr_'+kind).value='';showToast('Report saved on this device; submission is unavailable with the configured API.') }
/* ---- author tools ---- */
async function bookStats(){const k=books[menuIdx],rt=k.ratings||[],avg=rt.length?(rt.reduce((a,b)=>a+b,0)/rt.length).toFixed(1)+' ('+rt.length+')':'-';$('asheet').classList.remove('show');xs(`<div style="font-size:19px;font-weight:800;margin-bottom:6px">${esc(k.title)}</div>${[['Readers (accounts)',vw(k)],['In libraries',k.hearts||0],['Comments',(k.comments||[]).length],['Published chapters',pubs(k).length],['Published words',fmt(wordsOf(k))],['Average rating',avg],['Chapters unlocked',k.unlocks||0]].map(r=>`<div class="mrow" style="cursor:default"><span>${r[0]}</span><span style="color:#fff">${r[1]}</span></div>`).join('')}<button class="mbtn" style="margin-top:16px" onclick="xc()">Close</button>`)}
function chMenu(id){const c=books[cb].chapters.find(x=>x.id===id)||{};xs(`<div class="mitem" onclick="xc();editCh('${id}')">Edit</div>${c.st==='p'?`<div class="mitem" onclick="chUnpub('${id}')">Unpublish (move to drafts)</div>`:''}<div class="mitem" style="color:#ff5a5a;border-bottom:0" onclick="chDel('${id}')">Delete</div>`)}
async function chUnpub(id){const k=books[cb],c=k.chapters.find(x=>x.id===id);if(!c)return;const chapterNumber=Number(c.chapter_number)||Math.max(0,...k.chapters.map(chapter=>Number(chapter.chapter_number)||0))+1;try{const result=await apiFetch('/api/books/'+encodeURIComponent(k.bookId)+'/chapters/'+chapterNumber,{method:'PUT',body:JSON.stringify({title:c.t,content:c.x,status:'draft',is_free:c.is_free===undefined?chapterNumber<=5:c.is_free,gem_cost:c.gem_cost===undefined?(chapterNumber<=5?0:5):c.gem_cost})});c.serverId=String(result.chapter.id);c.chapter_number=Number(result.chapter.chapter_number);c.st='d';delete c.pub;saveState();xc();ctab='d';renderCh();showToast('Moved to drafts')}catch(e){showToast(e.message||'Chapter could not sync')}}
async function chDel(id){const k=books[cb],c=k.chapters.find(x=>x.id===id);if(!c)return;const chapterNumber=Number(c.chapter_number)||k.chapters.indexOf(c)+1;try{await apiFetch('/api/books/'+encodeURIComponent(k.bookId)+'/chapters/'+chapterNumber,{method:'DELETE'});c.st='a';c.status='archived';saveState();xc();renderCh();showToast('Chapter archived')}catch(e){showToast(e.message||'Chapter could not be archived')}}
function runSched(){const now=Date.now();let ch=false;books.forEach(k=>(k.chapters||[]).forEach(c=>{if(c.st==='d'&&c.sched&&c.sched<=now){const prev=ed;ed={id:c.id};const r=c.w>=700?chkText(k,c.x||''):'short';ed=prev;delete c.sched;ch=true;if(r==='short')notify(k.authorId,'Scheduled chapter not published','"'+c.t+'" needs at least 700 words.');else if(r)notify(k.authorId,'Scheduled chapter not published','"'+c.t+'" was blocked: '+(r==='ai'?'No AI work':'Chapter already uploaded'));else{c.st='p';c.pub=new Date().toISOString();notify(k.authorId,'Chapter published','Your scheduled chapter "'+c.t+'" is now live.')}}}));if(ch&&$('chflow').classList.contains('show'))renderCh()}
function rdApply(){const f=$('rdflow');f.style.setProperty('--fs',rs.fs+'px');f.classList.toggle('rl-light',rs.th==='light');f.classList.toggle('rl-sepia',rs.th==='sepia')}
function rdSet(){xs(`<div style="font-size:19px;font-weight:800;margin-bottom:14px">Reading settings</div><div class="mrow" style="cursor:default"><span>Text size</span><span style="color:#fff"><b style="cursor:pointer;padding:0 14px;font-size:20px" onclick="rs.fs=Math.max(13,rs.fs-1);rdApply();rdSet()">A−</b>${rs.fs}<b style="cursor:pointer;padding:0 14px;font-size:20px" onclick="rs.fs=Math.min(26,rs.fs+1);rdApply();rdSet()">A+</b></span></div><div class="lbl" style="margin-top:16px"><span>Theme</span></div><div class="mchips">${['dark','sepia','light'].map(t=>`<div class="mchip ${rs.th===t?'on':''}" onclick="rs.th='${t}';rdApply();rdSet()">${t[0].toUpperCase()+t.slice(1)}</div>`).join('')}</div><button class="mbtn" style="margin-top:20px" onclick="xc()">Done</button>`)}
/* ---- admin dashboard ---- */
const empty=t=>`<div class="dim" style="padding:40px 0;text-align:center">${t}</div>`,swc=(on,fn)=>`<div class="sw ${on?'on':''}" onclick="${fn}"></div>`;
const aRow=(img,t,s,r)=>`<div class="bcard" style="display:flex;align-items:center;gap:12px;margin-top:12px;margin-bottom:0">${img?`<img src="${img}" style="width:44px;height:58px;border-radius:6px;object-fit:cover">`:''}<div style="flex:1;min-width:0"><b style="word-break:break-word">${t}</b><div class="dim" style="margin:3px 0 0;font-size:12px">${s}</div></div>${r||''}</div>`;
async function admApprove(){showToast('Contract review is not available with the configured API.')}
async function admReject(){showToast('Contract review is not available with the configured API.')}
async function admSign(){showToast('Contract signing is not available with the configured API.')}
let adminChatMessages=[],adminNotifications=[],adminList=[],adminBooks=[],adminContractApplications=[],adminAwaitingSignatures=[],adminAwaitingPublication=[],adminContractTemplates=[],adminContractSettings=null,adminContractSettingsError='',adminChatContacts=[],adminChatReply=null,adminChatUnsub=null,adminChatError='',adminManagementError='',adminBooksError='',adminContractApplicationsError='',adminAwaitingSignaturesError='',adminAwaitingPublicationError='',adminChatLoading=false,adminAudioUrls={},adminContractDocumentUrl='',adminApplicationCategory='all',adminApplicationStatus='all',adminApplicationSearch='';
function stopAdminChatUpdates(){if(adminChatUnsub){clearInterval(adminChatUnsub);adminChatUnsub=null}}
async function openAdminAddForm(){
 if(!isSuperadminClient())return showToast('Only Superadmins can add admins');
 xs(`<div style="font-size:19px;font-weight:800;margin-bottom:8px">Add an administrator</div><div class="dim" style="font-size:13px;line-height:1.55;margin-bottom:14px">The email must belong to an existing MakNovels account. Admin access disables Author Center for that account.</div><label class="fl" for="adminAddEmail">Registered account email</label><input id="adminAddEmail" class="tin" type="email" autocomplete="email" placeholder="name@example.com"><button class="mbtn" style="margin-top:18px" onclick="submitAdminAdd()">Grant admin access</button>`);
}
async function submitAdminAdd(){const email=$('adminAddEmail').value.trim().toLowerCase();if(!email)return showToast('Enter the registered account email.');try{await apiFetch('/api/admin/admins',{method:'POST',body:JSON.stringify({email})});xc();showToast('Admin access granted');await loadAdminManagement()}catch(e){showToast(e.message||'Could not add that admin')}}
async function submitAdminRemove(id){const admin=adminList.find(a=>String(a.id)===String(id));if(!admin)return;xs(`<div style="font-size:19px;font-weight:800">Remove admin access?</div><div class="dim" style="font-size:14px;line-height:1.6;margin:10px 0 18px">${esc(admin.email)} will lose admin access and recover their previous account role.</div><button class="mbtn" style="background:#b42332;color:#fff" onclick="confirmAdminRemove('${esc(id)}')">Remove access</button><button class="mbtn2" style="width:100%;margin-top:10px;flex:none" onclick="xc()">Cancel</button>`)}
async function confirmAdminRemove(id){try{await apiFetch('/api/admin/admins/'+encodeURIComponent(id),{method:'DELETE'});xc();showToast('Admin access removed');await loadAdminManagement()}catch(e){showToast(e.message||'Could not remove admin access')}}
async function loadAdminManagement(){adminManagementError='';try{const result=await apiFetch('/api/admin/admins');adminList=Array.isArray(result.admins)?result.admins:[]}catch(e){adminList=[];adminManagementError=e.message||'Could not load administrators'}if(admTab==='mgmt')renderAdmin()}
async function loadContractTemplateManagement(){adminContractSettingsError='';try{const [templates,settings]=await Promise.all([apiFetch('/api/contracts/admin/templates'),apiFetch('/api/contracts/admin/settings')]);adminContractTemplates=Array.isArray(templates.templates)?templates.templates:[];adminContractSettings=settings.settings||{}}catch(e){adminContractTemplates=[];adminContractSettings=null;adminContractSettingsError=e.message||'Could not load contract configuration'}if(admTab==='ct')renderAdmin()}
async function saveContractSettings(){const companyLegalName=$('companyLegalName')?.value||'',registeredAddress=$('companyRegisteredAddress')?.value||'',governingJurisdiction=$('companyJurisdiction')?.value||'';try{const result=await apiFetch('/api/contracts/admin/settings',{method:'PATCH',body:JSON.stringify({companyLegalName,registeredAddress,governingJurisdiction})});adminContractSettings=result.settings||{};showToast('Contract company details saved');renderAdmin()}catch(e){showToast(e.message||'Contract company details could not be saved')}}
async function saveContractTemplateVersion(type){const templateText=$('templateText_'+type)?.value||'';try{await apiFetch('/api/contracts/admin/templates/'+type,{method:'POST',body:JSON.stringify({templateText})});await loadContractTemplateManagement();showToast('New template version saved as inactive')}catch(e){showToast(e.message||'Template version could not be saved')}}
async function activateContractTemplate(type,version){try{await apiFetch('/api/contracts/admin/templates/'+type+'/'+encodeURIComponent(version)+'/activate',{method:'POST',body:JSON.stringify({})});await loadContractTemplateManagement();showToast('Template version activated for future offers')}catch(e){showToast(e.message||'Template version could not be activated')}}
async function loadAdminContractApplications(){adminContractApplicationsError='';adminAwaitingSignaturesError='';adminAwaitingPublicationError='';try{const isSuper=U&&U.role==='superadmin';const [contracts,applications,awaiting,publication]=await Promise.all([apiFetch('/api/contracts/admin/applications'),apiFetch('/api/admin/applications'),isSuper?apiFetch('/api/contracts/admin/contracts/awaiting-signature'):Promise.resolve({contracts:[]}),isSuper?apiFetch('/api/contracts/admin/contracts/awaiting-publication'):Promise.resolve({contracts:[]})]);const contractRows=Array.isArray(contracts.applications)?contracts.applications.map(a=>({...a,application_type:'contract'})):[];const centralRows=Array.isArray(applications.applications)?applications.applications:[];const ids=new Set(contractRows.map(a=>'contract:'+a.id));adminContractApplications=[...contractRows,...centralRows.filter(a=>a.application_type==='contest'||!ids.has('contract:'+a.id))];adminAwaitingSignatures=Array.isArray(awaiting.contracts)?awaiting.contracts:[];adminAwaitingPublication=Array.isArray(publication.contracts)?publication.contracts:[]}catch(e){adminContractApplications=[];adminAwaitingSignatures=[];adminAwaitingPublication=[];adminContractApplicationsError=e.message||'Could not load applications';adminAwaitingSignaturesError=e.message||'Could not load contracts awaiting signature';adminAwaitingPublicationError=e.message||'Could not load publication reviews'}if(admTab==='ap')renderAdmin()}
async function approveBookPublication(contractId){const discoverySection=$('publicationSection_'+contractId)?.value||'';if(!discoverySection)return showToast('Choose a Discover section first');try{await apiFetch('/api/contracts/admin/contracts/'+encodeURIComponent(contractId)+'/publication-approval',{method:'POST',body:JSON.stringify({discoverySection})});await Promise.all([loadAdminContractApplications(),refreshReaderCatalog()]);showToast('Book publication approved')}catch(e){showToast(e&&e.message||'Publication approval could not be saved')}}
async function reviewContractApplication(id,decision){
const contractType=$('offerType_'+id)?.value||'';
try{
 await apiFetch('/api/contracts/applications/'+encodeURIComponent(id)+'/review',{method:'POST',body:JSON.stringify({decision,contractType})});
 await loadAdminContractApplications();showToast(decision==='approve'?'Contract generated; administrator signature is required':decision==='reject'?'Application rejected':'Application moved to review');
}catch(e){showToast(e&&e.message||'Application review could not be saved')}
}
function rejectContractApplication(id){
 xs(`<div style="font-size:19px;font-weight:800">Reject contract application</div><div class="dim" style="margin:8px 0">Provide a reason for the author.</div><textarea id="contractRejectionReason" class="edtx" maxlength="2000" placeholder="Rejection reason"></textarea><div class="btnrow"><button class="mbtn2" onclick="xc()">Cancel</button><button class="mbtn" style="flex:1;width:auto;background:#b42332" onclick="confirmContractRejection('${escAttr(String(id))}')">Reject application</button></div>`);
}
async function confirmContractRejection(id){
 const rejectionReason=$('contractRejectionReason')?.value.trim()||'';
 if(!rejectionReason)return showToast('Add a rejection reason');
 try{
  await apiFetch('/api/contracts/applications/'+encodeURIComponent(id)+'/review',{method:'POST',body:JSON.stringify({decision:'reject',rejectionReason})});
  xc();await loadAdminContractApplications();showToast('Application rejected');
 }catch(e){showToast(e&&e.message||'Application rejection could not be saved')}
}
async function openApplicantAuthorCenter(applicationId){
 const application=adminContractApplications.find(item=>String(item.id)===String(applicationId)&&item.application_type==='contract');
 if(!application||!application.author_public_id)return showToast('Applicant profile is unavailable');
 applicationAuthorReview={applicationId:String(application.id),bookId:String(application.book_id),reviewViews:0};
 adminUserQuery=String(application.author_public_id);adminUserResult=null;adminUserLoading=true;admTab='us';renderAdmin();
 try{
  const view=await apiFetch('/api/admin/applications/'+encodeURIComponent(application.id)+'/author-center-view',{method:'POST',body:'{}'});
  applicationAuthorReview.reviewViews=Number(view.reviewViews)||0;
  const result=await apiFetch('/api/admin/users/'+encodeURIComponent(application.author_public_id));
  const user=result.user||{};
  adminUserResult=Object.assign({},user,{userId:user.user_id||'',pen:user.username||'',fullName:user.full_name||'',books:Array.isArray(user.books)?user.books:[]});
 }catch(e){adminUserResult={error:e.message||'Could not load applicant Author Center'}}
 finally{adminUserLoading=false;renderAdmin()}
}
function returnToApplications(){
 applicationAuthorReview=null;
 admTab='ap';
 renderAdmin();
 loadAdminContractApplications();
}
async function openApplicantReviewChapter(bookId,chapterId){
 const book=adminUserResult&&adminUserResult.books.find(item=>String(item.id)===String(bookId));
 const chapter=book&&(book.chapters||[]).find(item=>String(item.id)===String(chapterId));
 if(!chapter)return showToast('Chapter is unavailable');
 try{
  const result=await apiFetch('/api/admin/applications/'+encodeURIComponent(applicationAuthorReview.applicationId)+'/books/'+encodeURIComponent(bookId)+'/chapters/'+encodeURIComponent(chapterId)+'/review-view',{method:'POST',body:'{}'});
  applicationAuthorReview.reviewViews=Number(result.viewCount)||0;
  if(book)book.view_count=applicationAuthorReview.reviewViews;
 }catch(e){return showToast(e.message||'Chapter review view could not be recorded')}
 xs(`<div style="font-size:19px;font-weight:800">${esc(chapter.title||'Chapter')}</div><div class="dim" style="margin:5px 0 12px">Chapter ${Number(chapter.chapter_number)||'—'} · ${Number(chapter.word_count)||0} words · ${esc(chapter.status||'draft')}</div><div style="max-height:58vh;overflow:auto;white-space:pre-wrap;line-height:1.65;padding:12px;border:1px solid var(--border);border-radius:12px">${esc(chapter.content||'No chapter text.')}</div><button class="mbtn2" style="width:100%;margin-top:12px;flex:none" onclick="xc()">Close chapter</button>`);
 renderAdmin();
}
async function reviewContestApplication(id,decision){
 const reason=$('contestReason_'+id)?.value||'';
 try{
  await apiFetch('/api/admin/contest-applications/'+encodeURIComponent(id)+'/review',{method:'POST',body:JSON.stringify({decision,reason})});
  await loadAdminContractApplications();
  showToast(decision==='approved'?'Contest entry approved':decision==='rejected'?'Contest entry rejected':'Contest entry moved to review');
 }catch(e){showToast(e&&e.message||'Contest decision could not be saved')}
}
async function viewContractDocument(id){
try{
 const headers=new Headers(),token=localStorage.getItem(API_TOKEN_KEY)||'';if(token)headers.set('Authorization','Bearer '+token);
 const response=await fetch(API_URL+'/api/contracts/documents/'+encodeURIComponent(id),{headers});
 if(!response.ok){let payload={};try{payload=await response.json()}catch(e){}throw new Error(payload.error||'Document could not be loaded')}
 if(adminContractDocumentUrl)URL.revokeObjectURL(adminContractDocumentUrl);
 adminContractDocumentUrl=URL.createObjectURL(await response.blob());
 xs(`<div style="font-size:19px;font-weight:800;margin-bottom:10px">Private identity document</div><iframe title="Identity document preview" src="${esc(adminContractDocumentUrl)}" style="width:100%;height:65vh;border:0;background:#fff"></iframe><button class="mbtn2" style="margin-top:10px" onclick="xc()">Close</button>`);
}catch(e){showToast(e&&e.message||'Document could not be loaded')}
}
async function loadAdminBooks(){adminBooksError='';try{const result=await apiFetch('/api/admin/books');adminBooks=Array.isArray(result.books)?result.books:[]}catch(e){adminBooks=[];adminBooksError=e.message||'Could not load books'}if(admTab==='b')renderAdmin()}
async function adminUpdateCatalogBook(bookId,changes){try{await apiFetch('/api/admin/books/'+encodeURIComponent(bookId),{method:'PATCH',body:JSON.stringify(changes)});await loadAdminBooks();showToast('Book updated')}catch(e){showToast(e.message||'Book could not be updated')}}
function confirmCatalogBookDelete(bookId,title){xs(`<div style="font-size:19px;font-weight:800">Delete this book?</div><div class="dim" style="font-size:14px;line-height:1.6;margin:10px 0 18px">“${esc(title)}” and its chapters will be permanently deleted.</div><button class="mbtn" style="background:#b42332;color:#fff" onclick="deleteCatalogBook('${esc(bookId)}')">Delete book</button><button class="mbtn2" style="width:100%;margin-top:10px;flex:none" onclick="xc()">Cancel</button>`)}
async function deleteCatalogBook(bookId){try{await apiFetch('/api/admin/books/'+encodeURIComponent(bookId),{method:'DELETE'});xc();await loadAdminBooks();showToast('Book and chapters deleted')}catch(e){showToast(e.message||'Book could not be deleted')}}
function setAdminTab(tab){if(adminChatUnsub){clearInterval(adminChatUnsub);adminChatUnsub=null}admTab=tab;renderAdmin();if(tab==='mgmt')loadAdminManagement();if(tab==='ct')loadContractTemplateManagement();if(tab==='b')loadAdminBooks();if(tab==='ap')loadAdminContractApplications();if(tab==='chat'){loadAdminChat();adminChatUnsub=setInterval(()=>loadAdminChat(true),8000)}if(tab==='notifs')loadAdminNotifications()}
function adminMentionPicker(){if(!adminChatContacts.length)return showToast('No other admins are available to mention.');xs(`<div style="font-size:19px;font-weight:800;margin-bottom:8px">Mention an admin</div>${adminChatContacts.map((contact,index)=>`<button class="mitem" style="width:100%;background:transparent;color:var(--white);text-align:left" onclick="insertAdminMention(${index})"><span class="admin-staff-avatar">${esc((contact.username||contact.email||'A').slice(0,1).toUpperCase())}</span><span>${esc(contact.username||contact.email)}<small class="dim" style="display:block">${esc(contact.email||'')}</small></span></button>`).join('')}`)}
function insertAdminMention(index){const input=$('adminChatInput');if(!input)return;const contact=Number.isInteger(index)?adminChatContacts[index]:null,mention=contact?'@'+(contact.username||contact.email)+' ':'@',start=input.selectionStart,end=input.selectionEnd;xc();input.value=input.value.slice(0,start)+mention+input.value.slice(end);input.focus();input.setSelectionRange(start+mention.length,start+mention.length)}
function adminChatMentions(text){
 const out=[];
 (adminChatContacts||[]).forEach(c=>{const name=String(c.username||c.email||'').trim();if(name&&text.indexOf('@'+name)>=0)out.push(c.id)});
 return [...new Set(out)];
}
async function sendAdminChatText(){const input=$('adminChatInput'),text=input&&input.value.trim();if(!text)return showToast('Write a message first.');const mentions=adminChatMentions(text);try{await apiFetch('/api/admin/chat',{method:'POST',body:JSON.stringify({text,mentions,replyTo:adminChatReply&&adminChatReply.messageId})});if(input)input.value='';adminChatReply=null;await loadAdminChat(true)}catch(e){showToast(e.message||'Message could not be sent')}}
async function loadAdminChat(quiet){if(adminChatLoading)return;adminChatLoading=true;try{const result=await apiFetch('/api/admin/chat');adminChatMessages=Array.isArray(result.messages)?result.messages:[];adminChatContacts=Array.isArray(result.contacts)?result.contacts:[];adminChatError=''}catch(e){adminChatError=e.message||'Could not load admin chat';if(!quiet)showToast(adminChatError);else console.warn('Admin chat refresh failed:',e.message||e)}finally{adminChatLoading=false;if(admTab==='chat'){const input=$('adminChatInput'),draft=input&&input.value,start=input&&input.selectionStart,end=input&&input.selectionEnd,list=$('adminChatList'),scrollTop=list&&list.scrollTop;renderAdmin();if(input&&$('adminChatInput')){$('adminChatInput').value=draft;$('adminChatInput').setSelectionRange(start,end)}if(list&&$('adminChatList'))$('adminChatList').scrollTop=scrollTop}}}
async function deleteAdminChatMessage(id){try{await apiFetch('/api/admin/chat/'+encodeURIComponent(id),{method:'DELETE'});if(adminAudioUrls[id]){URL.revokeObjectURL(adminAudioUrls[id]);delete adminAudioUrls[id]}await loadAdminChat(true)}catch(e){showToast(e.message||'Message could not be deleted')}}
async function loadAdminChatAudio(id){if(adminAudioUrls[id])return renderAdmin();const input=$('adminChatInput'),draft=input&&input.value,start=input&&input.selectionStart,end=input&&input.selectionEnd;try{const headers=new Headers(),token=localStorage.getItem(API_TOKEN_KEY)||'';if(token)headers.set('Authorization','Bearer '+token);const response=await fetch(API_URL+'/api/admin/chat/'+encodeURIComponent(id)+'/audio',{headers});if(!response.ok){let payload={};try{payload=await response.json()}catch(e){}throw new Error(payload.error||'Audio could not be loaded')}adminAudioUrls[id]=URL.createObjectURL(await response.blob());renderAdmin();if(input&&$('adminChatInput')){$('adminChatInput').value=draft;$('adminChatInput').setSelectionRange(start,end)}}catch(e){showToast(e.message||'Audio could not be loaded')}}
function adminChatReplyTo(id){const m=adminChatMessages.find(x=>String(x.id)===String(id));if(!m)return;const input=$('adminChatInput'),draft=input&&input.value,start=input&&input.selectionStart,end=input&&input.selectionEnd;adminChatReply={messageId:m.id,senderPen:m.sender_name||'Admin',text:m.is_deleted?'Message deleted':m.text||m.audio_name||'Audio message'};renderAdmin();if(input&&$('adminChatInput')){$('adminChatInput').value=draft;$('adminChatInput').setSelectionRange(start,end)}setTimeout(()=>{$('adminChatInput')&&$('adminChatInput').focus()},0)}
async function sendAdminChatAttachment(kind,input){
 const file=input&&input.files&&input.files[0];if(!file)return;
 if(kind!=='audio'||!file.type.startsWith('audio/')){input.value='';return showToast('Choose an audio file.')}
 if(file.size>5*1024*1024){input.value='';return showToast('Audio must be 5 MB or smaller.')}
 try{const audioBase64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.onerror=()=>reject(new Error('Could not read the audio file'));reader.readAsDataURL(file)});await apiFetch('/api/admin/chat',{method:'POST',body:JSON.stringify({audioBase64,audioMime:file.type,audioName:file.name,text:$('adminChatInput')&&$('adminChatInput').value.trim()||'',replyTo:adminChatReply&&adminChatReply.messageId})});if($('adminChatInput'))$('adminChatInput').value='';adminChatReply=null;input.value='';await loadAdminChat(true)}catch(e){input.value='';showToast(e.message||'Audio could not be sent')}
}
async function openAdminChatAttachment(id){
 return loadAdminChatAudio(id);
}
async function loadAdminNotifications(){adminNotifications=[]}
async function markAdminNotification(id,page){if(page==='applications')return setAdminTab('ap');if(page==='reports')return setAdminTab('rp');renderAdmin()}
async function adminUpdateBook(bookId,changes){try{await apiFetch('/api/admin/books/'+encodeURIComponent(bookId),{method:'PATCH',body:JSON.stringify(changes)});if(admTab==='us')await lookupUserById();else await loadAdminBooks();showToast('Book updated')}catch(e){showToast(e.message||'Book could not be updated')}}
async function adminSaveBook(bookId){const title=$('adminTitle_'+bookId).value.trim(),synopsis=$('adminSynopsis_'+bookId).value,genre=$('adminGenre_'+bookId).value.trim();if(!title)return showToast('Book title cannot be empty.');await adminUpdateBook(bookId,{title,synopsis,genre})}
function adminConfirmDeleteBook(bookId){const book=adminUserResult&&adminUserResult.books.find(item=>String(item.id)===String(bookId));if(!book)return;xs(`<div style="font-size:19px;font-weight:800">Archive this book?</div><div class="dim" style="font-size:14px;line-height:1.6;margin:10px 0 18px">“${esc(book.title)}” will be hidden from readers. Chapters and reader unlock records will be retained.</div><button class="mbtn" style="background:#b42332;color:#fff" onclick="adminDeleteBook('${esc(bookId)}')">Archive book</button><button class="mbtn2" style="width:100%;margin-top:10px;flex:none" onclick="xc()">Cancel</button>`)}
async function adminDeleteBook(bookId){try{await apiFetch('/api/admin/books/'+encodeURIComponent(bookId),{method:'DELETE'});xc();await lookupUserById();showToast('Book archived; chapter records retained')}catch(e){showToast(e.message||'Book could not be archived')}}
function adminReviewChapter(bookId,chapterId){const book=adminUserResult&&adminUserResult.books.find(item=>String(item.id)===String(bookId)),chapter=book&&(book.chapters||[]).find(item=>String(item.id)===String(chapterId));if(!chapter)return;xs(`<div style="font-size:19px;font-weight:800">${esc(chapter.title||'Chapter')}</div><div class="dim" style="margin:5px 0 12px">Chapter ${Number(chapter.chapter_number)||'—'} · ${Number(chapter.word_count)||0} words · ${esc(chapter.status||'draft')}</div><div style="max-height:48vh;overflow:auto;white-space:pre-wrap;line-height:1.65;padding:12px;border:1px solid var(--border);border-radius:12px">${esc(chapter.content||'No chapter text.')}</div><div style="display:flex;gap:8px;margin-top:14px"><button class="mbtn2" onclick="adminSetChapterStatus('${esc(chapter.id)}','draft')">Move to draft</button><button class="mbtn" onclick="adminSetChapterStatus('${esc(chapter.id)}','published')">Approve & publish</button></div>`)}
async function adminSetChapterStatus(chapterId,status){try{await apiFetch('/api/admin/chapters/'+encodeURIComponent(chapterId),{method:'PATCH',body:JSON.stringify({status})});xc();await lookupUserById();showToast(status==='published'?'Chapter approved and published':'Chapter moved to draft')}catch(e){showToast(e.message||'Chapter could not be updated')}}
function admRep(id,a){const r=reports.find(x=>x.id===id),k=byId(r.bid);if(a==='dismiss')r.st='Dismissed';if(a==='takedown'&&k){k.hidden=true;r.st='Taken down';notify(k.authorId,'Your book was removed','"'+k.title+'" was removed after a report ('+r.reason+'). Email maknovels@gmail.com if you think this is a mistake.')}if(a==='restore'&&k){k.hidden=false;r.st='Dismissed'}renderAdmin()}
function admPay(){showToast('Cash payouts are unavailable in Free Gems mode.')}
function adminChatText(text){
 let s=esc(String(text||''));
 (adminChatContacts||[]).forEach(c=>{const name=String(c.username||c.email||'').trim();if(name)s=s.split('@'+name).join('<span style="color:#64aaff;font-weight:700">@'+esc(name)+'</span>')});
 return s;
}
function renderAdminLegacy(){const b=$('adminBody');
 if(!isAuthorizedAdmin()){b.innerHTML='<div class="ae"><div class="dim" style="text-align:center;max-width:280px">Admin tools are available only to accounts authorized by MakNovels. Sign in with your regular account.</div></div>';return}
 const nb=books.filter(k=>!k.short),apps=nb.filter(k=>k.applied&&!k.signed),rps=reports.filter(r=>r.st==='Open'),A=[...new Set([...nb.map(pen),...users.map(u=>u.pen)])];
 const TB=[['ap','Applications',apps.length],['rp','Reports',rps.length],['b','Books',0],['a','Authors',0],['sh','Shorts',0],['chat','Chat',0],['notifs','Notifications',0],['mgmt','Admins',0],['us','Find User',0]];let body='';
 if(admTab==='ap')body=apps.length?apps.map(k=>`<div class="bcard" style="margin-top:12px;margin-bottom:0"><div style="display:flex;gap:12px"><img src="${k.cover}" style="width:44px;height:58px;border-radius:6px;object-fit:cover"><div style="flex:1;min-width:0"><b>${esc(k.title)}</b><div class="dim" style="margin:3px 0 0;font-size:12px">${esc(pen(k))} · ${fmt(wordsOf(k))} words · author asked for ${esc(k.contract||'')}</div></div></div><div class="dim" style="font-size:12px;margin:10px 0 0;line-height:1.5">Outline: ${esc(((k.app&&k.app.outline)||'None').slice(0,160))}</div><div class="dim" style="margin-top:12px">Server contract review will be available in Phase F. Direct approval and signing are disabled.</div></div>`).join(''):empty('No pending contract applications');
 if(admTab==='rp')body=reports.length?reports.map(r=>{const k=byId(r.bid);return `<div class="bcard" style="margin-top:12px;margin-bottom:0"><b>${esc(r.reason)}</b> <span class="dim" style="font-size:12px;margin:0">· ${esc(r.st)}</span><div class="dim" style="font-size:12px;margin:4px 0 0">${esc(r.title)} · by ${esc(r.by)} · ${new Date(r.at).toLocaleDateString()}</div>${r.text?`<div style="font-size:13px;margin-top:8px;line-height:1.5">${esc(r.text)}</div>`:''}<div style="display:flex;gap:10px;margin-top:12px">${r.st==='Open'?`<button class="mbtn2" style="padding:9px" onclick="admRep('${r.id}','dismiss')">Dismiss</button>${k?`<button class="mbtn" style="flex:1;width:auto;padding:9px;background:#ff5a5a" onclick="admRep('${r.id}','takedown')">Take down book</button>`:''}`:(r.st==='Taken down'&&k?`<button class="mbtn2" style="padding:9px" onclick="admRep('${r.id}','restore')">Restore book</button>`:'')}</div></div>`}).join(''):empty('No reports');
 if(admTab==='py')body=empty('Cash payouts are unavailable in Free Gems mode.');
 if(admTab==='b')body=nb.length?nb.map(k=>{nb.forEach(x=>gid(x));return `<div class="bcard" style="margin-top:12px;margin-bottom:0"><div style="display:flex;align-items:center;gap:12px"><img src="${k.cover}" style="width:44px;height:58px;border-radius:6px;object-fit:cover"><div style="flex:1;min-width:0"><b style="word-break:break-word">${esc(k.title)}</b><div class="dim" style="margin:3px 0 0;font-size:12px">${esc(pen(k))} · ${k.signed?'Signed ('+esc(k.contract||'')+')':k.applied?'Applied':'Unsigned'}${k.hidden?' · Removed':''}</div></div>${swc(!hideB.includes(k.id),`admTogB('${k.id}')`)}</div><div class="dim" style="margin-top:12px">Direct Sign/Unsign actions are disabled. Contract signatures require the server workflow.</div></div>`}).join(''):empty('No books yet');
 if(admTab==='a')body=A.length?A.map(p=>{const st=auStyle(p);return aRow('',esc(p),books.filter(k=>pen(k)===p&&!k.short).length+' book(s)',swc(!hideA.includes(p),`admTogA(${ai(p)})`)).replace('<div style="flex:1','<div class="av" style="background:linear-gradient(135deg,hsl('+st.h+',85%,60%),hsl('+st.h2+',85%,50%))">'+esc(p[0].toUpperCase())+'</div><div style="flex:1')}).join(''):empty('No authors yet');
 if(admTab==='sh'){const S2=books.filter(k=>k.short);body=S2.length?S2.map(k=>aRow(k.cover,esc(k.title),esc(pen(k))+' · '+(k.hidden?'Removed':k.selected?'Handpicked':'Live'),'<div style="display:flex;flex-direction:column;align-items:flex-end;gap:8px">'+swc(!!k.selected,`admSel('${k.id}')`)+`<span style="font-size:11px;color:#ff8a8a;cursor:pointer" onclick="admHide('${k.id}')">${k.hidden?'Restore':'Remove'}</span></div>`)).join(''):empty('No shorts yet')}
 if(admTab==='chat'){body=`<div id="adminChatList" style="display:flex;flex-direction:column;gap:8px">${adminChatMessages.length?adminChatMessages.map(m=>{const id=esc(m.messageId||m.id);const mine=m.senderUid===U.id;const media=m.type==='image'||m.type==='file';const viewed=m.uploadStatus==='viewed_once'||m.viewOnce&&m.viewedBy&&m.viewedBy.length>0;const deleteAllowed=mine||adminAccess.role==='superadmin';let mediaHtml='';if(media&&viewed){mediaHtml='<div class="dim" style="margin-top:8px">🔒 This message was viewed once</div>'}else if(m.type==='image'&&m.uploadStatus==='ready'){mediaHtml=`<img id="chatImg_${id}" data-chat-path="${esc(m.storagePath||'')}" src="" alt="${esc(m.fileName||'Admin chat image')}" style="display:none;margin-top:8px;width:100%;max-height:220px;border-radius:8px;object-fit:cover;cursor:pointer" onclick="openAdminChatAttachment('${id}')"><button class="mbtn2" style="margin-top:8px;width:100%" onclick="openAdminChatAttachment('${id}')">🖼️ View full image${m.viewOnce?' · View Once':''}</button>`}else if(m.type==='file'&&m.uploadStatus==='ready'){mediaHtml=`<button class="mbtn2" style="margin-top:8px;width:100%;text-align:left" onclick="openAdminChatAttachment('${id}')">📎 ${esc(m.fileName||'File')} · ${m.fileSize?Math.ceil(m.fileSize/1024)+' KB':''}${m.viewOnce?' · View Once':''} — Download</button>`}return `<div class="bcard" style="align-self:${mine?'flex-end':'flex-start'};max-width:88%;border-radius:14px" oncontextmenu="adminChatReplyTo('${id}');return false"><div style="display:flex;justify-content:space-between;gap:10px"><b>${esc(m.senderPen||m.senderEmail||'Admin')} <span style="color:${m.senderRole==='superadmin'?'#ffb02e':'var(--orange)'}">${esc((m.senderRole||'admin').toUpperCase())}</span></b><span style="color:#aaa;font-size:11px;cursor:pointer" onclick="adminChatReplyTo('${id}')">Reply</span></div>${m.reply?`<div style="margin-top:8px;border-left:3px solid var(--orange);padding:5px 8px;background:#111;color:#bbb;font-size:12px">${esc(m.reply.senderPen||'Admin')}: ${esc(m.reply.text||m.reply.fileName||'Attachment')}</div>`:''}${m.text&&m.type==='text'?`<div style="margin-top:8px">${adminChatText(m.text)}</div>`:''}${mediaHtml}${m.text&&m.type!=='text'&&m.uploadStatus==='ready'?`<div style="margin-top:8px">${adminChatText(m.text)}</div>`:''}<div class="dim" style="font-size:11px;margin-top:6px">${m.createdAt&&m.createdAt.toDate?esc(m.createdAt.toDate().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})):''}${mine?' · '+adminChatReceipt(m):''}${deleteAllowed?` · <span style="color:#ff8a8a;cursor:pointer" onclick="deleteAdminChatMessage('${id}')">Delete for everyone</span>`:''}</div></div>`}).join(''):empty('No admin messages yet')}</div>${adminChatReply?`<div class="bcard" style="margin-top:10px;padding:8px"><b style="font-size:12px">Replying to ${esc(adminChatReply.senderPen)}</b><div class="dim" style="font-size:12px;margin-top:3px">${esc(adminChatReply.text)}</div><span style="float:right;color:#ff8a8a;cursor:pointer" onclick="adminChatReply=null;renderAdmin()">×</span></div>`:''}<div style="margin-top:10px"><div class="dim" style="font-size:11px;margin:0 0 6px">@Name suggestions appear when you type @</div><input id="adminChatInput" class="input" maxlength="2000" placeholder="Text message" list="adminChatTags"><datalist id="adminChatTags">${adminChatContacts.map(c=>`<option value="@${esc(c.pen||c.email||'Admin')}"></option>`).join('')}</datalist><div style="display:flex;gap:8px;margin-top:8px;align-items:center"><label class="mbtn2" style="width:auto;padding:9px 12px;cursor:pointer">🖼️ Image<input type="file" accept="image/jpeg,image/png,image/webp" hidden onchange="sendAdminChatAttachment('image',this)"></label><label class="mbtn2" style="width:auto;padding:9px 12px;cursor:pointer">📎 File<input type="file" accept=".pdf,.docx,.txt,.zip,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,application/zip" hidden onchange="sendAdminChatAttachment('file',this)"></label><label class="dim" style="margin:0;white-space:nowrap"><input type="checkbox" ${adminChatViewOnce?'checked':''} onchange="adminChatViewOnce=this.checked"> View Once</label><button class="cbtn" style="margin-left:auto" onclick="sendAdminChatText()">Send</button></div><div class="dim" style="font-size:11px;margin:8px 0 0">View Once - screenshots cannot be blocked in browser</div></div>`;setTimeout(loadAdminChat,0)}
 if(admTab==='notifs'){body=adminNotifications.length?adminNotifications.map(n=>`<div class="bcard" style="${n.read?'opacity:.7':''}" onclick="markAdminNotification('${esc(n.id)}','${esc(n.page||'')}')"><b>${esc(n.title||'Notification')}</b><div class="dim" style="margin-top:6px">${esc(n.message||n.body||'')}</div><div class="dim" style="font-size:11px;margin-top:6px">${n.read?'Read':'Unread'} · ${n.createdAt&&n.createdAt.toDate?n.createdAt.toDate().toLocaleString():''}</div></div>`).join(''):empty('No admin notifications');setTimeout(loadAdminNotifications,0)}
 if(admTab==='mgmt'){const superOnly=adminAccess.role==='superadmin';body=(superOnly?`<button class="mbtn" style="margin:10px 0" onclick="openAdminAddForm()">+ Add Admin</button>`:'')+(adminList.length?adminList.map(a=>`<div class="bcard"><div style="display:flex;justify-content:space-between"><b>${esc(a.email||'')}</b><span style="color:var(--orange)">${esc((a.role||'admin').toUpperCase())}</span></div><div class="dim" style="margin-top:6px;font-size:12px">Pen: ${esc(a.pen||a.penName||'—')} · Added by: ${esc(a.addedBy||'—')}</div>${superOnly&&a.uid&&a.email&&String(a.email).toLowerCase()!==String(U.email||'').toLowerCase()?`<div style="display:flex;gap:8px;margin-top:10px"><select id="role_${esc(a.uid)}" class="tin" style="margin:0"><option value="admin" ${a.role==='admin'?'selected':''}>Admin</option><option value="superadmin" ${a.role==='superadmin'?'selected':''}>Superadmin</option></select><button class="cbtn" onclick="submitAdminRole('${esc(a.uid)}',$('role_${esc(a.uid)}').value)">Change</button><button class="mbtn2" style="border-color:#ff5a5a;color:#ff5a5a" onclick="submitAdminRemove('${esc(a.uid)}')">Remove</button></div>`:''}</div>`).join(''):empty('No admins loaded'));setTimeout(loadAdminManagement,0)}
 if(admTab==='us'){const found=adminUserResult&&!adminUserResult.error?adminUserResult:null;body=`<div class="dim" style="margin:4px 0 12px">Search using the 9-digit MakNovels ID shown on the user's profile.</div><div style="display:flex;gap:8px"><input id="adminUserId" class="input" style="margin:0;min-width:0" inputmode="numeric" maxlength="9" placeholder="9-digit ID" value="${esc(adminUserQuery)}" oninput="adminUserQuery=this.value.replace(/\\D/g,'').slice(0,9)" onkeydown="if(event.key==='Enter')lookupUserById()"><button class="cbtn" style="flex-shrink:0" onclick="lookupUserById()">Search</button></div>${adminUserLoading?'<div class="dim" style="margin-top:16px">Searching…</div>':adminUserResult&&adminUserResult.error?`<div class="dim" style="margin-top:16px">${esc(adminUserResult.error)}</div>`:found?`<div class="bcard" style="margin-top:14px"><div><span class="dim">MakNovels ID</span><br><b style="color:var(--orange)">${esc(found.userId)}</b></div><div style="margin-top:10px"><span class="dim">Pen name</span><br><b>${esc(found.pen||'—')}</b></div><div style="margin-top:10px"><span class="dim">Full name</span><br><b>${esc(found.fullName||'—')}</b></div><div style="margin-top:10px"><span class="dim">Email</span><br><b style="word-break:break-word">${esc(found.email||'—')}</b></div><div style="margin-top:10px"><span class="dim">Account type</span><br><b>${esc(found.role||'reader')}</b></div><div style="margin-top:10px"><span class="dim">Bio</span><br><span>${esc(found.bio||'—')}</span></div>${found.createdAt?`<div class="dim" style="margin-top:10px">Registered ${new Date(found.createdAt).toLocaleDateString()}</div>`:''}</div>`:''}`}
 b.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b style="font-size:19px">Admin Dashboard</b>${adminAccess.role==='superadmin'?`<button class="cbtn" onclick="openAdminAddForm()">+ Add Admin</button>`:''}</div><div class="dim" style="margin:0 0 6px;font-size:13px">Authorized admin account. Use the same MakNovels email and password used to sign in.</div><div class="tabsx" style="padding-top:8px">${TB.map(([k,l,n])=>`<div class="tx ${k===admTab?'on':''}" onclick="admTab='${k}';renderAdmin()">${l}${n?` (${n})`:''}</div>`).join('')}</div>`+body;if(admTab==='chat'&&$('adminChatInput'))$('adminChatInput').maxLength=5000}
function adminAccountHTML(found){
 const booksHtml=found.books.length?found.books.map(book=>`<article class="admin-book-card"><div class="admin-book-heading">${book.cover_url?`<img src="${esc(backendAssetUrl(book.cover_url))}" alt="" class="admin-book-cover">`:''}<div style="flex:1;min-width:0"><b>${esc(book.title||'Untitled book')}</b><div class="dim">${esc(book.genre||'Uncategorized')} · ${Number(book.chapter_count)||0} chapters</div><div class="admin-status-row"><span class="contest-status ${book.is_hidden?'ended':'active'}">${book.is_hidden?'Hidden':esc(book.status||'draft')}</span>${book.featured?'<span class="contest-status upcoming">Featured</span>':''}</div></div></div><div class="admin-edit-grid"><label>Title<input id="adminTitle_${book.id}" class="input" maxlength="200" value="${esc(book.title||'')}"></label><label>Genre<input id="adminGenre_${book.id}" class="input" maxlength="100" value="${esc(book.genre||'')}"></label><label class="admin-edit-wide">Synopsis<textarea id="adminSynopsis_${book.id}" class="edtx" maxlength="10000">${esc(book.synopsis||'')}</textarea></label><button class="cbtn" onclick="adminSaveBook('${book.id}')">Save book details</button></div><div class="admin-action-row"><button class="mbtn2" onclick="adminUpdateBook('${book.id}',{featured:${!book.featured}})">${book.featured?'Remove from feature banner':'Feature on home banner'}</button><button class="mbtn2" onclick="adminUpdateBook('${book.id}',{hidden:${!book.is_hidden}})">${book.is_hidden?'Restore visibility':'Hide book'}</button><button class="mbtn2 admin-danger" onclick="adminConfirmDeleteBook('${book.id}')">Delete book</button></div><div class="admin-chapter-list"><b>Chapter review</b>${book.chapters&&book.chapters.length?book.chapters.map(chapter=>`<button class="admin-chapter-row" onclick="adminReviewChapter('${book.id}','${chapter.id}')"><span>${Number(chapter.chapter_number)||'—'}. ${esc(chapter.title||'Untitled chapter')}</span><span>${esc(chapter.status||'draft')} · ${Number(chapter.word_count)||0} words&nbsp; ›</span></button>`).join(''):empty('No chapters on this book.')}</div></article>`).join(''):empty('This account has no books yet.');
 return `<section class="admin-account-card"><div class="admin-account-top"><div><div class="dim" style="margin:0;text-transform:uppercase;letter-spacing:.1em">Account profile</div><h2>${esc(found.pen||'MakNovels member')}</h2></div><span class="contest-status ${found.role==='admin'||found.role==='superadmin'?'upcoming':'active'}">${esc(found.role||'reader')}</span></div><div class="admin-profile-grid"><div><small>MakNovels ID</small><b>${esc(found.userId)}</b></div><div><small>Email</small><b>${esc(found.email||'—')}</b></div><div><small>Full name</small><b>${esc(found.fullName||'—')}</b></div><div><small>Joined</small><b>${found.created_at?new Date(found.created_at).toLocaleDateString():'—'}</b></div></div><p class="admin-bio">${esc(found.bio||'No profile bio.')}</p><div class="admin-section-heading"><b>Published work & account books</b><span>${found.books.length} book${found.books.length===1?'':'s'}</span></div>${booksHtml}</section>`;
}
function applicantAuthorCenterHTML(found){
 const context=applicationAuthorReview;
 const book=found.books.find(item=>String(item.id)===String(context&&context.bookId));
 if(!book)return `<button class="mbtn2" onclick="returnToApplications()">← Back to Applications</button><div class="admin-error">The applicant’s book could not be found.</div>`;
 const chapters=Array.isArray(book.chapters)?book.chapters:[];
 return `<section class="admin-account-card"><button class="mbtn2" onclick="returnToApplications()">← Back to Applications</button><div class="admin-account-top" style="margin-top:14px"><div><div class="dim" style="margin:0;text-transform:uppercase;letter-spacing:.1em">Applicant Author Center</div><h2>${esc(found.pen||'Author')}</h2></div><span class="contest-status active">Read-only review</span></div><div class="admin-profile-grid"><div><small>Registered name</small><b>${esc(found.fullName||'—')}</b></div><div><small>Author email</small><b>${esc(found.email||'—')}</b></div><div><small>Book under application</small><b>${esc(book.title||'Untitled book')}</b></div> <div><small>Admin review sessions</small><b>${Number(context.reviewViews)||0}</b></div><div><small>Book views</small><b>${Number(book.view_count)||0}</b></div></div><p class="admin-bio">${esc(book.synopsis||'No book synopsis submitted.')}</p><div class="admin-section-heading"><b>${esc(book.title||'Book')} · Chapters</b><span>${chapters.length} chapter${chapters.length===1?'':'s'}</span></div>${chapters.length?chapters.map(chapter=>`<button class="admin-chapter-row" onclick="openApplicantReviewChapter('${escAttr(String(book.id))}','${escAttr(String(chapter.id))}')"><span>${Number(chapter.chapter_number)||'—'}. ${esc(chapter.title||'Untitled chapter')}</span><span>${esc(chapter.status||'draft')} · ${Number(chapter.word_count)||0} words&nbsp; ›</span></button>`).join(''):'<div class="admin-empty">This book has no chapters yet.</div>'}</section>`;
}
function renderAdmin(){
 const target=$('adminBody');
 if(!target)return;
 if(!isAuthorizedAdmin()){target.innerHTML='<div class="admin-error">Admin tools are available only to accounts authorized by MakNovels. Sign in with your regular account.</div>';return}
 const superOnly=U.role==='superadmin',tabs=[['ap','Applications'],...(superOnly?[['ct','Contracts'],['cw','WORKSPACE'],['cj','JUDICIARY']]:[]),['rp','Reports'],['b','Books'],['a','Authors'],['sh','Shorts'],['chat','Staff chat'],['notifs','Notifications'],['mgmt','Admins'],['us','Find account']];
 if(!superOnly&&admTab==='ct')admTab='ap';
 const pending=adminContractApplications.filter(application=>!['approved','rejected','fully_executed','active','cancelled'].includes(application.status)).length,openReports=reports.filter(report=>report.st==='Open').length;
 let body='';
 if(admTab==='us'){
  const found=adminUserResult&&!adminUserResult.error?adminUserResult:null;
  body=applicationAuthorReview
    ?adminUserLoading?'<div class="admin-loading">Opening the applicant’s Author Center…</div>':adminUserResult&&adminUserResult.error?`<button class="mbtn2" onclick="returnToApplications()">← Back to Applications</button><div class="admin-error">${esc(adminUserResult.error)}</div>`:found?applicantAuthorCenterHTML(found):'<div class="admin-loading">Loading applicant profile…</div>'
    :`<section class="admin-search-panel"><div class="admin-section-heading"><div><div class="dim" style="margin:0;text-transform:uppercase;letter-spacing:.1em">Account lookup</div><h2>Find a member</h2></div></div><p>Search by the member’s unique 9-digit MakNovels ID. Account details and book moderation tools will appear below.</p><div class="admin-search-row"><input id="adminUserId" class="input" inputmode="numeric" maxlength="9" placeholder="e.g. 123456789" value="${esc(adminUserQuery)}" oninput="adminUserQuery=this.value.replace(/\\D/g,'').slice(0,9)" onkeydown="if(event.key==='Enter')lookupUserById()"><button class="cbtn" onclick="lookupUserById()" ${adminUserLoading?'disabled':''}>${adminUserLoading?'Searching…':'Search ID'}</button></div></section>${adminUserLoading?'<div class="admin-loading">Searching the member directory…</div>':adminUserResult&&adminUserResult.error?`<div class="admin-error">${esc(adminUserResult.error)}</div>`:found?adminAccountHTML(found):'<div class="admin-empty">Search for a member to review their account and books.</div>'}`;
 }
 if(admTab==='mgmt')body=`<section class="admin-search-panel"><div class="admin-section-heading"><div><div class="dim" style="margin:0;text-transform:uppercase;letter-spacing:.1em">Access control</div><h2>Administrator team</h2></div>${superOnly?'<button class="cbtn" onclick="openAdminAddForm()">+ Add admin</button>':''}</div><p>Admin access is assigned to an existing account. Admins can use the moderation tools but cannot publish from Author Center.</p>${adminManagementError?`<div class="admin-error">${esc(adminManagementError)}</div>`:''}${adminList.length?adminList.map(admin=>`<div class="admin-staff-row"><div class="admin-staff-avatar">${esc((admin.username||admin.email||'A').slice(0,1).toUpperCase())}</div><div style="flex:1;min-width:0"><b>${esc(admin.username||'MakNovels member')}</b><div class="dim">${esc(admin.email||'')}</div><small>Added ${admin.admin_assigned_at?new Date(admin.admin_assigned_at).toLocaleDateString():'as a superadmin'}${admin.added_by?' · by '+esc(admin.added_by):''}</small></div><span class="contest-status ${admin.role==='superadmin'?'upcoming':'active'}">${esc(admin.role)}</span>${superOnly&&admin.role==='admin'?`<button class="mbtn2 admin-danger" onclick="submitAdminRemove('${admin.id}')">Remove</button>`:''}</div>`).join(''):adminManagementError?'':'<div class="admin-empty">No administrators are listed yet.</div>'}</section>`;
 if(admTab==='ct')body=adminContractSettingsError?`<div class="admin-error">${esc(adminContractSettingsError)}</div>`:`<section class="admin-search-panel"><div class="admin-section-heading"><div><div class="dim" style="margin:0;text-transform:uppercase;letter-spacing:.1em">Legal configuration</div><h2>MakNovels company details</h2></div></div><p>Values left empty are rendered as clearly marked pending-configuration fields. Complete and review these details before issuing real agreements.</p><label class="fl">Registered company legal name</label><input id="companyLegalName" class="tin" maxlength="300" value="${esc(adminContractSettings?.company_legal_name||'')}"><label class="fl">Registered company address</label><textarea id="companyRegisteredAddress" class="edtx" maxlength="1000">${esc(adminContractSettings?.registered_address||'')}</textarea><label class="fl">Governing jurisdiction</label><input id="companyJurisdiction" class="tin" maxlength="300" value="${esc(adminContractSettings?.governing_jurisdiction||'')}"><button class="cbtn" style="margin-top:12px" onclick="saveContractSettings()">Save company details</button></section>${['exclusive','non_exclusive'].map(type=>{const versions=adminContractTemplates.filter(item=>item.template_key===type),active=versions.find(item=>item.is_active),title=type==='exclusive'?'MAKNOVELS EXCLUSIVE AUTHOR AGREEMENT':'MAKNOVELS NON-EXCLUSIVE AUTHOR AGREEMENT';return `<section class="admin-search-panel" style="margin-top:14px"><div class="admin-section-heading"><div><div class="dim" style="margin:0;text-transform:uppercase;letter-spacing:.1em">${esc(type.replace('_',' '))}</div><h2>${title}</h2></div><span class="contest-status active">Active v${Number(active?.version)||'—'}</span></div><details><summary style="cursor:pointer;font-weight:700">Read active complete agreement</summary><div style="max-height:55vh;overflow:auto;white-space:pre-wrap;line-height:1.6;padding:12px;border:1px solid var(--border);border-radius:10px;margin-top:8px">${esc(active?.template_text||'No active template')}</div></details><label class="fl">Save a new inactive version</label><textarea id="templateText_${type}" class="edtx" style="min-height:240px" placeholder="Paste the complete revised agreement text"></textarea><button class="mbtn2" onclick="saveContractTemplateVersion('${type}')">Save new version</button><div style="margin-top:12px">${versions.map(item=>`<details style="padding:8px 0;border-top:1px solid var(--border)"><summary style="cursor:pointer">Version ${Number(item.version)} · ${item.is_active?'Active':'Inactive'} · ${item.created_at?new Date(item.created_at).toLocaleString():''}</summary><div style="max-height:45vh;overflow:auto;white-space:pre-wrap;line-height:1.6;padding:10px">${esc(item.template_text||'')}</div>${!item.is_active?`<button class="mbtn2" onclick="activateContractTemplate('${type}',${Number(item.version)})">Activate for future offers</button>`:''}</details>`).join('')}</div></section>`}).join('')}`;
 if(admTab==='b')body=adminBooksError?`<div class="admin-error">${esc(adminBooksError)}</div>`:adminBooks.length?`<div class="admin-section-heading"><div><div class="dim" style="margin:0;text-transform:uppercase;letter-spacing:.1em">Platform catalog</div><h2>Book moderation</h2></div><span class="contest-status active">${adminBooks.length} books</span></div><div class="admin-book-list">${adminBooks.map(book=>`<article class="admin-book-card"><div class="admin-book-heading">${book.cover_url?`<img src="${esc(backendAssetUrl(book.cover_url))}" alt="" class="admin-book-cover">`:''}<div style="flex:1;min-width:0"><b>${esc(book.title||'Untitled book')}</b><div class="dim">${esc(book.author_name||'Author')} · ${esc(book.author_email||'')} · ${Number(book.chapter_count)||0} chapters</div><div class="admin-status-row"><span class="contest-status ${book.is_hidden?'ended':'active'}">${book.is_hidden?'Hidden':esc(book.status||'draft')}</span>${book.featured?'<span class="contest-status upcoming">Featured</span>':''}</div></div><button class="mbtn2" onclick="adminUserQuery='${escAttr(book.author_user_id)}';setAdminTab('us');lookupUserById()">View member</button></div><div class="admin-action-row"><button class="mbtn2" onclick="adminUpdateCatalogBook('${book.id}',{featured:${!book.featured}})">${book.featured?'Remove feature':'Add to home banner'}</button><button class="mbtn2" onclick="adminUpdateCatalogBook('${book.id}',{hidden:${!book.is_hidden}})">${book.is_hidden?'Restore':'Hide book'}</button><button class="mbtn2 admin-danger" onclick="confirmCatalogBookDelete('${book.id}','${escAttr(book.title||'Untitled book')}')">Delete book</button></div></article>`).join('')}</div>`:adminBooksError?'':'<div class="admin-empty">No books have been submitted yet.</div>';
 if(admTab==='chat'){
  const messages=adminChatMessages.map(message=>{const mine=String(message.sender_id)===String(U.id),deleted=message.is_deleted,audio=message.has_audio&&!deleted;return `<article class="admin-chat-message ${mine?'mine':''}"><div class="admin-chat-meta"><b>${esc(message.sender_name||'Admin')}</b><span class="contest-status ${message.sender_role==='superadmin'?'upcoming':'active'}">${esc(message.sender_role||'admin')}</span><time>${message.created_at?new Date(message.created_at).toLocaleString():''}</time></div>${message.reply_to?`<div class="admin-chat-reply">Reply to message #${esc(String(message.reply_to))}</div>`:''}${deleted?'<div class="dim">This message was deleted.</div>':message.text?`<div class="admin-chat-text">${adminChatText(message.text)}</div>`:''}${audio?(adminAudioUrls[message.id]?`<audio controls preload="none" src="${adminAudioUrls[message.id]}"></audio>`:`<button class="mbtn2" style="margin-top:8px" onclick="loadAdminChatAudio('${message.id}')">Play audio · ${esc(message.audio_name||'Audio message')}</button>`):''}<div class="admin-chat-actions"><button onclick="adminChatReplyTo('${message.id}')">Reply</button>${!deleted&&(mine||superOnly)?`<button onclick="deleteAdminChatMessage('${message.id}')">Delete</button>`:''}</div></article>`}).join('');
  body=`<section class="admin-chat-shell"><div class="admin-chat-header"><div><div class="dim" style="margin:0">PRIVATE WORKSPACE</div><h2>Staff chat</h2></div><span class="contest-status active">${adminChatContacts.length} admins</span></div><div id="adminChatList" class="admin-chat-list">${adminChatError?`<div class="admin-error">${esc(adminChatError)}</div>`:messages||'<div class="admin-empty">Start the team conversation. Messages refresh automatically.</div>'}</div>${adminChatReply?`<div class="admin-chat-replying">Replying to ${esc(adminChatReply.senderPen)}<span>${esc(adminChatReply.text)}</span><button onclick="adminChatReply=null;renderAdmin()">Cancel</button></div>`:''}<div class="admin-chat-composer"><textarea id="adminChatInput" maxlength="5000" placeholder="Message the admin team…" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();sendAdminChatText()}"></textarea><div class="admin-chat-compose-actions"><button class="mbtn2" title="Mention an admin" onclick="adminMentionPicker()">@ Mention</button><label class="mbtn2" title="Attach an audio message">♪ Audio<input type="file" accept="audio/*" hidden onchange="sendAdminChatAttachment('audio',this)"></label><span>Enter to send · Shift+Enter for a new line</span><button class="cbtn" onclick="sendAdminChatText()">Send</button></div></div></section>`;
 }
 if(admTab==='ap'){
  const categoryMatches=a=>adminApplicationCategory==='all'||a.application_type===adminApplicationCategory;
  const statusMatches=a=>adminApplicationStatus==='all'||(adminApplicationStatus==='pending'?['pending','submitted','under_review','in_review','information_requested'].includes(a.status):(adminApplicationStatus==='completed'?['signed','fully_executed','active','completed'].includes(a.status):a.status===adminApplicationStatus));
  const searchMatches=a=>!adminApplicationSearch||(`${a.book_title||''} ${a.author_name||''} ${a.contest_title||''} ${a.contract_type||''}`).toLowerCase().includes(adminApplicationSearch.toLowerCase());
  const filtered=adminContractApplications.filter(a=>categoryMatches(a)&&statusMatches(a)&&searchMatches(a));
  body=adminContractApplicationsError?`<div class="admin-error">${esc(adminContractApplicationsError)}</div>`:`<section class="admin-search-panel"><div class="admin-search-row"><select id="applicationCategory" class="tin" onchange="adminApplicationCategory=this.value;renderAdmin()">${[['all','All applications'],['contract','Contract applications'],['contest','Contest applications']].map(x=>`<option value="${x[0]}" ${adminApplicationCategory===x[0]?'selected':''}>${x[1]}</option>`).join('')}</select><select id="applicationStatus" class="tin" onchange="adminApplicationStatus=this.value;renderAdmin()">${[['all','All statuses'],['pending','Pending review'],['approved','Approved'],['rejected','Rejected'],['sent_to_author','Awaiting author action'],['fully_executed','Completed']].map(x=>`<option value="${x[0]}" ${adminApplicationStatus===x[0]?'selected':''}>${x[1]}</option>`).join('')}</select><input class="tin" placeholder="Search author, book or contest" value="${esc(adminApplicationSearch)}" oninput="adminApplicationSearch=this.value;renderAdmin()"></div></section>${filtered.length?filtered.map(application=>{
   const isContest=application.application_type==='contest';
   const details=application.details||{},documents=Array.isArray(application.documents)?application.documents:[];
   const reviewable=isContest?['pending','in_review'].includes(application.status):['pending','submitted','under_review','in_review','information_requested'].includes(application.status);
   const signable=application.contract_status==='awaiting_admin_signature'||application.contract_status==='offered'||application.contract_status==='contract_generated';
   if(isContest)return `<article class="admin-book-card" style="margin-top:12px"><div class="admin-section-heading"><div><h2>${esc(application.contest_title||'Contest')}</h2><div class="dim">${esc(application.author_name||'Author')} · ${esc(application.author_email||'')} · ${esc(application.book_title||'Untitled book')}</div></div><span class="contest-status ${application.status==='rejected'?'ended':'active'}">Contest · ${esc(application.status)}</span></div><div class="admin-profile-grid"><div><small>Contest</small><b>${esc(application.contest_title||'—')}</b></div><div><small>Book</small><b>${esc(application.book_title||'—')}</b></div><div><small>Submitted</small><b>${application.submitted_at?new Date(application.submitted_at).toLocaleString():'—'}</b></div></div>${reviewable?`<label class="admin-edit-wide">Rejection reason<textarea id="contestReason_${escAttr(String(application.id))}" class="edtx" maxlength="2000">${esc(application.rejection_reason||'')}</textarea></label><div class="admin-action-row"><button class="mbtn2" onclick="reviewContestApplication('${escAttr(String(application.id))}','in_review')">Mark in review</button><button class="mbtn2 admin-danger" onclick="reviewContestApplication('${escAttr(String(application.id))}','rejected')">Reject</button><button class="cbtn" onclick="reviewContestApplication('${escAttr(String(application.id))}','approved')">Approve entry</button></div>`:''}${application.rejection_reason?`<div class="dim" style="margin-top:10px">Rejection reason: ${esc(application.rejection_reason)}</div>`:''}</article>`;
   return `<article class="admin-book-card" style="margin-top:12px"><div class="admin-section-heading"><div><h2>${esc(application.book_title||'Untitled book')}</h2><div class="dim">${esc(application.author_name||'Archived author')} · ${esc(application.author_email||'')} · Applied for ${esc(application.contract_type)}</div></div><span class="contest-status ${application.status==='rejected'?'ended':'active'}">Contract · ${esc(application.contract_status||application.status)}</span></div><div class="admin-profile-grid"><div><small>Applicant</small><button class="mbtn2" onclick="openApplicantAuthorCenter('${escAttr(String(application.id))}')">${esc(details.fullName||application.author_name||'Unavailable')} · Open Author Center</button></div><div><small>Email</small><b>${esc(details.email||application.author_email||'Unavailable')}</b></div><div><small>Country</small><b>${esc(details.country||'—')}</b></div><div><small>Phone</small><b>${esc((details.phoneCountryCode||'')+' '+(details.phoneNumber||''))}</b></div><div><small>Document</small><b>${esc(details.documentType||'—')} · ${esc(details.documentNumber||'—')}</b></div><div><small>Submitted</small><b>${application.submitted_at?new Date(application.submitted_at).toLocaleString():'—'}</b></div></div><div class="admin-action-row"><button class="mbtn2" onclick="openApplicantAuthorCenter('${escAttr(String(application.id))}')">Open applicant’s Author Center & review chapters</button>${documents.map(document=>`<button class="mbtn2" onclick="viewContractDocument('${escAttr(String(document.id))}')">View ${esc(document.side)} ID · ${esc(document.mimeType)}</button>`).join('')}</div>${reviewable?`<div class="admin-action-row"><button class="mbtn2" onclick="reviewContractApplication('${escAttr(String(application.id))}','in_review')">Mark in review</button><button class="mbtn2" onclick="requestContractInformation('${escAttr(String(application.id))}')">Request information</button><button class="mbtn2 admin-danger" onclick="rejectContractApplication('${escAttr(String(application.id))}')">Reject</button></div><div class="admin-edit-wide"><label>Contract type to offer<select id="offerType_${escAttr(String(application.id))}" class="tin"><option value="exclusive" ${application.contract_type==='exclusive'?'selected':''}>Exclusive</option><option value="non_exclusive" ${application.contract_type==='non_exclusive'?'selected':''}>Non-exclusive</option></select></label><div class="dim">The matching contract terms will be sent to the author for review and signature; an administrator countersigns afterward.</div><button class="cbtn" style="margin-top:10px" onclick="reviewContractApplication('${escAttr(String(application.id))}','approve')">Approve & prepare contract offer</button></div>`:application.agreement_text?`<div class="admin-bio"><b>Generated contract · ${esc(application.offer_contract_type||application.contract_type)}</b><div style="max-height:220px;overflow:auto;white-space:pre-wrap;margin-top:6px">${esc(application.agreement_text)}</div></div>`:''}${application.review_notes?`<div class="dim" style="margin-top:10px">Application ${application.status==='rejected'?'rejected: '+esc(application.review_notes):'status: '+esc(application.status)}</div>`:''}</article>`;
  }).join(''):'<div class="admin-empty">No applications match these filters.</div>'}`;
  body=awaitingPublicationApprovalHTML()+awaitingContractSignatureHTML()+body;
 }
 if(admTab==='cw'){
  body=contestWorkspaceHTML();
  setTimeout(()=>loadAdminContests().then(()=>renderAdmin()),0);
 }
 if(admTab==='cj'){
  body=contestJudiciaryHTML();
  setTimeout(()=>loadContestJudiciary().then(()=>renderAdmin()),0);
 }
 if(admTab==='rp')body='<div class="admin-empty">Reports created in this browser: '+openReports+'</div>';
 if(admTab==='a')body='<div class="admin-empty">Use Find account to view a member’s profile, books and chapter history.</div>';
 if(admTab==='sh')body='<div class="admin-empty">Short-form content moderation is not connected to the server yet.</div>';
 if(admTab==='notifs')body=adminNotifications.length?adminNotifications.map(notification=>`<div class="bcard"><b>${esc(notification.title||'Notification')}</b><p>${esc(notification.message||notification.body||'')}</p></div>`).join(''):'<div class="admin-empty">No admin notifications.</div>';
 const selectedLabel=tabs.find(([key])=>key===admTab);
 target.innerHTML=`<div class="admin-dashboard"><header class="admin-hero"><div><div class="dim" style="margin:0;text-transform:uppercase;letter-spacing:.15em">MAKNOVELS · CONTROL CENTER</div><h1>Admin workspace</h1><p>Review members, manage books and coordinate with the team.</p></div><span class="contest-status ${superOnly?'upcoming':'active'}">${superOnly?'SUPERADMIN':'ADMIN'}</span></header><div class="admin-stat-row"><div><small>Signed in as</small><b>${esc(U.pen||U.email||'Admin')}</b></div><div><small>Pending applications</small><b>${pending}</b></div><div><small>Open local reports</small><b>${openReports}</b></div></div><nav class="admin-tabs" aria-label="Admin tools">${tabs.map(([key,label])=>`<button class="${key===admTab?'active':''}" onclick="setAdminTab('${key}')">${label}</button>`).join('')}</nav><div class="admin-view-title">${esc(selectedLabel&&selectedLabel[1]||'Admin tools')}</div>${body}</div>`;
}
loadState();clearAccountsOnce();$('rdflow').addEventListener('scroll',scheduleReaderPositionSave,{passive:true});try{if(!localStorage.getItem(API_TOKEN_KEY))bind(null);else if(U){verifyAdminAccess(U).then(async()=>{await Promise.all([refreshReaderCatalog(),loadReaderData(),refreshAuthorBooks()])});loadWallet()}}catch(e){bind(null)}admTab='ap';runSched();setInterval(saveState,3000);setInterval(runSched,30000);window.addEventListener('pagehide',saveState);
if(location.pathname.replace(/\/+$/,'').toLowerCase()==='/admin'){setTimeout(()=>{if(isAuthorizedAdmin())openSub('adminSub');else{showToast('Admin access required');openMain('discoverView');history.replaceState({},'',location.pathname.replace(/admin\/?$/i,''))}},1200)}
let sAll=false;
const shorts=()=>books.filter(k=>k.short&&!k.hidden);
function shortRankHTML(){const t=topN(shorts(),3);return `<div class="sec" style="margin:14px 0"><div class="sh"><b>Short Ranking</b></div>${t.length?t.map(ITEM.rl).join(''):SK.list(3)}${t.length?'':'<div class="nbk">No Shorts yet</div>'}</div>`}
function admSel(id){const k=byId(id);k.selected=!k.selected;renderAdmin()}
function admHide(id){const k=byId(id);k.hidden=!k.hidden;renderAdmin()}
function shCount(){const w=wc($('shX').value);$('shW').textContent=w;$('shX').style.color='';$('shMsg').style.display='none'}
function openShort(){if(!U)return needAcct('Sign in to write a short');xs(`<div style="font-size:20px;font-weight:800;margin-bottom:14px">Choose a Short type</div><button class="mbtn" onclick="xc();openNovelShort()">Novel Short</button><button class="mbtn2" style="width:100%;margin-top:10px" onclick="xc();showToast('Video Shorts upload is coming soon')">Video Short</button>`)}
function openNovelShort(){let admin=$('shflow');$('shT').value='';$('shX').value='';const g=$('shG');g.innerHTML='<option value="">Select</option>'+GEN.map(x=>`<option>${x}</option>`).join('');shCount();admin.classList.add('show')}
function pubShort(){const t=$('shT').value.trim(),g=$('shG').value,x=$('shX').value,w=wc(x);
 if(t.length<2)return showToast('Add a title');if(!g)return showToast('Choose a genre');if(w<300)return showToast('A short needs at least 300 words');if(w>6000)return showToast('A short can have at most 6,000 words');
 const prev=ed;ed={id:''};const dup=dupOf({},x);ed=prev;const flag=dup?'dup':looksAI(x)?'ai':null;
 if(flag){const c=flag==='ai'?'#4ade80':'#60a5fa';$('shX').style.color=c;const m=$('shMsg');m.style.display='block';m.style.color=c;m.textContent=flag==='ai'?'No AI work':'Chapter already uploaded';return}
 const now=new Date();books.push({id:uid(),authorId:U.id,pen:U.pen,short:true,title:t,cover:LOGOURI(),syn:x.trim().split(/\s+/).slice(0,40).join(' ')+'...',genre:g,tags:{},signedAt:dkey(now),chapters:[{id:uid(),t:t,x:x,w:w,st:'p',upd:now.toISOString(),pub:now.toISOString()}]});
 notify(U.id,'Short published','Your short "'+t+'" is now live on Makshorts.');$('shflow').classList.remove('show');showToast('Short published');renderView('shortsView')}
function delShort(id){const k=byId(id);xs(`<div style="font-size:19px;font-weight:800;margin-bottom:8px">Delete this short?</div><div class="dim" style="margin:0 0 16px;font-size:14px">"${esc(k.title)}" will be removed for everyone.</div><button class="mbtn" style="background:#ff5a5a" onclick="doDelShort('${id}')">Delete</button><button class="mbtn2" style="width:100%;margin-top:10px;flex:none" onclick="xc()">Cancel</button>`)}
function doDelShort(id){const i=books.findIndex(k=>k.id===id);if(i>-1)books.splice(i,1);xc();renderView('shortsView')}
function shortBody(){const sh=shorts(),n=newest(sh),coll=['Collection','Top Trending','Hottest New'],genres=['All','Werewolf','Mafia','Romance','Fantasy','Urban'];sh.forEach(gid);
 if(sTab==='Selected')return `<div style="padding:0 0 10px">${sec('Handpicked by Maknovels','list',sh.filter(k=>k.selected),20,'','No Shorts yet')}</div>`;
 if(sTab==='New Arrivals')return `<div style="padding:0 0 10px">${sec('New Arrivals','list',n,20,'','No Shorts yet')}</div>`;
 const age=k=>(Date.now()-(Date.parse(k.signedAt)||0))/864e5,hot=n.filter(k=>age(k)<=7),cl=[sh.filter(k=>k.selected).length?sh.filter(k=>k.selected):topN(sh,10),topN(sh,10),hot.length?hot:n][sColl],cl2=sAll?cl:cl.slice(0,5),mine2=U?sh.filter(k=>k.authorId===U.id):[];
 const ns=[...new Set(sh.map(pen))].map(p=>({p,v:sh.filter(k=>pen(k)===p).reduce((a,k)=>a+vw(k),0)})).sort((a,b)=>b.v-a.v).slice(0,10),fl=sh.filter(k=>sChip==='All'||k.genre===sChip);
 return `<div style="padding:14px"><button class="mbtn" style="margin-bottom:14px" onclick="openShort()">Write a Short</button>
 <div class="sec" style="padding:0;overflow:hidden;margin:0"><div class="ctab2">${coll.map((c,i)=>`<span class="${sColl===i?'on':''}" onclick="sColl=${i};renderView('shortsView')">${c}</span>`).join('')}</div><div style="padding:12px;position:relative">${cl2.length?cl2.map(ITEM.rl).join(''):SK.list(3)+'<div class="nbk">No Shorts yet</div>'}<div style="text-align:center;margin-top:8px;cursor:pointer;color:var(--orange)" onclick="sAll=!sAll;renderView('shortsView')">${sAll?'Show less ‹':'All listing ›'}</div></div></div>
 <div class="hr" style="margin-top:14px">${sec('Handpicked Books','hrow',sh.filter(k=>k.selected),6,'','No Shorts yet').replace('class="sec"','class="sec" style="min-width:80%;margin:0"')}<div class="sec" style="min-width:80%;margin:0"><div class="sh"><b>Hot Authors</b></div><div class="hr">${ns.length?ns.map(x=>{const st=auStyle(x.p);return `<div class="gi" style="width:70px;text-align:center" onclick="openAuthor(${ai(x.p)})"><div class="av" style="width:54px;height:54px;margin:0 auto;font-size:22px;background:linear-gradient(135deg,hsl(${st.h},85%,60%),hsl(${st.h2},85%,50%))">${esc(x.p[0].toUpperCase())}</div><div class="gt">${esc(x.p)}</div></div>`}).join(''):Array(3).fill('<div class="gi" style="width:70px"><div class="av sk" style="width:54px;height:54px;margin:0 auto"></div><i class="skl sk w80" style="margin:8px auto"></i></div>').join('')}</div>${ns.length?'':'<div class="nbk">No Shorts yet</div>'}</div></div>
 <div class="hr" style="margin:16px 0 4px">${genres.map(c=>`<div class="fchip ${sChip===c?'on':''}" onclick="sChip='${c}';renderView('shortsView')">${c}</div>`).join('')}</div>${sec('All Shorts','list',fl,20,'','No Shorts yet').replace('class="sec"','class="sec" style="margin:14px 0 0"')}
 ${mine2.length?`<div class="rv">MY SHORTS</div>${mine2.map(k=>`<div class="bcard" style="display:flex;align-items:center;justify-content:space-between;gap:10px"><span style="min-width:0;word-break:break-word">${esc(k.title)} <span class="dim" style="font-size:12px;margin:0">· ${vw(k)} readers</span></span><span style="color:#ff8a8a;cursor:pointer;font-size:13px" onclick="delShort('${k.id}')">Delete</span></div>`).join('')}`:''}</div>`}
async function downloadFinalContract(n){
 const book=myBooks()[n];
 if(!book?.contractId)return showToast('The signed contract is not available yet.');
 let token='';try{token=localStorage.getItem(API_TOKEN_KEY)||''}catch(e){}
 try{
  const response=await fetch(API_URL+'/api/contracts/contracts/'+encodeURIComponent(book.contractId)+'/download',{headers:token?{Authorization:'Bearer '+token}:{}});
  if(!response.ok){let payload={};try{payload=await response.json()}catch(e){}const message=payload.message||payload.error;if(response.status===401)throw new Error('Your sign-in session expired. Sign out and back in, then download the contract again.');throw new Error(message||`PDF download failed (HTTP ${response.status}).`)}
  const blob=await response.blob();
  if(blob.type!=='application/pdf')throw new Error('The server did not return a PDF file.');
  const url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download='MakNovels-contract-'+book.contractId+'.pdf';link.style.display='none';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  book.contractDownloadedAt=new Date().toISOString();renderAuthor();await refreshAuthorBooks();showToast('Final signed contract downloaded. Complete Book is now available.');
 }catch(e){showToast(e.message||'The signed contract PDF could not be downloaded.')}
}
async function requestBookCompletion(n){
 const book=myBooks()[n];if(!book?.bookId)return showToast('This book is not connected to your author account.');
 try{await apiFetch('/api/contracts/books/'+encodeURIComponent(book.bookId)+'/complete-request',{method:'POST',body:JSON.stringify({})});await refreshAuthorBooks();showToast('Complete Book request sent for administrator review')}catch(e){showToast(e.message||'Book completion request could not be sent')}
}
function authorContractStatusHTML(k,n){
 const border='border-top:1px solid var(--border);margin-top:14px;padding-top:14px';
 if(k.contractStatus==='offered')return `<div style="${border}"><div style="font-weight:800;color:#35c46a">CONTRACT ACCEPTED</div><div style="margin-top:8px"><button class="cbtn" style="background:#269c4e" onclick="viewContractOffer(${n})">SIGN CONTRACT</button></div></div>`;
 if(k.contractStatus==='author_signed')return `<div style="${border};color:#ffad32;font-weight:800">WAITING FOR EDITOR SIGNATURE</div><button class="mbtn2" style="margin-top:8px" onclick="viewSavedContract(${n})">View agreement</button>`;
 if(k.contractStatus==='signed'&&!k.completedAt){
  if(k.authorCompletedAt)return `<div style="${border};color:#ffad32;font-weight:800">BOOK COMPLETION AWAITING EDITOR APPROVAL</div>${k.publicationBlockReason?`<div class="dim" style="white-space:pre-wrap;margin-top:7px">${esc(k.publicationBlockReason)}</div>`:''}`;
  if(k.contractDownloadedAt)return `<div style="${border}"><button class="cbtn" onclick="requestBookCompletion(${n})">Complete Book</button></div>`;
  return `<div style="${border}"><div style="font-weight:800;color:#ffad32">CONTRACT FULLY EXECUTED</div><button class="mbtn2" style="margin-top:8px" onclick="viewSavedContract(${n})">Read final signed agreement</button><button class="cbtn" style="margin-top:8px" onclick="downloadFinalContract(${n})">Download contract PDF</button></div>`;
 }
 if(k.contractStatus==='signed'&&k.completedAt)return `<div style="${border};color:#35c46a;font-weight:800">BOOK COMPLETED · LIVE ON MAKNOVELS</div>`;
 if(k.applicationStatus==='information_requested')return `<div style="${border}"><div style="font-weight:800;color:#b785ff">Additional information requested</div><div class="dim" style="margin-top:6px;white-space:pre-wrap">${esc(k.informationRequest||k.rejectionReason||'Please provide the requested information.')}</div><textarea id="applicationResubmission_${escAttr(k.applicationId)}" class="edtx" maxlength="120000" placeholder="Enter the requested information">${esc(k.informationResponse||'')}</textarea><button class="cbtn" style="margin-top:8px" onclick="resubmitContractApplication('${escAttr(k.applicationId)}')">Resubmit application</button></div>`;
 if(k.applicationStatus==='rejected'||k.contractStatus==='declined')return `<div style="${border}"><div style="font-weight:800;color:#ff5a5a">CONTRACT CLOSED</div><div style="color:#ff5a5a;margin-top:6px;white-space:pre-wrap">${esc(k.rejectionReason||'The contract application was declined.')}</div><button class="cbtn" style="margin-top:10px;background:transparent;border:1.5px solid #FF7A18;color:#FF7A18" onclick="applyContract(${n})">Apply again</button></div>`;
 if(k.applied)return `<div style="${border}"><div style="font-weight:800;font-size:16px">Contract is in review</div><div class="dim" style="font-size:13px;margin-top:6px;line-height:1.5">Thanks for applying! Our team is reviewing your book.</div></div>`;
 return `<div style="${border};display:flex;align-items:center;gap:12px"><div class="dim" style="margin:0;flex:1;font-size:13px">Apply for a contract to explore additional publishing opportunities.</div><button class="cbtn" style="background:transparent;border:1.5px solid #FF7A18;color:#FF7A18" onclick="applyContract(${n})">Apply for contract</button></div>`;
}
function awaitingContractSignatureHTML(){
 if(adminAwaitingSignaturesError)return `<section class="admin-error">Awaiting-signature contracts could not be loaded: ${esc(adminAwaitingSignaturesError)}</section>`;
 return `<section class="admin-search-panel" style="margin-bottom:16px"><div class="admin-section-heading"><div><div class="dim" style="margin:0;text-transform:uppercase;letter-spacing:.1em">Author-signed agreements</div><h2>Awaiting your signature</h2></div><span class="contest-status upcoming">${adminAwaitingSignatures.length} waiting</span></div>${adminAwaitingSignatures.length?adminAwaitingSignatures.map(contract=>`<article class="admin-book-card" style="margin-top:12px"><div class="admin-section-heading"><div><h2>${esc(contract.book_title||'Untitled book')}</h2><div class="dim">${esc(contract.author_signed_name||contract.author_name||'Author')} · ${esc(contract.author_email||'')} · ${esc(contract.contract_type||'')}</div></div><span class="contest-status upcoming">Awaiting Administrator signature</span></div><details style="margin:12px 0"><summary style="cursor:pointer;font-weight:700">Read complete agreement · version ${Number(contract.template_version)||1}</summary><div style="max-height:50vh;overflow:auto;white-space:pre-wrap;line-height:1.6;padding:12px;border:1px solid var(--border);border-radius:10px;margin-top:8px">${esc(contract.agreement_text||'Contract text unavailable')}</div></details><button class="cbtn" onclick="openSignaturePad('${escAttr(String(contract.id))}','editor')">Review and countersign as Administrator</button></article>`).join(''):'<div class="admin-empty">No author-signed contracts are waiting for your signature.</div>'}</section>`;
}
function awaitingPublicationApprovalHTML(){
 if(adminAwaitingPublicationError)return `<section class="admin-error">Publication reviews could not be loaded: ${esc(adminAwaitingPublicationError)}</section>`;
 return `<section class="admin-search-panel" style="margin-bottom:16px"><div class="admin-section-heading"><div><div class="dim" style="margin:0;text-transform:uppercase;letter-spacing:.1em">Fully executed agreements</div><h2>Awaiting publication approval</h2></div><span class="contest-status upcoming">${adminAwaitingPublication.length} waiting</span></div>${adminAwaitingPublication.length?adminAwaitingPublication.map(contract=>`<article class="admin-book-card" style="margin-top:12px"><div class="admin-section-heading"><div><h2>${esc(contract.book_title||'Untitled book')}</h2><div class="dim">${esc(contract.author_name||'Author')} · ${esc(contract.author_email||'')} · ${esc(contract.contract_type||'')}</div></div><span class="contest-status upcoming">Completion requested</span></div><div class="admin-profile-grid"><div><small>Published words</small><b>${Number(contract.published_words)||0}</b></div><div><small>Valid cover</small><b>${contract.valid_cover?'Yes':'No'}</b></div><div><small>Required details</small><b>${contract.synopsis&&contract.genre?'Complete':'Incomplete'}</b></div></div>${contract.publication_block_reason?`<div class="admin-error" style="margin-top:10px">${esc(contract.publication_block_reason)}</div>`:''}<label class="fl" for="publicationSection_${escAttr(String(contract.contract_id))}">Discover section</label><select class="tin" id="publicationSection_${escAttr(String(contract.contract_id))}"><option value="">Choose section</option>${['Discover','New','Romance','Werewolves','Fantasy','MM','Urban'].map(section=>`<option value="${section}" ${contract.discovery_section===section?'selected':''}>${section}</option>`).join('')}</select><button class="cbtn" style="margin-top:12px" onclick="approveBookPublication('${escAttr(String(contract.contract_id))}')">Approve completion & publish</button></article>`).join(''):'<div class="admin-empty">No fully executed books are awaiting publication approval.</div>'}</section>`;
}
function renderAuthorTabs(){
 const tabs=[
  ['stories','Stories','<svg viewBox="0 0 24 24"><rect x="4" y="4" width="4" height="16" rx="1"/><rect x="10" y="8" width="4" height="12" rx="1"/><path d="M17 20L20.5 6"/></svg>'],
  ['calendar','Calendar','<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>'],
  ['comments','Comments','<svg viewBox="0 0 24 24"><path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.5 8.5 0 0 1-4-.9L4 20l1-3.5a7 7 0 0 1-1-4.5A7.5 7.5 0 0 1 12 4a7.5 7.5 0 0 1 8 7.5Z"/></svg>'],
  ['income','Income','<svg viewBox="0 0 24 24"><path d="M3 8V6a2 2 0 0 1 2-2h12v4"/><rect x="3" y="8" width="18" height="12" rx="3"/><circle cx="16.5" cy="14" r="1.2"/></svg>']
 ];
 $('authorNav').innerHTML=tabs.map(([key,label,icon])=>`<div role="tab" aria-selected="${aT===key}" tabindex="0" data-t="${key}" class="${aT===key?'active':''}" onclick="aTab('${key}')">${icon}<span>${label}</span></div>`).join('');
}
function renderAuthor(){
 const b=$('authorBody');if(isPhaseFAdmin()){b.innerHTML='<div class="ae"><div class="dim" style="text-align:center;max-width:300px;line-height:1.6">Author Centre is disabled for Admin accounts. Admins cannot publish as authors to avoid conflict of interest.</div></div>';$('addBook').style.display='none';$('authorNav').style.display='none';return}
 $('addBook').style.display=myBooks().length&&aT==='stories'?'flex':'none';$('authorNav').style.display='grid';renderAuthorTabs();$('commentsRow').style.display=myBooks().length?'flex':'none';$('authorTitle').textContent=TITLES[aT]||'Author Center';if(aT!=='stories'){renderOther(b);return}
 if(!myBooks().length){b.innerHTML='<div class="ae"><div class="stage"><svg class="book" viewBox="0 0 24 24"><path d="M12 6c-1.5-1.5-4-2-8-2v14c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2V4c-4 0-6.5.5-8 2z"/><path d="M12 6v14"/></svg><svg class="pen" viewBox="0 0 24 24"><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></div><button class="create-txt" onclick="startCreate()">Create Your First Story</button></div>';return}
 b.innerHTML=myBooks().map((k,_i,_a,n=books.indexOf(k))=>`<div class="bcard" style="position:relative"><div class="burger" onclick="bookMenu(${n})"><i></i><i></i><i></i></div><div style="display:flex;gap:14px"><div class="author-cover-wrap"><img src="${k.cover}" alt="${escAttr(k.title)} cover" style="width:86px;height:115px;border-radius:8px;object-fit:cover;border:1px solid var(--border)">${k.signed?`<span class="signed-ag-badge" style="background:${k.completedAt?'#269c4e':'#ff8a24'}">${k.completedAt?'COMPLETED':'SIGNED'}</span>`:''}</div><div style="flex:1;min-width:0"><div style="font-weight:800;font-size:18px;word-break:break-word;padding-right:30px">${esc(k.title)}</div><div style="margin-top:8px"><span class="pill" style="background:rgba(255,122,24,.15);color:#FF7A18">Ongoing</span>${k.signed?'<span class="pill" style="border:1px solid #FF7A18;color:#FF7A18">Signed</span>':'<span class="pill" style="border:1px solid var(--gray);color:var(--gray)">Unsigned</span>'}</div><div class="stats">${['h','e','t','b'].map(i=>`<div onclick="tip(this,TIPS.${i})"${i==='e'||i==='b'?' data-r="1"':''}><svg viewBox="0 0 24 24">${IC[i]}</svg>${i==='b'?pubs(k).length:i==='t'?fmt(wordsOf(k)):i==='e'?fmt(k.views||0):fmt(k.hearts||0)}</div>`).join('')}</div></div></div><div style="border-top:1px solid var(--border);margin-top:16px;padding-top:14px;text-align:right"><button class="cbtn" onclick="addChapter(${n})">Add new chapter</button></div>${authorContractStatusHTML(k,n)}</div>`).join('');
}
function show(n){['s1','s2','s3'].forEach((s,i)=>$(s).style.display=i==n?'block':'none');$('mTitle').textContent=n==2?'Review':'Novel Information';$('mflow').scrollTop=0;window._st=n}
function flowBack(){window._st>0?show(window._st-1):$('mflow').classList.remove('show')}
let editIdx=-1,menuIdx=-1;
function renderCoverPlaceholder(){
 return '<span class="cover-placeholder-m" aria-label="Book cover placeholder">M</span>';
}
function renderCoverBox(){
 if(S&&S.cover)$('cbox').innerHTML='<img src="'+esc(S.cover)+'" alt="Selected book cover">';
 else $('cbox').innerHTML=renderCoverPlaceholder();
}
function startCreate(i){editIdx=typeof i==='number'?i:-1;S=editIdx>-1?JSON.parse(JSON.stringify(books[editIdx])):{cover:'',coverAssetId:null,title:'',aud:'',rating:'',genre:'',syn:'',tags:{Style:[],Character:[],Setting:[]}};$('ttl').value=S.title;$('syn').value=S.syn;$('tc').textContent=S.title.length+'/60';$('gv').textContent=S.genre?S.genre+' ›':'›';renderCoverBox();document.querySelectorAll('.mchip').forEach(c=>c.classList.toggle('on',c.textContent===S.aud||c.textContent===S.rating));renderSel();chk1();chk2();show(0);$('mflow').classList.add('show')}
function bookMenu(n){menuIdx=n;$('asheet').classList.add('show')}
function doEdit(){$('asheet').classList.remove('show');startCreate(menuIdx)}
async function doDelete(){const book=books[menuIdx];if(book&&book.bookId)try{await apiFetch('/api/books/'+encodeURIComponent(book.bookId),{method:'DELETE'})}catch(e){return showToast(e&&e.message||'Book could not be deleted')}$('asheet').classList.remove('show');books.splice(menuIdx,1);saveState();renderAuthor()}
function pick(el,k,v){S[k]=v;el.parentElement.querySelectorAll('.mchip').forEach(c=>c.classList.remove('on'));el.classList.add('on');chk1()}
function chk1(){$('n1').disabled=!((S.cover&&(editIdx>-1||S.coverAssetId))&&S.title.trim()&&S.aud&&S.rating)}
async function pickFile(inp){
 const f=inp.files&&inp.files[0];if(!f)return;
 if(!['image/jpeg','image/png','image/webp'].includes(f.type))return showToast('Book covers must be JPG, PNG or WEBP');
 if(f.size>5*1024*1024)return showToast('Book cover must be 5 MB or smaller');
 try{
  const form=new FormData();form.append('cover',f);
  const result=await apiFetch('/api/books/covers',{method:'POST',body:form});
  const asset=result.asset||result;
  if(!asset.id||!asset.url)throw new Error('The server did not validate the cover upload.');
  S.cover=API_URL+asset.url;S.coverAssetId=asset.id;S.coverImage=asset.url;
  renderCoverBox();$('csheet').classList.remove('show');chk1();showToast('Book cover uploaded');
 }catch(e){showToast(e&&e.message||'Could not upload the book cover')}
 finally{$('fileIn').value=''}
}
function removeSelectedCover(){
 if(editIdx>-1){
  const original=books[editIdx]||{};
  S.cover=original.cover||S.cover;
  S.coverAssetId=original.coverAssetId||null;
 }else{
  S.cover='';S.coverAssetId=null;
 }
 renderCoverBox();$('csheet').classList.remove('show');chk1();
 showToast(editIdx>-1?'Existing cover restored':'Cover removed');
}
function openGenre(){$('gl').innerHTML=GEN.map(g=>`<div class="mitem" onclick="S.genre='${g}';$('gv').textContent='${g} ›';$('gsheet').classList.remove('show');chk2()">${g}<span class="radio ${S.genre===g?'on':''}"></span></div>`).join('');$('gsheet').classList.add('show')}
function openTags(){tmp=JSON.parse(JSON.stringify(S.tags));$('tsheet').classList.add('show');tab(curTab)}
function tab(t){curTab=t;$('mtabs').innerHTML=Object.keys(T).map(k=>`<div class="mtab ${k===t?'on':''}" onclick="tab('${k}')">${k}${tmp[k].length?' ('+tmp[k].length+')':''}</div>`).join('');$('thint').textContent=HINT[t];$('tl').innerHTML=T[t].map(x=>`<div class="mtag ${tmp[t].includes(x)?'on':''}" onclick="tg('${x.replace(/'/g,"\\'")}')">${x}</div>`).join('')}
function tg(x){const a=tmp[curTab],i=a.indexOf(x);i>-1?a.splice(i,1):a.push(x);tab(curTab)}
function saveTags(){S.tags=tmp;renderSel();$('tsheet').classList.remove('show');chk2()}
function renderSel(){$('selT').innerHTML=Object.values(S.tags).flat().map(t=>`<div class="mtag on">${t}</div>`).join('')}
function chk2(){const w=S.syn?S.syn.trim().split(/\s+/).filter(Boolean).length:0;$('wc').textContent=w;$('n2').disabled=!(S.genre&&Object.values(S.tags).every(a=>a.length)&&w>=20&&w<=300)}
function review(){$('rCover').src=S.cover;$('rT').textContent=S.title;$('rG').textContent=S.genre;$('rS').textContent=S.syn;$('rTags').innerHTML=Object.entries(S.tags).map(([k,a])=>`<div class="dim" style="margin:10px 0 6px">${k}</div><div class="mchips">${a.map(t=>`<div class="mtag on">${t}</div>`).join('')}</div>`).join('');show(2)}
async function finish(){
 const bk=JSON.parse(JSON.stringify(S));
 if(!U)return needAcct('Sign in before saving a book');
 if(editIdx<0&&!bk.coverAssetId) return showToast('A valid book cover is required');
 if(editIdx<0){bk.authorId=U.id;bk.pen=U.pen;bk.id=uid()}
 try{
  if(editIdx<0){
   const result=await apiFetch('/api/books',{method:'POST',body:JSON.stringify(bookApiPayload(bk))});
   const created=result.book||result;
   bk.bookId=created.bookId||created.id||created._id;bk.id=bk.bookId||bk.id;
   if(!bk.bookId)throw new Error('The server response did not include a book ID.');
  }else if(bk.bookId){
   await apiFetch('/api/books/'+encodeURIComponent(bk.bookId),{method:'PUT',body:JSON.stringify(bookApiPayload(bk))});
  }else throw new Error('This book is not connected to the MakNovels server and cannot be saved.');
 }catch(e){showToast(e&&e.message||'Book could not sync to the server');return}
 editIdx>-1?books[editIdx]=bk:books.push(bk);
 saveState();$('mflow').classList.remove('show');renderAuthor();
}
document.getElementById('bottomNav').style.display='none';
