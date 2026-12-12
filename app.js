// IndiNext Orbit — Sales Workspace
const SUPABASE_URL="https://icootmtssyergamuxlxb.supabase.co";
const SUPABASE_ANON_KEY="sb_publishable_qgEIXxXXBq2TaNxLMZPkwg_fcwKcdGW";
const $=id=>document.getElementById(id);
async function fetchAllRows(queryFactory,pageSize=500){const rows=[];for(let from=0;;from+=pageSize){const {data,error}=await queryFactory().range(from,from+pageSize-1);if(error)throw error;const page=data||[];rows.push(...page);if(page.length<pageSize)break;}return rows;}
const PAGE_SIZE=50;let groupOffset=0,groupHasMore=false,personalOffset=0,personalHasMore=false,directOffset=0,directHasMore=false;let notifications=[],notificationUnread=0,notificationLoading=false,notificationRefreshPending=false;
function csvCell(v){const value=v&&typeof v==="object"?JSON.stringify(v):String(v??"");return '"'+value.replace(/"/g,'""')+'"'}
function downloadCsv(name,rows){if(!rows.length){status("No records available to export.");return}const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))],csv=[keys.map(csvCell).join(","),...rows.map(r=>keys.map(k=>csvCell(r[k])).join(","))].join("\r\n"),blob=new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function setTheme(theme){
 const light=theme==="light";
 document.body.classList.toggle("theme-light",light);
 document.body.classList.remove("theme-dark-mid","theme-light-mid");
 document.body.dataset.themeStage=light?"light":"dark";
 document.documentElement.style.colorScheme=light?"light":"dark";
 document.body.style.removeProperty("background-image");
 document.body.style.removeProperty("background-position");
 document.body.style.removeProperty("background-size");
 document.body.style.removeProperty("background-repeat");
 document.body.style.removeProperty("background-attachment");
 const meta=document.querySelector('meta[name="theme-color"]');
 if(meta)meta.content=light?"#F7F6F2":"#100F19";
 const b=$("themePull");
 if(b){b.setAttribute("aria-pressed",String(light));b.classList.toggle("is-light",light);b.title=light?"Switch to Dark Theme":"Switch to Light Theme";b.setAttribute("aria-label",b.title)}
 try{if(user)localStorage.setItem("ctr_theme_"+user.id,light?"light":"dark");localStorage.setItem("ctr_theme_preference",light?"light":"dark");localStorage.removeItem("orbit_lamp_stage")}catch{}
}
async function loadGroupPage(reset=false){if(reset){groupOffset=0;group=[]}const {data,error}=await db.from("ctr_group_notes").select("*").order("created_at",{ascending:false}).order("id",{ascending:false}).range(groupOffset,groupOffset+PAGE_SIZE-1);if(error)throw error;const page=data||[];groupOffset+=page.length;groupHasMore=page.length===PAGE_SIZE;const mapped=page.map(n=>({...n,chat_color:n.chat_color||"#8E7CFF"})).reverse();group=reset?mapped:[...mapped,...group];return page.length}
async function loadPersonalPage(reset=false){if(reset){personalOffset=0;personal=[]}const {data,error}=await db.from("ctr_personal_notes").select("*").order("created_at",{ascending:false}).order("id",{ascending:false}).range(personalOffset,personalOffset+PAGE_SIZE-1);if(error)throw error;const page=data||[];personalOffset+=page.length;personalHasMore=page.length===PAGE_SIZE;personal=reset?page:[...personal,...page];return page.length}

let db,user,group=[],personal=[],direct=[],team=[],channel,presenceChannel,onlineUserIds=new Set(),typingUserIds=new Set(),dmTypingTimeout=null,avatarProfiles=[],avatarGateActive=false,avatarDailyRuleReady=false,avatarLoadError="";
let groupFilter="",dateFilter="",personalFilter="",directFilter="",dmMessageSearch="",followupSearchFilter="",followupStatusFilter="all",followupDatePreset="all",followupSortOrder="oldest";
let selectedDirectKey="",selectedDirectRecipient="",directInboxFilter="all",mobileThreadOpen=false;let dmStars=new Set(),dmReactions=[],dmPinnedPeers=new Set(),dmReplyTargetId=null,dmReceiptSchemaReady=false,dmUnreadDividerId=null;
let adminAuditAgentId="",adminAuditPairKey="",adminAuditSearch="",adminAuditDate="",adminAuditCategory="";
let adminAuditData=null,adminAuditRequest=0,adminAuditLoadingAgentId="",adminAuditSort="newest",adminAuditDatePreset="all",adminAuditFrom="",adminAuditTo="";
let dashboardFrom="",dashboardTo="";
const seenKey=k=>"ctr_seen_"+k+"_"+(user?.id||"");const markSeen=k=>{if(user)localStorage.setItem(seenKey(k),new Date().toISOString());updateUnread()};let unreadSeq=0;function updateUnread(){if(!user||!db)return;const seq=++unreadSeq,gSeen=localStorage.getItem(seenKey("group"))||"1970-01-01T00:00:00.000Z",dSeen=localStorage.getItem(seenKey("direct"))||"1970-01-01T00:00:00.000Z";Promise.all([db.from("ctr_group_notes").select("id",{count:"exact",head:true}).neq("user_id",user.id).gt("created_at",gSeen),db.from("ctr_direct_messages").select("id",{count:"exact",head:true}).eq("recipient_id",user.id).gt("created_at",dSeen)]).then(([g,d])=>{if(seq!==unreadSeq)return;for(const [id,n] of [["groupUnread",g.count||0],["directUnread",d.count||0]]){const e=$(id);if(e){e.textContent=n;e.classList.toggle("hidden",!n)}}}).catch(()=>{})}
const ADMIN_EMAIL="mahesh.s@hrhnext.com";
let currentRole="agent";
const isSuperAdmin=()=>currentRole==="super_admin";
const isAdmin=()=>currentRole==="super_admin"||currentRole==="admin";
async function loadMyRole(){
 const {data,error}=await db.rpc("ctr_get_my_role");
 if(error){console.error("Role lookup failed",error);return null}
 const role=String(data||"agent");
 return ["agent","admin","super_admin"].includes(role)?role:"agent";
}
async function loadRoleManagement(){
 if(!isSuperAdmin())return;
 const host=$("roleManagementList");if(!host)return;
 host.innerHTML='<div class="empty-state">Loading workspace roles…</div>';
 const {data,error}=await db.rpc("ctr_list_member_roles");
 if(error){host.innerHTML='<div class="empty-state">Could not load roles: '+esc(error.message)+'</div>';return}
 host.innerHTML=(data||[]).map(p=>'<div class="role-management-row"><div><strong>'+esc(p.display_name||p.email||"Workspace member")+'</strong><small>'+esc(p.email||"")+'</small></div><span class="role-pill">'+esc(p.role==="super_admin"?"Super Admin":p.role==="admin"?"Admin":"Agent")+'</span>'+(p.role==="super_admin"?'':'<button type="button" class="message-action" data-role-toggle="'+esc(p.user_id)+'" data-current-role="'+esc(p.role)+'">'+(p.role==="admin"?"Make Agent":"Make Admin")+'</button><button type="button" class="message-action role-remove-btn" data-member-remove="'+esc(p.user_id)+'" data-member-email="'+esc(p.email||"")+'">Remove</button>')+'</div>').join("")||'<div class="empty-state">No workspace members found.</div>';
}
const teamNames={
 "hrhca39899_indiframe@hrhnow.in":"Amrutha Shiva Kumar",
 "hrhca39898_indiframe@hrhnow.in":"Nandkishor Kasoju",
 "hrhca39264_indiframe@hrhnow.in":"Mohd Javeed Ali",
 "mahesh.s@hrhnext.com":"Mahesh Sharma"
};
const displayName=email=>teamNames[String(email||"").toLowerCase()]||"CTR Member";
const palette=["#8E7CFF","#36A6D9","#20B58A","#E59A3B","#E16C91","#A1A94B","#D477D1","#6E91C9"];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const initials=s=>(s||"U").trim()[0].toUpperCase();
const time=s=>new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"}).format(new Date(s));
function status(t,auth=false){$(auth?"authStatus":"connectionBanner").textContent=t}
function formatNoteHtml(body){
 const lines=String(body||"").split(/\r?\n/);
 return lines.map((line,i)=>{
  const safe=esc(line);
  if(i===0&&line.includes("|"))return "<strong>"+safe+"</strong>";
  if(/^Assigned to\s*:/i.test(line))return "<strong>Assigned to</strong>"+safe.replace(/^Assigned to\s*:/i,":");
  return safe||"&nbsp;";
 }).join("<br>");
}
function dayLabel(v){const d=new Date(v),t=new Date(),y=new Date();y.setDate(t.getDate()-1);return d.toDateString()===t.toDateString()?"Today":d.toDateString()===y.toDateString()?"Yesterday":new Intl.DateTimeFormat(undefined,{dateStyle:"full"}).format(d)}
function renderGroup(forceBottom=false){
 const box=$("notes"),near=box.scrollHeight-box.scrollTop-box.clientHeight<110;
 let rows=group.filter(n=>(!groupFilter||[n.body,displayName(n.author_email),n.author_email].join(" ").toLowerCase().includes(groupFilter))&&(!dateFilter||new Date(n.created_at).toISOString().slice(0,10)===dateFilter));
 rows.sort((x,y)=>Number(!!y.is_pinned)-Number(!!x.is_pinned)||new Date(x.created_at)-new Date(y.created_at));const noteCount=$("noteCount");if(noteCount)noteCount.textContent=rows.length;let last="";
 $("notes").innerHTML=rows.length?rows.map(n=>{const day=new Date(n.created_at).toDateString(),sep=day!==last?(last=day,`<div class="date-separator">${esc(dayLabel(n.created_at))}</div>`):"";return sep+`<article class="note ${n.user_id===user.id?"mine":""}" data-note-id="${n.id}"><div class="note-top"><div class="note-avatar" style="background:${esc(n.chat_color)}">${directAvatar(displayName(n.author_email),n.user_id)}</div><span class="note-author">${esc(displayName(n.author_email))}${n.user_id===user.id?" · You":""}</span><span class="note-time">${esc(time(n.created_at))}${n.edited_at?" · edited":""}</span>${n.is_pinned?'<span class="pin-label">Pinned</span>':""}${n.user_id===user.id||isSuperAdmin()?`<button class="message-action" data-edit="${n.id}">Edit</button>`:""}${n.user_id===user.id||isSuperAdmin()?`<button class="delete-note" data-gdelete="${n.id}">${isSuperAdmin()&&n.user_id!==user.id?"Super Admin · Delete":"Delete"}</button>`:""}${isSuperAdmin()?`<button class="message-action" data-pin="${n.id}">${n.is_pinned?"Unpin":"Pin"}</button>`:""}</div><div class="note-body">${formatNoteHtml(n.body)}</div><div class="reaction-row">${["👍","✅","👀"].map(e=>{const users=(n.reactions||{})[e]||[];return `<button class="reaction-btn ${users.includes(user.id)?"reacted":""}" data-react="${n.id}" data-emoji="${e}" type="button" aria-pressed="${users.includes(user.id)}">${e} ${users.length}</button>`}).join("")}</div></article>`}).join(""):'<div class="empty-state"><h3>No matching updates</h3><p>Try clearing the filters.</p></div>';
 enhanceGroupMessages(rows);if(groupHasMore)box.insertAdjacentHTML("afterbegin",'<button type="button" class="older-page-btn" data-load-older-group>Load older group notes</button>');if(forceBottom||near)requestAnimationFrame(()=>box.scrollTop=box.scrollHeight);updateUnread();
}

function enhanceGroupMessages(rows){
 const seen=new Date(localStorage.getItem(seenKey("group"))||0).getTime();let prior="",unreadDone=false;
 document.querySelectorAll("#notes .note[data-note-id]").forEach(card=>{
  const n=rows.find(x=>x.id===card.dataset.noteId);if(!n)return;
  const groupKey=n.user_id+"|"+new Date(n.created_at).toDateString();
  if(groupKey===prior){card.classList.add("message-group-continued");const av=card.querySelector(".note-avatar"),au=card.querySelector(".note-author");if(av)av.hidden=true;if(au)au.hidden=true}
  else card.classList.add("message-group-start");
  prior=groupKey;
  if(n.user_id!==user.id&&new Date(n.created_at).getTime()>seen&&!unreadDone){const sep=document.createElement("div");sep.className="unread-divider";sep.textContent="New messages";card.before(sep);unreadDone=true}
  const body=n.body||"",m=body.match(/(?:\+?91[\s-]?)?[6-9]\d{9}/);
  const top=card.querySelector(".note-top");
  if(m&&top){const phone=m[0].replace(/\D/g,"");const cp=document.createElement("button");cp.className="message-action";cp.type="button";cp.dataset.copyPhone=phone;cp.textContent="Copy number";top.append(cp)}
  const tools=document.createElement("div");tools.className="note-tools";const reply=document.createElement("button");reply.type="button";reply.className="message-action";reply.dataset.replyNote=n.id;reply.textContent="Reply";const copy=document.createElement("button");copy.type="button";copy.className="message-action";copy.dataset.copyNote=n.id;copy.textContent="Copy note";tools.append(reply,copy);card.append(tools);
 });
}
let followups=[];
function renderFollowups(){
 const box=$("followupList");if(!box)return;
 const pending=followups.filter(x=>x.status!=="completed");
 const q=followupSearchFilter.trim().toLowerCase();
 const now=new Date(),today=new Date(now.getFullYear(),now.getMonth(),now.getDate()),dayMs=86400000;
 let from=null,to=null;
 if(followupDatePreset==="today"){from=today;to=new Date(today.getTime()+dayMs-1)}
 else if(followupDatePreset==="yesterday"){from=new Date(today.getTime()-dayMs);to=new Date(today.getTime()-1)}
 else if(followupDatePreset==="7days"){from=new Date(today.getTime()-6*dayMs);to=new Date(today.getTime()+dayMs-1)}
 else if(followupDatePreset==="month"){from=new Date(now.getFullYear(),now.getMonth(),1);to=new Date(now.getFullYear(),now.getMonth()+1,1)}
 else if(followupDatePreset==="custom"){const f=$("followupDateFrom")?.value,t=$("followupDateTo")?.value;if(f)from=new Date(f+"T00:00:00");if(t)to=new Date(t+"T23:59:59.999")}
 let rows=followups.filter(f=>{
  if(followupStatusFilter==="pending"&&f.status==="completed")return false;
  if(followupStatusFilter==="completed"&&f.status!=="completed")return false;
  const d=new Date(f.callback_at);if(from&&d<from)return false;if(to&&d>to)return false;
  const owner=team.find(t=>t.user_id===f.user_id);
  if(q&&![f.customer_name,f.phone,f.details,f.priority,owner?.display_name,owner?.email].join(" ").toLowerCase().includes(q))return false;
  return true;
 });
 rows.sort((a,b)=>followupSortOrder==="newest"?new Date(b.callback_at)-new Date(a.callback_at):new Date(a.callback_at)-new Date(b.callback_at));
 const overdue=pending.filter(f=>new Date(f.callback_at)<now).length;
 $("followupCount").textContent=pending.length;const navCount=$("followupNavCount");if(navCount)navCount.textContent=pending.length;
 const history=$("followupHistoryPanel");if(history)history.classList.add("hidden");
 box.innerHTML=rows.length?rows.map(f=>{
  const owner=team.find(t=>t.user_id===f.user_id),isOverdue=f.status!=="completed"&&new Date(f.callback_at)<now;
  const state=f.status==="completed"?"Completed":isOverdue?"Overdue":"Pending";
  const priority=(f.priority||"medium").toLowerCase();
  return '<article class="followup-item '+(isOverdue?"is-overdue":"")+'" data-followup-id="'+esc(f.id)+'"><div class="followup-info"><strong>'+esc(f.customer_name)+'</strong><span>'+esc(f.phone)+'</span><time>'+esc(time(f.callback_at))+'</time><p>'+esc(f.details||"")+'</p><small class="followup-status">'+state+' · '+esc(owner?.display_name||displayName(owner?.email))+' · '+esc(priority.toUpperCase())+' priority</small>'+(f.completed_at?'<small class="followup-meta">Completed: '+esc(time(f.completed_at))+'</small>':'')+'</div><div class="followup-actions"><button class="message-action" data-copy-phone="'+String(f.phone||"").replace(/\D/g,"")+'">Copy phone</button><button class="message-action" data-follow-history="'+esc(f.id)+'">Activity History</button><button class="message-action" data-follow-edit="'+esc(f.id)+'">Edit</button>'+(f.status!=="completed"?'<button class="message-action" data-follow-reschedule="'+esc(f.id)+'">Reschedule</button><button class="message-action" data-follow-done="'+esc(f.id)+'">Complete</button>':'')+'</div></article>';
 }).join(""):'<div class="empty-state">No follow-ups match these filters.</div>';
 if(overdue){const banner=document.createElement("div");banner.className="followup-overdue-summary";banner.textContent=overdue+" overdue follow-up"+(overdue===1?"":"s")+" need attention";box.prepend(banner)}
}
async function loadFollowups(){const box=$("followupList");try{followups=await fetchAllRows(()=>db.from("ctr_followups").select("*").order("callback_at",{ascending:true}).order("id",{ascending:true}));renderFollowups();renderAgentDashboard()}catch(e){followups=[];$("followupCount").textContent="!";box.innerHTML=`<div class="empty-state">Follow-ups are unavailable: ${esc(e.message)}.</div>`}}

async function renderAgentDashboard(){
 const box=$("agentDashboard");if(!box||!user)return;
 $("dashboardView")?.classList.toggle("admin-agent-page",isAdmin());
 const auditPanel=$("agentChatAudit"),summaryPanel=$("dashboardSummary");
 const securityPanel=$("adminSecurityPanel");
 securityPanel?.classList.toggle("hidden",!isAdmin()||!!adminAuditAgentId);
 $("roleManagementPanel")?.classList.toggle("hidden",!isSuperAdmin()||!!adminAuditAgentId);
 if(isAdmin()&&adminAuditAgentId){
  box.classList.add("hidden");
  summaryPanel?.classList.add("hidden");
  auditPanel?.classList.remove("hidden");
  renderAdminChatExplorer();
  return;
 }
 box.classList.remove("hidden");
 summaryPanel?.classList.toggle("hidden",isAdmin());
 $("dashboardView")?.querySelector(".dashboard-filters")?.classList.toggle("hidden",isAdmin());
 $("dashboardView")?.querySelector(".dashboard-export")?.classList.toggle("hidden",isAdmin());
 auditPanel?.classList.add("hidden");
 const agents=(isAdmin()?team.filter(t=>String(t.email||"").toLowerCase()!==ADMIN_EMAIL):team.filter(t=>t.user_id===user.id));
 if(!isAdmin()&&!agents.length)agents.push({user_id:user.id,email:user.email,display_name:displayName(user.email)});
 if(!agents.length){box.innerHTML='<div class="empty-state">No agent activity available yet.</div>';return}
 box.innerHTML='<div class="empty-state">Updating agent activity…</div>';
 const rows=await Promise.all(agents.map(async t=>{
  const from=dashboardFrom?new Date(dashboardFrom+"T00:00:00").toISOString():null,to=dashboardTo?new Date(dashboardTo+"T23:59:59.999").toISOString():null;
  let gq=db.from("ctr_group_notes").select("id",{count:"exact",head:true}).eq("user_id",t.user_id);
  let pq=db.from("ctr_personal_notes").select("id",{count:"exact",head:true}).eq("user_id",t.user_id);
  let fq=db.from("ctr_followups").select("id",{count:"exact",head:true}).eq("user_id",t.user_id);
  let cq=db.from("ctr_followups").select("id",{count:"exact",head:true}).eq("user_id",t.user_id).eq("status","completed");
  if(from){gq=gq.gte("created_at",from);pq=pq.gte("created_at",from);fq=fq.gte("callback_at",from);cq=cq.gte("callback_at",from)}
  if(to){gq=gq.lte("created_at",to);pq=pq.lte("created_at",to);fq=fq.lte("callback_at",to);cq=cq.lte("callback_at",to)}
  let sentQ=db.from("ctr_direct_messages").select("id",{count:"exact",head:true}).eq("sender_id",t.user_id);
  let receivedQ=db.from("ctr_direct_messages").select("id",{count:"exact",head:true}).eq("recipient_id",t.user_id);
  if(from){sentQ=sentQ.gte("created_at",from);receivedQ=receivedQ.gte("created_at",from)}if(to){sentQ=sentQ.lte("created_at",to);receivedQ=receivedQ.lte("created_at",to)}
  const [g,p,pending,completed,sent,received]=await Promise.all([gq,pq,fq.neq("status","completed"),cq,sentQ,receivedQ]);
  return {id:t.user_id,name:t.display_name||displayName(t.email),groupCount:g.count||0,personalCount:p.count||0,notes:(g.count||0)+(p.count||0),pending:pending.count||0,completed:completed.count||0,messageCount:(sent.count||0)+(received.count||0),error:g.error||p.error||pending.error||completed.error||sent.error||received.error};
 }));
  const agentRows=rows.map(r=>{const total=r.groupCount+r.personalCount+r.messageCount+r.pending+r.completed;return `<button type="button" class="agent-directory-row agent-card-select ${adminAuditAgentId===r.id?"selected":""}" data-agent-name="${esc(r.name.toLowerCase())}" data-audit-agent="${esc(r.id)}"><span class="agent-directory-person"><span class="agent-profile-avatar">${directAvatar(r.name,r.id)}</span><span class="agent-profile-name"><strong>${esc(r.name)}</strong><small>${r.error?"Activity data partially unavailable":total+" recorded activities"}</small></span></span><span class="agent-directory-metric"><strong>${r.error?"—":r.groupCount}</strong><small>Group Chats</small></span><span class="agent-directory-metric"><strong>${r.error?"—":r.personalCount}</strong><small>Personal Notes</small></span><span class="agent-directory-metric"><strong>${r.error?"—":r.messageCount}</strong><small>Direct Messages</small></span><span class="agent-directory-metric"><strong>${r.error?"—":r.pending+r.completed}</strong><small>Follow-ups</small></span><span class="agent-directory-open">View activity <span aria-hidden="true">→</span></span></button>`}).join("");
  if(isAdmin()){
   const totals=rows.reduce((a,r)=>({group:a.group+r.groupCount,personal:a.personal+r.personalCount,pending:a.pending+r.pending,completed:a.completed+r.completed,messages:a.messages+r.messageCount}),{group:0,personal:0,pending:0,completed:0,messages:0});
   box.innerHTML='<section class="console-overview"><div class="console-section-heading"><div><span class="console-section-kicker">PERFORMANCE SUMMARY</span><h3>Team activity</h3><p>Consolidated activity across all agents</p></div></div><div class="dashboard-total-grid"><div><strong>'+totals.group+'</strong><span>Group Chats</span></div><div><strong>'+totals.personal+'</strong><span>Personal Notes</span></div><div><strong>'+totals.messages+'</strong><span>Direct Messages</span></div><div><strong>'+totals.pending+'</strong><span>Pending Follow-ups</span></div><div><strong>'+totals.completed+'</strong><span>Completed Follow-ups</span></div></div></section><section class="console-agent-directory"><div class="console-section-heading"><div><span class="console-section-kicker">TEAM MANAGEMENT</span><h3>Agent directory</h3><p>Select an agent to review their messages, notes and follow-up history.</p></div><div class="console-directory-tools"><label class="console-agent-search"><span class="sr-only">Search agents</span><input type="search" id="agentDirectorySearch" placeholder="Search agents by name…" autocomplete="off"></label><span class="console-agent-count" id="agentDirectoryCount">'+rows.length+' '+(rows.length===1?'agent':'agents')+'</span></div></div><div class="agent-directory-table"><div class="agent-directory-header"><span>Agent</span><span>Group Chats</span><span>Personal Notes</span><span>Direct Messages</span><span>Follow-ups</span><span></span></div>'+agentRows+'</div></section>';
  }else{
   box.innerHTML=agentRows;
  }
 const summary=$("dashboardSummary");
 if(summary){
  const totals=rows.reduce((a,r)=>({group:a.group+r.groupCount,personal:a.personal+r.personalCount,pending:a.pending+r.pending,completed:a.completed+r.completed,messages:a.messages+r.messageCount}),{group:0,personal:0,pending:0,completed:0,messages:0});
  const max=Math.max(1,...rows.map(r=>r.groupCount+r.personalCount+r.messageCount));
   summary.innerHTML='<div class="dashboard-summary-head"><strong>'+(isAdmin()?"Team overview":"Your activity")+'</strong><small>'+(dashboardFrom||dashboardTo?esc(dashboardFrom||"Start")+" – "+esc(dashboardTo||"Today"):"All available records")+'</small></div><div class="dashboard-total-grid"><div><strong>'+totals.group+'</strong><span>Group notes</span></div><div><strong>'+totals.personal+'</strong><span>Personal notes</span></div><div><strong>'+totals.messages+'</strong><span>Direct messages</span></div><div><strong>'+totals.pending+'</strong><span>Pending</span></div><div><strong>'+totals.completed+'</strong><span>Completed</span></div></div>'+(isAdmin()?'':'<div class="dashboard-chart-title">Activity overview</div>'+rows.map(r=>'<div class="dashboard-bar-row"><span>'+esc(r.name)+'</span><div class="dashboard-bar-track" role="img" aria-label="Your activity"><i style="width:'+Math.round((r.groupCount+r.personalCount+r.messageCount)/max*100)+'%"></i></div><b>'+(r.groupCount+r.personalCount+r.messageCount)+'</b></div>').join(""));
 }
 $("agentChatAudit")?.classList.add("hidden");
}
async function loadAdminAuditData(agentId){
 const request=++adminAuditRequest;
 adminAuditLoadingAgentId=agentId;
 const jobs=[
  ["direct",()=>Promise.all([
   fetchAllRows(()=>db.from("ctr_direct_messages").select("*").eq("sender_id",agentId).order("created_at",{ascending:true}).order("id",{ascending:true})),
   fetchAllRows(()=>db.from("ctr_direct_messages").select("*").eq("recipient_id",agentId).order("created_at",{ascending:true}).order("id",{ascending:true}))
  ]).then(([sent,received])=>[...new Map([...sent,...received].map(m=>[m.id,m])).values()].sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)))],
  ["group",()=>fetchAllRows(()=>db.from("ctr_group_notes").select("*").eq("user_id",agentId).order("created_at",{ascending:false}))],
  ["personal",()=>fetchAllRows(()=>db.from("ctr_personal_notes").select("*").eq("user_id",agentId).order("created_at",{ascending:false}))],
  ["followups",()=>fetchAllRows(()=>db.from("ctr_followups").select("*").eq("user_id",agentId).order("callback_at",{ascending:false}))]
 ];
 const settled=await Promise.all(jobs.map(async([key,run])=>{try{return [key,await run(),null]}catch(error){return [key,[],error?.message||String(error)]}}));
 if(request!==adminAuditRequest)return;
 const data={agentId,errors:{}};
 for(const [key,rows,error] of settled){data[key]=rows;if(error)data.errors[key]=error}
 adminAuditData=data;
 adminAuditLoadingAgentId="";
}
function renderAdminChatExplorer(){
 const panel=$("agentChatAudit");if(!panel||!isAdmin())return;
 panel.classList.remove("hidden");
 const active=team.find(t=>t.user_id===adminAuditAgentId&&String(t.email||"").toLowerCase()!==ADMIN_EMAIL);
 if(!active){panel.innerHTML='<div class="agent-audit-empty">Select an agent card above to inspect their activity.</div>';return}
 const audit=adminAuditData?.agentId===active.user_id?adminAuditData:null;
 if(!audit){panel.innerHTML='<div class="empty-state">Loading '+esc(active.display_name||displayName(active.email))+' activity…</div>';if(adminAuditLoadingAgentId!==active.user_id){loadAdminAuditData(active.user_id).then(()=>renderAdminChatExplorer()).catch(e=>{adminAuditLoadingAgentId="";panel.innerHTML='<div class="empty-state">Agent records could not be loaded: '+esc(e.message)+' <button type="button" class="message-action" data-audit-retry>Retry</button></div>'})}return}
 const agentName=active.display_name||displayName(active.email);
 const category=adminAuditCategory;
 const directSent=audit.direct.filter(m=>m.sender_id===active.user_id),directReceived=audit.direct.filter(m=>m.recipient_id===active.user_id),directAll=audit.direct;
 const categories=[
  {id:"group",title:"Group Chats",desc:"Messages this agent posted in the shared group",count:audit.group.length,icon:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v11H9l-5 3v-14Z"/><path d="M8 9h8M8 12.5h5"/></svg>'},
  {id:"personal",title:"Personal Notes",desc:"Private notes created by this agent",count:audit.personal.length,icon:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 19 4-.8L19 8.2 15.8 5 5.8 15 5 19Z"/><path d="m14.8 6 3.2 3.2"/></svg>'},
  {id:"direct",title:"Direct Messages",desc:directSent.length+" sent · "+directReceived.length+" received",count:directAll.length,icon:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v11H9l-5 3v-14Z"/><path d="m8 10 3 2 5-3"/></svg>'},
  {id:"followups",title:"Follow-ups",desc:"Callbacks created, completed and still pending",count:audit.followups.length,icon:'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/></svg>'}
 ];
 const rows=category==="group"?audit.group:category==="personal"?audit.personal:category==="direct"?directAll:category==="followups"?audit.followups:[];
 const categoryError=category&&audit.errors?.[category];
 const title=categories.find(x=>x.id===category)?.title||"";
 const q=adminAuditSearch.trim().toLowerCase();const now=new Date(),today=new Date(now.getFullYear(),now.getMonth(),now.getDate()),yesterday=new Date(today);yesterday.setDate(yesterday.getDate()-1);const dateOf=x=>new Date(x.created_at||x.callback_at);const filtered=rows.filter(x=>{const sender=team.find(t=>t.user_id===(x.user_id||x.sender_id))||team.find(t=>String(t.email||"").toLowerCase()===String(x.author_email||"").toLowerCase()),recipient=team.find(t=>t.user_id===x.recipient_id);const fields=category==="followups"?[x.customer_name,x.phone,x.details,x.status,sender?.display_name]:category==="direct"?[x.body,sender?.display_name,recipient?.display_name,x.sender_email,x.recipient_email]:[x.body,sender?.display_name,x.author_email];const d=dateOf(x);let dateOK=true;if(adminAuditDatePreset==="today")dateOK=d>=today;else if(adminAuditDatePreset==="yesterday")dateOK=d>=yesterday&&d<today;else if(adminAuditDatePreset==="7days"){const start=new Date(today);start.setDate(start.getDate()-6);dateOK=d>=start}else if(adminAuditDatePreset==="custom"){if(adminAuditFrom&&d<new Date(adminAuditFrom+"T00:00:00"))dateOK=false;if(adminAuditTo&&d>new Date(adminAuditTo+"T23:59:59.999"))dateOK=false}return (!q||fields.filter(Boolean).join(" ").toLowerCase().includes(q))&&dateOK}).sort((a,b)=>{const n=dateOf(a)-dateOf(b);return adminAuditSort==="oldest"?n:-n});
 const renderRow=x=>{
  const date=x.created_at||x.callback_at;
  if(category==="followups"){const owner=team.find(t=>t.user_id===x.user_id),isDone=x.status==="completed",isLate=!isDone&&x.callback_at&&new Date(x.callback_at)<new Date(),state=isDone?"Completed":isLate?"Overdue":"Pending";const meta=[x.created_at?"Created "+time(x.created_at):"",x.completed_at?"Completed "+time(x.completed_at):"",x.completion_remarks?"Remarks: "+x.completion_remarks:"",x.reschedule_reason?"Reschedule: "+x.reschedule_reason:""].filter(Boolean);return '<article class="agent-record-row agent-followup-record" data-followup-id="'+esc(x.id)+'"><div class="agent-record-meta"><strong>'+esc(x.customer_name||"Customer")+' <span class="agent-followup-state '+(isDone?"is-complete":isLate?"is-overdue":"") +'">'+state+'</span></strong><time>Due '+esc(time(x.callback_at||date))+'</time></div><div class="agent-followup-contact">'+esc(x.phone||"")+(owner?" · "+esc(owner.display_name||displayName(owner.email)):"")+(x.priority?" · "+esc(String(x.priority).toUpperCase())+" priority":"") +'</div><p>'+esc(x.details||"No callback context added.")+'</p>'+(meta.length?'<div class="agent-followup-meta">'+meta.map(v=>'<span>'+esc(v)+'</span>').join("")+'</div>':"")+'<div class="agent-followup-actions"><button class="message-action" data-copy-phone="'+String(x.phone||"").replace(/\D/g,"") +'">Copy phone</button>'+(!isDone?'<button class="message-action" data-follow-done="'+esc(x.id)+'">Complete</button>':"")+'</div></article>'}
  if(category==="direct"){const recipient=team.find(t=>t.user_id===x.recipient_id),sender=team.find(t=>t.user_id===x.sender_id),outgoing=x.sender_id===active.user_id,content=x.body|| (x.attachment_name?"[Image attachment: "+x.attachment_name+"]":"[Attachment]");return '<article class="agent-record-row"><div class="agent-record-meta"><strong><span class="agent-message-direction">'+(outgoing?"SENT":"RECEIVED")+'</span> From: '+esc(sender?.display_name||displayName(sender?.email)||"Agent")+' → To: '+esc(recipient?.display_name||displayName(recipient?.email)||"Team member")+'</strong><time>'+esc(time(date))+'</time></div><p>'+esc(content)+'</p>'+(x.attachment_path?'<small class="agent-record-attachment">📎 '+esc(x.attachment_name||"Image attachment")+'</small>':"")+'</article>'}
  const owner=team.find(t=>t.user_id===x.user_id)||team.find(t=>String(t.email||"").toLowerCase()===String(x.author_email||"").toLowerCase());const ownerName=owner?.display_name||displayName(x.author_email)||"Agent";return '<article class="agent-record-row"><div class="agent-record-meta"><strong>'+(category==="group"?"Group Chat · ":"Personal Note · ")+esc(ownerName)+'</strong><time>'+esc(time(date))+'</time></div><p>'+esc(x.body||"")+'</p></article>';
 };
 const initials=agentName.trim().split(/\\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase();const totalActivity=audit.group.length+audit.personal.length+directAll.length+audit.followups.length;
 const daily=new Map();const istDay=value=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(value));const ensureDay=key=>{if(!daily.has(key))daily.set(key,{day:key,sent:0,received:0,created:0,completed:0,pendingDue:0,overdue:0});return daily.get(key)};
 directAll.forEach(m=>{const d=ensureDay(istDay(m.created_at));if(m.sender_id===active.user_id)d.sent++;else if(m.recipient_id===active.user_id)d.received++});
 audit.followups.forEach(f=>{if(f.created_at)ensureDay(istDay(f.created_at)).created++;if(f.status==="completed"&&f.completed_at)ensureDay(istDay(f.completed_at)).completed++;if(f.status!=="completed"&&f.callback_at){const d=ensureDay(istDay(f.callback_at));d.pendingDue++;if(new Date(f.callback_at)<new Date())d.overdue++}});
 const dailyRows=[...daily.values()].sort((a,b)=>b.day.localeCompare(a.day));
 const dailyHtml='<section class="agent-daily-panel"><div class="agent-audit-section-title"><div><h4>Daily Activity Breakdown</h4><p>India time (IST) · Messages and follow-up movement by date</p></div></div><div class="agent-daily-table-wrap"><table class="agent-daily-table"><thead><tr><th>Date</th><th>Msgs sent</th><th>Msgs received</th><th>Follow-ups created</th><th>Completed</th><th>Pending due</th><th>Overdue</th></tr></thead><tbody>'+(dailyRows.map(d=>'<tr><td>'+esc(new Intl.DateTimeFormat("en-IN",{day:"2-digit",month:"short",year:"numeric",timeZone:"Asia/Kolkata"}).format(new Date(d.day+"T12:00:00+05:30")))+'</td><td>'+d.sent+'</td><td>'+d.received+'</td><td>'+d.created+'</td><td>'+d.completed+'</td><td>'+d.pendingDue+'</td><td>'+d.overdue+'</td></tr>').join("")||'<tr><td colspan="7">No activity recorded yet.</td></tr>')+'</tbody></table></div></section>';
 const pendingFollowups=audit.followups.filter(f=>f.status!=="completed").length;
 const completedFollowups=audit.followups.length-pendingFollowups;
 const snapshotHtml='<section class="agent-snapshot" aria-label="Agent activity summary"><div><span>Group posts</span><strong>'+audit.group.length+'</strong></div><div><span>Personal notes</span><strong>'+audit.personal.length+'</strong></div><div><span>Messages sent</span><strong>'+directSent.length+'</strong></div><div><span>Messages received</span><strong>'+directReceived.length+'</strong></div><div><span>Pending follow-ups</span><strong>'+pendingFollowups+'</strong></div><div><span>Completed follow-ups</span><strong>'+completedFollowups+'</strong></div></section>';
 panel.innerHTML='<div class="agent-audit-head"><div class="agent-audit-identity"><span class="agent-profile-avatar agent-profile-avatar-large">'+directAvatar(agentName,active.user_id)+'</span><div><div class="eyebrow">ADMIN ONLY · AGENT MONITORING</div><h3>'+esc(agentName)+'</h3><p>'+totalActivity+' total activities · All available records</p></div></div><button type="button" class="message-action" data-audit-back-agents>← All Agents</button></div>'+snapshotHtml+
 (category?((category==="direct"||category==="followups")?dailyHtml:""):'<section class="agent-activity-hub"><div class="agent-activity-hub-heading"><div><span class="agent-hub-kicker">WORKSPACE ACTIVITY</span><h4>Explore agent activity</h4><p>Select a category to review its records, history and daily activity.</p></div><span class="agent-hub-count">'+categories.reduce((n,c)=>n+c.count,0)+' records</span></div><div class="agent-activity-cards">'+categories.map(c=>'<button type="button" class="agent-activity-card agent-activity-'+c.id+'" data-audit-category="'+c.id+'"><span class="agent-activity-card-top"><span class="agent-activity-icon">'+c.icon+'</span><span class="agent-activity-open">OPEN <span aria-hidden="true">↗</span></span></span><strong>'+c.title+'</strong><b>'+c.count+'</b><small>'+c.desc+'</small><span class="agent-activity-card-footer">View records <span aria-hidden="true">→</span></span></button>').join("")+'</div></section>')+
 (category?'<section class="agent-records-panel">'+(categoryError?'<div class="empty-state">Could not load '+esc(title)+': '+esc(categoryError)+' <button type="button" class="message-action" data-audit-retry>Retry</button></div>':'')+'<div class="agent-audit-section-title"><div><div class="agent-breadcrumb">Agents › '+esc(agentName)+' › '+title+'</div><h4>'+title+' · '+filtered.length+' records</h4></div><button type="button" class="message-action" data-audit-category-back>← Activity</button></div><div class="agent-audit-controls"><input id="agentChatAuditSearch" type="search" value="'+esc(adminAuditSearch)+'" placeholder="Search '+title.toLowerCase()+'…"><select id="agentAuditDatePreset" aria-label="Date range"><option value="all" '+(adminAuditDatePreset==="all"?"selected":"")+' >All dates</option><option value="today" '+(adminAuditDatePreset==="today"?"selected":"")+' >Today</option><option value="yesterday" '+(adminAuditDatePreset==="yesterday"?"selected":"")+' >Yesterday</option><option value="7days" '+(adminAuditDatePreset==="7days"?"selected":"")+' >Last 7 days</option><option value="custom" '+(adminAuditDatePreset==="custom"?"selected":"")+' >Custom</option></select><select id="agentAuditSort" aria-label="Sort records"><option value="newest" '+(adminAuditSort==="newest"?"selected":"")+' >Newest first</option><option value="oldest" '+(adminAuditSort==="oldest"?"selected":"")+' >Oldest first</option></select></div><div class="agent-audit-custom-range" '+(adminAuditDatePreset==="custom"?"":"hidden")+'><label>From <input id="agentAuditFrom" type="date" value="'+esc(adminAuditFrom)+'"></label><label>To <input id="agentAuditTo" type="date" value="'+esc(adminAuditTo)+'"></label></div><div class="agent-record-list">'+(filtered.map(renderRow).join("")||'<div class="empty-state">No '+title.toLowerCase()+' found for this agent.</div>')+'</div></section>':'');
}
let globalSearchRequest=0;
async function globalSearch(query){
 const panel=$("globalSearchResults");if(!panel)return;
 const q=String(query||"").trim();const request=++globalSearchRequest;
 if(!q){panel.classList.add("hidden");panel.innerHTML="";return}
 if(q.length<2){panel.innerHTML='<div class="global-search-empty">Type at least 2 characters to search all records.</div>';panel.classList.remove("hidden");return}
 panel.innerHTML='<div class="global-search-empty">Searching all accessible records…</div>';panel.classList.remove("hidden");
 const pattern="%"+q.replace(/[%_\\]/g,"\\$&")+"%";
 try{
  const [g,p,d,fc,fp,fd]=await Promise.all([
   db.from("ctr_group_notes").select("*").ilike("body",pattern).order("created_at",{ascending:false}).limit(30),
   db.from("ctr_personal_notes").select("*").ilike("body",pattern).order("created_at",{ascending:false}).limit(30),
   db.from("ctr_direct_messages").select("*").ilike("body",pattern).order("created_at",{ascending:false}).limit(30),
   db.from("ctr_followups").select("*").ilike("customer_name",pattern).order("callback_at",{ascending:false}).limit(30),
   db.from("ctr_followups").select("*").ilike("phone",pattern).order("callback_at",{ascending:false}).limit(30),
   db.from("ctr_followups").select("*").ilike("details",pattern).order("callback_at",{ascending:false}).limit(30)
  ]);
  if(request!==globalSearchRequest)return;
  const failed=[g,p,d,fc,fp,fd].find(x=>x.error);if(failed)throw failed.error;
  const hits=[];
  (g.data||[]).forEach(n=>hits.push({kind:"Group note",view:"group",title:displayName(n.author_email),text:n.body||"",date:n.created_at}));
  (p.data||[]).forEach(n=>hits.push({kind:"Personal note",view:"personal",title:team.find(t=>t.user_id===n.user_id)?.display_name||"Personal note",text:n.body||"",date:n.created_at}));
  (d.data||[]).forEach(n=>hits.push({kind:"Direct message",view:"direct",title:team.find(t=>t.user_id===(n.sender_id===user.id?n.recipient_id:n.sender_id))?.display_name||"Direct message",text:n.body||"",date:n.created_at}));
  const followupRows=new Map();[...(fc.data||[]),...(fp.data||[]),...(fd.data||[])].forEach(n=>followupRows.set(n.id,n));
  [...followupRows.values()].forEach(n=>hits.push({kind:"Follow-up",view:"followups",title:n.customer_name||"Follow-up",text:[n.customer_name,n.phone,n.details].filter(Boolean).join(" · "),date:n.callback_at}));
  hits.sort((x,y)=>new Date(y.date||0)-new Date(x.date||0));
  panel.innerHTML=hits.length?'<div class="global-search-head">'+hits.length+' matching records'+(hits.length===180?' · showing latest matches':'')+'</div>'+hits.slice(0,180).map(r=>'<button type="button" class="global-search-hit" data-search-view="'+r.view+'"><span><b>'+esc(r.title)+'</b><small>'+esc(r.kind)+' · '+esc(time(r.date))+'</small></span><span class="global-hit-snippet">'+esc(r.text.slice(0,150))+'</span></button>').join(""):'<div class="global-search-empty">No matching records found.</div>';
 }catch(e){if(request!==globalSearchRequest)return;panel.innerHTML='<div class="global-search-empty">Search failed: '+esc(e.message||"Database query failed")+'</div>';console.warn("CTR global search failed",e)}
}

function directPairKey(a,b){return [a,b].sort().join("::")}
function avatarFor(userId){return avatarProfiles.find(p=>String(p.user_id)===String(userId))?.avatar||""}
function avatarUsedByOther(avatar){return avatarProfiles.some(p=>p.avatar===avatar&&String(p.user_id)!==String(user?.id))}
const CTR_AVATAR_IMAGES={"⚔️":"01_crossed_swords.png","🛡️":"02_shield_lion.png","🐉":"03_green_snake.png","🐺":"04_wolf.png","🦊":"05_fox.png","🐯":"06_bear.png","🦅":"07_eagle.png","🐼":"08_panda.png","🦁":"09_tiger.png","🐲":"10_dragon.png","🌙":"11_gold_moon.png","🔥":"12_fire.png","🎭":"13_theatre_masks.png","👑":"14_crown.png","🌸":"15_lotus.png","☯️":"16_yin_yang.png"};
function cleanAvatarPng(img){
 if(!img||img.dataset.avatarCleaned||img.dataset.avatarCleaning||!img.naturalWidth)return;
 img.dataset.avatarCleaning="1";
 try{
  const w=img.naturalWidth,h=img.naturalHeight,total=w*h;
  const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{willReadFrequently:true});
  canvas.width=w;canvas.height=h;ctx.drawImage(img,0,0);
  const frame=ctx.getImageData(0,0,w,h),px=frame.data,seen=new Uint8Array(total),queue=new Int32Array(total);
  // The uploaded PNGs contain a baked-in grey/white checkerboard. Remove only
  // neutral, bright pixels connected to the image edges, not isolated artwork.
  const isBackdrop=n=>{
   const p=n*4;if(px[p+3]<16)return false;
   const r=px[p],g=px[p+1],b=px[p+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b);
   return hi-lo<=30 && (r+g+b)/3>=118;
  };
  let head=0,tail=0;
  const seed=(x,y)=>{if(x<0||y<0||x>=w||y>=h)return;const n=y*w+x;if(!seen[n]&&isBackdrop(n)){seen[n]=1;queue[tail++]=n}};
  for(let x=0;x<w;x++){seed(x,0);seed(x,h-1)}
  for(let y=1;y<h-1;y++){seed(0,y);seed(w-1,y)}
  while(head<tail){
   const n=queue[head++],x=n%w,y=(n/w)|0,p=n*4;
   px[p+3]=0;
   seed(x-1,y);seed(x+1,y);seed(x,y-1);seed(x,y+1);
  }
  if(tail<total*.025){delete img.dataset.avatarCleaning;img.dataset.avatarCleaned="1";return}
  let minX=w,minY=h,maxX=-1,maxY=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(px[(y*w+x)*4+3]>12){if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y}
  if(maxX<minX||maxY<minY){delete img.dataset.avatarCleaning;img.dataset.avatarCleaned="1";return}
  ctx.putImageData(frame,0,0);
  const bw=maxX-minX+1,bh=maxY-minY+1,pad=Math.max(4,Math.round(Math.max(bw,bh)*.07)),side=Math.max(bw,bh)+pad*2;
  const output=document.createElement("canvas");output.width=side;output.height=side;
  output.getContext("2d").drawImage(canvas,minX,minY,bw,bh,pad+(side-2*pad-bw)/2,pad+(side-2*pad-bh)/2,bw,bh);
  img.dataset.avatarCleaned="1";delete img.dataset.avatarCleaning;img.src=output.toDataURL("image/png");
 }catch(e){delete img.dataset.avatarCleaning;img.dataset.avatarCleaned="1";console.warn("Avatar transparency cleanup skipped",e)}
}
window.cleanAvatarPng=cleanAvatarPng;
function directAvatar(name,userId=""){const chosen=userId?avatarFor(userId):"",src=CTR_AVATAR_IMAGES[chosen];if(src)return '<img class="avatar-art" src="./'+src+'" alt="" aria-hidden="true" loading="lazy" onload="window.cleanAvatarPng(this)">';const parts=String(name||"CTR Member").trim().split(/\s+/);return '<span class="avatar-initials">'+esc((parts[0]?.[0]||"C")+(parts.length>1?parts[parts.length-1][0]:""))+'</span>'}
const CTR_AVATARS=["⚔️","🛡️","🐉","🐺","🦊","🐯","🦅","🐼","🦁","🐲","🌙","🔥","🎭","👑","🌸","☯️"];
async function loadAvatarProfiles(){const result=await db.from("ctr_user_avatars").select("user_id,avatar");if(result.error){avatarDailyRuleReady=false;avatarLoadError=result.error.message||"Could not read avatar reservations.";throw result.error}avatarDailyRuleReady=true;avatarLoadError="";avatarProfiles=result.data||[];return avatarProfiles}
function setupAccountSettings(){
 if(!$("accountSettingsBtn")){const b=document.createElement("button");b.id="accountSettingsBtn";b.type="button";b.className="account-settings-btn";b.innerHTML='<span class="account-current-avatar"></span><span>Account settings</span>';b.addEventListener("click",async()=>{$("accountSettingsModal").classList.remove("hidden");try{await loadAvatarProfiles()}catch(e){console.error("Avatar reservations could not be loaded:",e);status("Avatar list could not load: "+(avatarLoadError||e.message||"Unknown database error"))}renderAccountAvatars()});$("userEmail").after(b)}
 if(!$("accountSettingsModal")){const modal=document.createElement("div");modal.id="accountSettingsModal";modal.className="account-settings-modal hidden";modal.innerHTML='<section class="account-settings-card" role="dialog" aria-modal="true" aria-labelledby="accountSettingsTitle"><button type="button" class="account-settings-close" aria-label="Close">×</button><div class="eyebrow">YOUR PROFILE</div><h3 id="accountSettingsTitle">Choose your avatar to continue</h3><p id="avatarGateMessage">Each avatar can belong to only one team member. You can change your avatar anytime, with no change limit.</p><div id="accountAvatarStatus" class="account-avatar-status"></div><div id="accountAvatarChoices" class="account-avatar-choices"></div><div class="account-settings-foot">Your avatar and name appear in your private conversations. Your choice is shared with the team.</div></section>';document.body.append(modal);modal.addEventListener("click",async e=>{if((e.target===modal||e.target.closest(".account-settings-close"))&&!avatarGateActive)modal.classList.add("hidden");const pick=e.target.closest("[data-avatar]");if(pick&&user){const avatar=pick.dataset.avatar;if(!avatarDailyRuleReady){status("Avatar choices are still loading. Please close and reopen Account settings.");return}if(avatarUsedByOther(avatar)){status("That avatar is already in use by another team member. Choose another one.");return}pick.disabled=true;const {data,error}=await db.rpc("ctr_choose_avatar",{p_avatar:avatar});if(error){status(/already selected by another team member/i.test(error.message||"")?"That avatar was just selected by another team member. Refresh the choices and select another one.":error.message||"Could not save avatar choice.");pick.disabled=false;try{await loadAvatarProfiles();renderAccountAvatars()}catch(e){console.error("Avatar refresh failed:",e);status("Could not refresh avatar list: "+(avatarLoadError||e.message||"Unknown database error"))}return}if(!Array.isArray(data)||!data.length||data[0].chosen_avatar!==avatar){status("Database did not confirm the avatar change. Please retry.");pick.disabled=false;return}const own=avatarProfiles.find(p=>String(p.user_id)===String(user.id));if(own)own.avatar=avatar;else avatarProfiles.push({user_id:user.id,avatar});renderAccountAvatars();renderDirect();status("Avatar saved.");try{await loadAvatarProfiles();renderAccountAvatars();renderDirect()}catch(e){console.error("Avatar saved but reservation refresh failed:",e);status("Avatar saved, but the team avatar list could not refresh: "+(avatarLoadError||e.message||"Refresh the page to verify."))}if(avatarFor(user.id)){avatarGateActive=false;modal.classList.add("hidden");$("appView").classList.remove("avatar-gated");}}})}
 renderAccountAvatars()
}
function renderAccountAvatars(){if(!user)return;const selected=avatarFor(user.id),grid=$("accountAvatarChoices");if(grid)grid.innerHTML=CTR_AVATARS.map(a=>{const taken=avatarUsedByOther(a),isSelected=a===selected,disabled=taken||(!avatarDailyRuleReady&&!isSelected),src=CTR_AVATAR_IMAGES[a];return '<button type="button" class="account-avatar-choice '+(isSelected?"selected":"")+(taken?" taken":"")+'" data-avatar="'+esc(a)+'" '+(disabled?'disabled':'')+' aria-label="'+(taken?"Already taken":isSelected?"Selected avatar":"Choose avatar")+'" title="'+(taken?"Already selected by another member":isSelected?"Your current avatar":"Available")+'"><img class="avatar-art" src="./'+src+'" alt="" aria-hidden="true" loading="lazy" onload="window.cleanAvatarPng(this)">'+(taken?'<span class="avatar-taken-mark">×</span>':isSelected?'<span class="avatar-selected-mark">✓</span>':"")+'</button>'}).join("");const statusBox=$("accountAvatarStatus");if(statusBox)statusBox.innerHTML=!avatarDailyRuleReady?'<strong>Avatar list unavailable.</strong> <span>'+esc(avatarLoadError||"Close and reopen Account settings to retry.")+'</span>':selected?'<strong>Current avatar:</strong> <span>You can change it anytime. No change limit applies.</span>':'<strong>No avatar selected yet.</strong> <span>Choose any available avatar. You can change it anytime, with no limit.</span>';const current=document.querySelector(".account-current-avatar");if(current)current.innerHTML=directAvatar(displayName(user.email),user.id)}

function openDirectConversation(id){
 if(!id||!user)return;
 const person=team.find(p=>String(p.user_id)===String(id));
 if(!person){status("This contact is not available in the team directory. Refresh and try again.");return}
 if(selectedDirectRecipient!==String(person.user_id)&&pendingDmImage){pendingDmImage=null;$("dmImageInput").value="";$("dmImagePreview").classList.add("hidden");$("dmImagePreview").innerHTML=""}
 const unreadForPeer=dmReceiptSchemaReady?direct.filter(m=>m.sender_id===person.user_id&&m.recipient_id===user.id&&!m.read_at):[];dmUnreadDividerId=unreadForPeer.length?String(unreadForPeer[0].id):null;
 selectedDirectRecipient=String(person.user_id);
 dmReplyTargetId=null;renderDmReplyPreview();
 dmMessageSearch="";
 selectedDirectKey=directPairKey(user.id,person.user_id);
 $("directRecipient").value=selectedDirectRecipient;
 $("directRecipient").value=person.user_id;
 stopDmTyping();$("directInput").value="";restoreDirectDraft();
 directFilter="";
 directInboxFilter="all";
 $("directSearch").value="";
 document.querySelectorAll("[data-dm-filter]").forEach(x=>x.classList.toggle("active",x.dataset.dmFilter==="all"));
 mobileThreadOpen=window.matchMedia("(max-width:760px)").matches;
 $("directView").querySelector(".dm-inbox").classList.toggle("mobile-thread-open",mobileThreadOpen);
 renderDirect();
 markSeen("direct");
 markDirectConversationRead(person.user_id);
 $("directInput").disabled=false;
 $("dmImageInput").disabled=false;
 $("dmImageButton").classList.remove("disabled");
 $("directForm").querySelector('button[type="submit"]').disabled=false;
 $("dmComposeHint").textContent="Private conversation";
 $("directInput").focus();
 status("Chat opened: "+(person.display_name||"team member"));
}
function openDmImage(src,alt){let modal=$("dmImageLightbox");if(!modal){modal=document.createElement("div");modal.id="dmImageLightbox";modal.className="dm-image-lightbox";modal.innerHTML='<button type="button" aria-label="Close image preview">×</button><img alt="">';document.body.append(modal);modal.onclick=e=>{if(e.target===modal||e.target.closest("button"))modal.classList.remove("open")}}modal.querySelector("img").src=src;modal.querySelector("img").alt=alt||"Shared image";modal.classList.add("open")}
async function hydrateDirectAttachments(container=$("directNotes")){if(!container)return;const imgs=[...container.querySelectorAll("img[data-dm-attachment]")];for(const img of imgs){const path=img.dataset.dmAttachment;if(!path||img.dataset.loading==="1")continue;img.dataset.loading="1";try{const {data,error}=await db.storage.from("orbit-dm-images").createSignedUrl(path,3600);if(error)throw error;if(img.isConnected)img.src=data.signedUrl}catch(err){if(img.isConnected)img.alt="Image unavailable";console.warn("Direct attachment preview failed",err)}}}
function renderDirect(){
 const admin=isAdmin(),people=team.filter(p=>p.user_id!==user.id);
 $("directAdminHint")?.classList.add("hidden");
 const directCount=$("directCount");if(directCount)directCount.textContent=direct.length;
 let allConversations=[];
 {  const pairs=new Map();
  direct.forEach(m=>{
   if(m.sender_id!==user.id&&m.recipient_id!==user.id)return;
   const key=directPairKey(m.sender_id,m.recipient_id);
   if(!pairs.has(key))pairs.set(key,[]);
   pairs.get(key).push(m);
  });
  const byPerson=new Map([...pairs.entries()].map(([key,messages])=>{
   messages.sort((x,y)=>new Date(x.created_at)-new Date(y.created_at));
   const last=messages[messages.length-1];
   const otherId=last.sender_id===user.id?last.recipient_id:last.sender_id;
   const other=team.find(p=>p.user_id===otherId);
   return [otherId,{key,messages,last,otherId,name:other?.display_name||"CTR Member",email:other?.email||"",
    unread:messages.filter(m=>m.recipient_id===user.id&&m.sender_id!==user.id&&new Date(m.created_at)>new Date(localStorage.getItem("ctr_seen_direct_"+user.id)||0)).length}];
  }));
  people.forEach(person=>{
   if(!byPerson.has(person.user_id))byPerson.set(person.user_id,{key:directPairKey(user.id,person.user_id),messages:[],last:null,otherId:person.user_id,name:person.display_name||"CTR Member",email:person.email||"",unread:0});
  });
  allConversations=[...byPerson.values()].sort((x,y)=>(Number(dmPinnedPeers.has(y.otherId))-Number(dmPinnedPeers.has(x.otherId)))||(new Date(y.last?.created_at||0)-new Date(x.last?.created_at||0))||x.name.localeCompare(y.name));
 }
 const selectedId=selectedDirectRecipient||$("directRecipient").value||((selectedDirectKey||"").split("::").find(id=>id&&id!==user.id))||"";
 const query=directFilter.trim().toLowerCase();
 const visible=allConversations.filter(c=>{
  if(directInboxFilter==="unread"&&!c.unread)return false;
  if(!query)return true;
  const searchable=[c.name,c.email,c.otherId,...c.messages.map(m=>m.body||"")].join(" ").toLowerCase();
  return searchable.includes(query);
 });
 $("directInboxList").innerHTML=visible.length?visible.map(c=>{
  const preview=c.last?(c.last.sender_id===user.id?"You: ":"")+(c.last.body||""):"Start a conversation";
  return `<button type="button" class="dm-conversation ${selectedId===c.otherId?"selected":""}" data-dm-key="${esc(c.key)}" data-dm-other="${esc(c.otherId)}"><span class="dm-avatar">${directAvatar(c.name,c.otherId)}</span><span class="dm-convo-copy"><strong>${esc(c.name)}</strong><span>${esc(preview)}</span></span><span class="dm-convo-meta">${onlineUserIds.has(c.otherId)?'<span class="dm-online-dot" title="Online"></span>':""}<time>${c.last?esc(time(c.last.created_at)):""}</time>${c.unread?`<b class="dm-unread-count">${c.unread}</b>`:""}</span></button>`;
 }).join(""):'<div class="empty-state"><h3>No matching contacts</h3><p>Try another name or message keyword.</p></div>';
 // Conversation selection is handled by one stable delegated listener below.
 let active=allConversations.find(c=>c.otherId===selectedId);
 $("directView").classList.toggle("has-active-chat",!!active);
 if(active){
  selectedDirectKey=active.key;
  $("directRecipient").value=active.otherId;
  $("dmNewRecipient").value="";
  $("dmThreadHeader").innerHTML=`<span class="dm-avatar dm-avatar-large">${directAvatar(active.name,active.otherId)}</span><div><strong>${esc(active.name)}</strong><small><span class="dm-presence-status ${typingUserIds.has(active.otherId)?"typing":onlineUserIds.has(active.otherId)?"online":"offline"}">${typingUserIds.has(active.otherId)?"Typing…":onlineUserIds.has(active.otherId)?"Online":"Offline"}</span> · Private conversation</small></div><div class="dm-thread-actions"><button type="button" class="dm-icon-btn" data-dm-header-search title="Search messages" aria-label="Search messages"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></svg></button><input id="dmThreadSearch" class="dm-thread-search hidden" type="search" placeholder="Find in this chat…" aria-label="Find messages in this chat" value="${esc(dmMessageSearch)}">${admin?'<span class="dm-admin-tag">ADMIN VIEW</span>':""}</div>`;
  const pinButton=document.createElement("button");pinButton.type="button";pinButton.className="message-action dm-header-pin";pinButton.dataset.pinActiveChat=active.otherId;pinButton.textContent=dmPinnedPeers.has(active.otherId)?"📌 Unpin chat":"＋ Pin chat";$("dmThreadHeader").querySelector(".dm-thread-actions")?.append(pinButton);
  const box=$("directNotes"),near=box.scrollHeight-box.scrollTop-box.clientHeight<120;
  const threadQuery=dmMessageSearch.trim().toLowerCase();
  const threadMessages=active.messages.filter(m=>!threadQuery||[m.body||"",m.attachment_name||""].join(" ").toLowerCase().includes(threadQuery));
  box.innerHTML=threadMessages.map(m=>{
   const mine=m.sender_id===user.id,from=team.find(p=>p.user_id===m.sender_id)?.display_name||"CTR Member";
   const replied=m.reply_to_id?direct.find(x=>String(x.id)===String(m.reply_to_id)):null;
   return `<article class="dm-message ${mine?"mine":""}" data-dm-message="${m.id}"><div class="dm-message-person"><span class="dm-avatar dm-message-avatar">${directAvatar(from,m.sender_id)}</span><strong>${esc(from)}</strong></div>${replied?`<div class="dm-reply-quote"><strong>${esc(team.find(p=>p.user_id===replied.sender_id)?.display_name||"Message")}</strong><span>${esc(replied.body||replied.attachment_name||"Image")}</span></div>`:""}<div class="dm-message-body">${esc(m.body||"")}</div>${m.attachment_path?`<div class="dm-image-attachment"><img data-dm-attachment="${esc(m.attachment_path)}" alt="${esc(m.attachment_name||"Shared image")}" loading="lazy"><span>${esc(m.attachment_name||"Image attachment")}</span></div>`:""}<time>${esc(time(m.created_at))}${m.edited_at?" · edited":""}${mine?` <span class="dm-receipt-ticks ${m.read_at?"is-read":m.delivered_at?"is-delivered":"is-sent"}" title="${m.read_at?"Read":m.delivered_at?"Delivered":"Sent"}" aria-label="${m.read_at?"Read":m.delivered_at?"Delivered":"Sent"}">${m.delivered_at?"✓✓":"✓"}</span>`:""}</time><div class="dm-message-actions">${mine?`<button type="button" class="message-action" data-dm-edit="${m.id}">Edit</button>`:""}<button type="button" class="message-action" data-dm-reply="${m.id}">Reply</button>${mine||admin?`<button class="delete-note" data-ddelete="${m.id}">Delete</button>`:""}</div></article>`;
  }).join("")||'<div class="dm-empty-thread"><div class="dm-empty-mark">✉</div><strong>Start a private conversation</strong><span>Write a message below to begin chatting.</span></div>';
  box.querySelectorAll(".dm-message").forEach(card=>{const id=String(card.dataset.dmMessage),actions=card.querySelector(".dm-message-actions");if(!actions)return;const star=document.createElement("button");star.type="button";star.className="message-action dm-star-action"+(dmStars.has(id)?" is-starred":"");star.dataset.dmStar=id;star.textContent=dmStars.has(id)?"★ Starred":"☆ Star";actions.append(star);const reactions=document.createElement("div");reactions.className="dm-reaction-row";["👍","❤️","😂","😮","😢","🙏"].forEach(em=>{const matching=dmReactions.filter(r=>String(r.message_id)===id&&r.emoji===em),count=matching.length,reacted=matching.some(r=>r.user_id===user.id),names=matching.map(r=>team.find(p=>p.user_id===r.user_id)?.display_name||"Team member");const b=document.createElement("button");b.type="button";b.className="dm-reaction-btn"+(reacted?" reacted":"");b.dataset.dmReact=id;b.dataset.emoji=em;b.setAttribute("aria-pressed",String(reacted));b.title=count?names.join(", "):"React with "+em;b.textContent=em+" "+count;reactions.append(b)});card.append(reactions)});
  hydrateDirectAttachments(box);
  let lastDay="";
  [...box.querySelectorAll(".dm-message")].forEach((card,index)=>{
   const msg=threadMessages[index],label=dayLabel(msg.created_at);
   if(label!==lastDay){const divider=document.createElement("div");divider.className="dm-date-separator";divider.textContent=label;card.before(divider);lastDay=label}
   const copy=document.createElement("button");copy.type="button";copy.className="dm-copy-btn";copy.dataset.copyDm=msg.id;copy.textContent="Copy";card.append(copy);
  });
  if(dmUnreadDividerId){const unreadCard=box.querySelector(`[data-dm-message="${CSS.escape(dmUnreadDividerId)}"]`);if(unreadCard){const divider=document.createElement("div");divider.className="dm-unread-divider";divider.textContent="Unread messages";unreadCard.before(divider)}}
  if(directHasMore)box.insertAdjacentHTML("afterbegin",'<button type="button" class="older-page-btn direct-older-page" data-load-older-direct>Load older messages</button>');
  if(near)requestAnimationFrame(()=>box.scrollTop=box.scrollHeight);
  $("directInput").disabled=false;
  $("dmImageInput").disabled=false;
  $("directForm").querySelector('button[type="submit"]').disabled=false;
  $("dmComposeHint").textContent="Private conversation";
 }else{
  selectedDirectKey="";
  $("directRecipient").value="";
  $("dmThreadHeader").innerHTML='<div class="dm-empty-avatar">✉</div><div><strong>Direct messages</strong><small>Your private conversations</small></div>';
  $("directNotes").innerHTML='<div class="dm-empty-thread"><div class="dm-empty-mark">✉</div><strong>Your conversations</strong><span>Private messages with your team appear here</span></div>';
  $("directInput").disabled=true;
  $("dmImageInput").disabled=true;
  $("directForm").querySelector('button[type="submit"]').disabled=true;
  $("dmComposeHint").textContent="";
 }
 $("directView").querySelector(".dm-inbox")?.classList.toggle("mobile-thread-open",mobileThreadOpen&&!!active);
}
let directLoadSequence=0;
async function loadDirect(){
 const sequence=++directLoadSequence;
 const inbox=$("directInboxList");
 if(!team.length&&inbox)inbox.innerHTML='<div class="empty-state">Loading team contacts…</div>';
 try{
  const {data:people,error:peopleError}=await db.from("ctr_team_directory").select("user_id,email,display_name").order("display_name");
  if(sequence!==directLoadSequence)return;
  if(peopleError)throw new Error("Team contacts: "+peopleError.message);
  team=Array.isArray(people)?people.filter(p=>p&&p.user_id):[];
  await loadAvatarProfiles();
  if(isAdmin()){
   const logs=await fetchAllRows(()=>db.from("ctr_moderation_log").select("*").order("deleted_at",{ascending:false}).order("id",{ascending:false}));
   if(sequence!==directLoadSequence)return;
   $("moderationPanel")?.classList.remove("hidden");
   $("moderationLog").innerHTML=logs.map(x=>`<article class="note"><div class="note-top"><span class="note-author">${esc(x.deleted_by_email||"Admin")} · ${esc(x.table_name)}</span><span class="note-time">${esc(time(x.deleted_at))}</span></div><div class="note-body">${esc(x.original_body||"")}</div></article>`).join("")||'<div class="empty-state">No deletions recorded.</div>';
  }else $("moderationPanel")?.classList.add("hidden");
  const sel=$("directRecipient"),old=selectedDirectRecipient||sel.value,newSel=$("dmNewRecipient"),newOld=newSel.value;
  sel.innerHTML='<option value="">Choose a team member…</option>'+team.filter(p=>p.user_id!==user.id).map(p=>`<option value="${p.user_id}">${esc(p.display_name)}</option>`).join("");
  if(old&&team.some(p=>p.user_id===old)){sel.value=old;selectedDirectRecipient=old}else{selectedDirectRecipient="";sel.value=""}
  newSel.innerHTML='<option value="">＋ New message</option>'+team.filter(p=>p.user_id!==user.id).map(p=>`<option value="${p.user_id}">${esc(p.display_name)}</option>`).join("");
  if(newOld&&team.some(p=>p.user_id===newOld))newSel.value=newOld;
  const receiptCheck=await db.from("ctr_direct_messages").select("id,delivered_at,read_at,reply_to_id").limit(1);dmReceiptSchemaReady=!receiptCheck.error;
  let query=db.from("ctr_direct_messages").select("*").order("created_at",{ascending:false}).order("id",{ascending:false});
  if(!isAdmin())query=query.or("sender_id.eq."+user.id+",recipient_id.eq."+user.id);
  const first=await query.range(0,PAGE_SIZE-1);if(first.error)throw first.error;direct=(first.data||[]).filter(m=>m&&m.sender_id&&m.recipient_id).reverse();directOffset=first.data?.length||0;directHasMore=directOffset===PAGE_SIZE;dmStars=new Set();dmReactions=[];dmPinnedPeers=new Set();try{const [stars,reactions,pins]=await Promise.all([db.from("ctr_dm_message_stars").select("message_id").eq("user_id",user.id),db.from("ctr_dm_message_reactions").select("message_id,user_id,emoji"),db.from("ctr_dm_chat_pins").select("peer_id").eq("user_id",user.id)]);if(!stars.error)dmStars=new Set((stars.data||[]).map(x=>String(x.message_id)));if(!reactions.error)dmReactions=reactions.data||[];if(!pins.error)dmPinnedPeers=new Set((pins.data||[]).map(x=>String(x.peer_id)));}catch(metaError){console.warn("Chat enhancements need supabase-orbit-chat-enhancements.sql",metaError)}
  if(sequence!==directLoadSequence)return;
  if(dmReceiptSchemaReady){const received=direct.filter(m=>m.recipient_id===user.id&&!m.delivered_at).map(m=>m.id);if(received.length){const receipt=await db.rpc("ctr_mark_dm_delivered",{p_message_ids:received});if(!receipt.error){const now=new Date().toISOString();direct.forEach(m=>{if(received.includes(m.id))m.delivered_at=now})}}}
  renderDirect();renderPersonal();updateUnread();if(isAdmin())renderAgentDashboard();
  if(inbox)inbox.setAttribute("aria-busy","false");
 }catch(error){
  if(sequence!==directLoadSequence)return;
  console.error("CTR Direct Chat load failed",error);
  if(inbox){inbox.setAttribute("aria-busy","false");inbox.innerHTML='<div class="empty-state"><h3>Chats could not be loaded</h3><p>'+esc(error?.message||"Check your connection and refresh.")+'</p><button class="refresh-btn" type="button" data-direct-retry>Retry loading</button></div>';}
  status("Direct Chat error: "+(error?.message||"Please refresh and try again."));
 }
}

async function markDirectConversationRead(peer){if(!dmReceiptSchemaReady||!user||!peer)return;const ids=direct.filter(m=>m.sender_id===peer&&m.recipient_id===user.id&&!m.read_at).map(m=>m.id);if(!ids.length)return;const {error}=await db.rpc("ctr_mark_dm_read",{p_message_ids:ids});if(error){console.warn("Could not update DM read receipts",error);return}const now=new Date().toISOString();direct.forEach(m=>{if(ids.includes(m.id)){m.delivered_at=m.delivered_at||now;m.read_at=now}});if(selectedDirectRecipient===String(peer))renderDirect()}
async function loadOlderDirect(){if(!directHasMore||!user)return;const box=$("directNotes"),h=box.scrollHeight,t=box.scrollTop;let q=db.from("ctr_direct_messages").select("*").order("created_at",{ascending:false}).order("id",{ascending:false});if(!isAdmin())q=q.or("sender_id.eq."+user.id+",recipient_id.eq."+user.id);const {data,error}=await q.range(directOffset,directOffset+PAGE_SIZE-1);if(error){status("Could not load older messages: "+error.message);return}const page=data||[];directOffset+=page.length;directHasMore=page.length===PAGE_SIZE;direct=[...page.reverse(),...direct];renderDirect();box.scrollTop=box.scrollHeight-h+t}
async function loadOlderGroup(){if(!groupHasMore)return;const box=$("notes"),h=box.scrollHeight,t=box.scrollTop;try{await loadGroupPage(false);renderGroup();box.scrollTop=box.scrollHeight-h+t}catch(e){status("Could not load older group notes: "+e.message)}}
async function loadOlderPersonal(){if(!personalHasMore)return;try{await loadPersonalPage(false);renderPersonal()}catch(e){status("Could not load older personal notes: "+e.message)}}
async function loadAll(){
 await Promise.all([loadGroupPage(true),loadPersonalPage(true),loadFollowups()]);
 renderGroup(true);
 renderPersonal();
}
async function refreshMessages(){
 const btn=$("refreshData");btn.disabled=true;btn.classList.add("is-refreshing");btn.setAttribute("aria-label","Refreshing");
 try{await loadAll();await loadDirect();renderAgentDashboard();status("All records refreshed.")}
 catch(e){status("Refresh failed: "+e.message)}
 finally{btn.disabled=false;btn.classList.remove("is-refreshing");btn.setAttribute("aria-label","Refresh")}
}

function renderPersonal(){
 const rows=personal.filter(n=>!personalFilter||[n.body,team.find(t=>t.user_id===n.user_id)?.display_name||displayName(user.email)].join(" ").toLowerCase().includes(personalFilter));
 $("personalCount").textContent=rows.length;
 $("personalNotes").innerHTML=rows.length?rows.map(n=>{const owner=team.find(t=>t.user_id===n.user_id)?.display_name||(n.user_id===user.id?displayName(user.email):"CTR Member");return `<article class="note personal-note"><div class="note-top"><span class="note-author">${isAdmin()?esc(owner)+" · PERSONAL NOTE":"PRIVATE NOTE"}</span><span class="note-time">${esc(time(n.created_at))}${n.edited_at?" · edited":""}</span>${n.user_id===user.id||isSuperAdmin()?`<button class="message-action" data-pedit="${n.id}">Edit</button>`:""}${n.user_id===user.id||isSuperAdmin()? `<button class="delete-note" data-pdelete="${n.id}">${isSuperAdmin()&&n.user_id!==user.id?"Super Admin · Delete":"Delete"}</button>`:""}</div><div class="note-body">${esc(n.body)}</div></article>`}).join(""):'<div class="empty-state"><h3>No matching personal notes</h3><p>Try clearing your search.</p></div>';
 if(personalHasMore)$("personalNotes").insertAdjacentHTML("beforeend",'<button type="button" class="older-page-btn" data-load-older-personal>Load older personal notes</button>');
}
$("followupSearch")?.addEventListener("input",e=>{followupSearchFilter=e.target.value||"";renderFollowups()});
document.querySelectorAll("[data-follow-status]").forEach(b=>b.addEventListener("click",()=>{followupStatusFilter=b.dataset.followStatus;document.querySelectorAll("[data-follow-status]").forEach(x=>x.classList.toggle("active",x===b));renderFollowups()}));
$("followupDatePreset")?.addEventListener("change",e=>{followupDatePreset=e.target.value;$("followupCustomDates")?.classList.toggle("hidden",followupDatePreset!=="custom");renderFollowups()});
["followupDateFrom","followupDateTo"].forEach(id=>$(id)?.addEventListener("change",renderFollowups));
$("followupSort")?.addEventListener("change",e=>{followupSortOrder=e.target.value;renderFollowups()});
$("newFollowupBtn")?.addEventListener("click",()=>{const form=$("followupForm");form.classList.toggle("hidden");if(!form.classList.contains("hidden"))$("followupCustomer").focus();$("newFollowupBtn").textContent=form.classList.contains("hidden")?"＋ Create Follow-up":"− Close form";});
function showView(v){
 const admin=isAdmin();
 const teamLeadNav=$("teamLeadConsoleNav");if(teamLeadNav)teamLeadNav.classList.toggle("hidden",!admin);
 $("roleManagementPanel")?.classList.toggle("hidden",!isSuperAdmin());
 if(v==="dashboard"&&admin&&isSuperAdmin())loadRoleManagement();
 if(v==="dashboard"&&!admin){$("dashboardView")?.classList.add("hidden");$("adminSecurityPanel")?.classList.add("hidden");status("Team Lead Console is restricted to the workspace admin.");v="group";}
 $("appView").classList.toggle("direct-messages-active",v==="direct");
 $("groupView").classList.toggle("hidden",v!=="group");
 $("personalView").classList.toggle("hidden",v!=="personal");
 $("directView").classList.toggle("hidden",v!=="direct");
 $("followupsView").classList.toggle("hidden",v!=="followups");
 if(v==="followups")loadFollowups();
 $("dashboardView").classList.toggle("hidden",v!=="dashboard");$("adminSecurityPanel")?.classList.toggle("hidden",!isAdmin());if(v==="dashboard")renderAgentDashboard();
 document.querySelectorAll("[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===v));
 if(v==="direct"){mobileThreadOpen=false;$("directView").querySelector(".dm-inbox").classList.remove("mobile-thread-open");loadDirect();markSeen("direct")}if(v==="group")markSeen("group");
}
function notificationPermission(){return ("Notification" in window)?Notification.permission:"unsupported"}
function updateNotificationButton(){
 const b=$("enableNotifications");if(!b)return;
 const p=notificationPermission();
 const label=p==="granted"?"Alerts on":p==="denied"?"Alerts blocked":p==="unsupported"?"Alerts unavailable":"Alerts";
 b.title=p==="granted"?"Browser notifications are enabled":p==="denied"?"Allow notifications for this site in browser settings":"Enable new-message browser notifications";
 b.setAttribute("aria-label",label);
 b.classList.toggle("notifications-on",p==="granted");
 b.classList.toggle("notifications-blocked",p==="denied");
}
function sendMessageNotification(kind,row){
 if(!row||!user||notificationPermission()!=="granted")return;
 if(kind==="group"&&row.user_id===user.id)return;
 if(kind==="direct"&&row.recipient_id!==user.id)return;
 const activeView=kind==="group"?"groupView":"directView";
 if(!document.hidden&&!$(activeView).classList.contains("hidden"))return;
 const sender=kind==="group"?displayName(row.author_email):(team.find(x=>x.user_id===row.sender_id)?.display_name||"CTR Member");
 const raw=String(row.body||"").replace(/\s+/g," ").trim();
 const body=raw.length>130?raw.slice(0,127)+"…":raw;
 try{
  const note=new Notification(kind==="group"?"CTR · Notes":"CTR · Direct Message",{body:sender+": "+body,tag:"ctr-"+kind+"-"+row.id,renotify:false});
  note.onclick=()=>{window.focus();showView(kind==="group"?"group":"direct");note.close()};
 }catch(e){console.warn("CTR notification unavailable",e)}
}
async function enableNotifications(){
 if(!("Notification" in window)){status("This browser does not support notifications.");updateNotificationButton();return}
 if(Notification.permission==="granted"){status("New-message notifications are already enabled.");updateNotificationButton();return}
 if(Notification.permission==="denied"){status("Notifications are blocked. Allow them from this site's browser settings.");updateNotificationButton();return}
 const p=await Notification.requestPermission();updateNotificationButton();
 status(p==="granted"?"New-message notifications enabled.":"Notification permission was not granted.");
}
function renderNotificationCentre(){
 const list=$("unreadFocusList");
 const badge=$("notificationBadge");
 if(badge){badge.textContent=notificationUnread>99?"99+":String(notificationUnread);badge.classList.toggle("hidden",!notificationUnread)}
 const trigger=$("toggleNotificationPanel");
 if(trigger){trigger.classList.toggle("has-unread",!!notificationUnread);trigger.setAttribute("aria-label",notificationUnread?"Show "+notificationUnread+" unread notifications":"Open notification center")}
 if(list)list.innerHTML=notifications.length?notifications.map(n=>'<button type="button" class="unread-focus-item '+(n.read_at?"is-read":"is-unread")+'" data-notification-id="'+esc(n.id)+'"><span class="unread-focus-dot"></span><span><strong>'+esc(n.title||"New update")+'</strong><small>'+esc(n.body||"You have a new update.")+'</small><time>'+esc(time(n.created_at))+'</time></span><b>'+(n.read_at?"Open ↗":"Mark read ↗")+'</b></button>').join(""):'<div class="unread-focus-empty"><strong>You’re all caught up</strong><span>No notifications yet.</span></div>';

}
async function loadNotifications(){
 if(!user)return;if(notificationLoading){notificationRefreshPending=true;return}notificationLoading=true;notificationRefreshPending=false;
 try{const [list,count]=await Promise.all([db.from("ctr_notifications").select("*").eq("recipient_id",user.id).order("created_at",{ascending:false}).limit(100),db.from("ctr_notifications").select("id",{count:"exact",head:true}).eq("recipient_id",user.id).is("read_at",null)]);if(list.error)throw list.error;if(count.error)throw count.error;notifications=list.data||[];notificationUnread=count.count||0;renderNotificationCentre()}
 catch(e){const list=$("notificationList");if(list)list.innerHTML='<div class="empty-state">Notifications unavailable. '+esc(e.message)+'</div>';console.warn("CTR notification centre unavailable",e)}
 finally{notificationLoading=false;if(notificationRefreshPending){notificationRefreshPending=false;queueMicrotask(()=>loadNotifications())}}
}
async function markAllNotificationsRead(){
 if(!user||!notificationUnread)return;
 const {error}=await db.from("ctr_notifications").update({read_at:new Date().toISOString()}).eq("recipient_id",user.id).is("read_at",null);
 if(error){status("Could not mark notifications read: "+error.message);return}
 notifications=notifications.map(n=>({...n,read_at:n.read_at||new Date().toISOString()}));notificationUnread=0;renderNotificationCentre();
}
async function openNotification(item){
 if(!item)return;
 if(!item.read_at){const readAt=new Date().toISOString();const {error}=await db.from("ctr_notifications").update({read_at:readAt}).eq("id",item.id).eq("recipient_id",user.id).is("read_at",null);if(error){status("Could not mark message as read: "+error.message);return}item.read_at=readAt;notificationUnread=Math.max(0,notificationUnread-1);renderNotificationCentre()}
 if(item.kind==="direct"&&item.actor_id){await loadDirect();openDirectConversation(item.actor_id);showView("direct")}
 else if(item.kind==="followup"){showView("followups")}
 else{showView("group");if(item.reference_id){const card=document.querySelector('[data-note-id="'+CSS.escape(item.reference_id)+'"]');card?.scrollIntoView({behavior:"smooth",block:"center"})}}
}
async function exportAllCrmData(){
 if(!isSuperAdmin()){status("Only Super Admin can export CRM data.");return}
 const button=$("exportCrmData");button.disabled=true;button.textContent="Preparing export…";
 try{
  const [g,p,d,f]=await Promise.all([
   fetchAllRows(()=>db.from("ctr_group_notes").select("*").order("created_at",{ascending:true})),
   fetchAllRows(()=>db.from("ctr_personal_notes").select("*").order("created_at",{ascending:true})),
   fetchAllRows(()=>db.from("ctr_direct_messages").select("*").order("created_at",{ascending:true})),
   fetchAllRows(()=>db.from("ctr_followups").select("*").order("callback_at",{ascending:true}))
  ]);
  const rows=[...g.map(x=>({record_type:"group_note",...x})),...p.map(x=>({record_type:"personal_note",...x})),...d.map(x=>({record_type:"direct_message",...x})),...f.map(x=>({record_type:"followup",...x}))];
  downloadCsv("CTR-admin-export-"+new Date().toISOString().slice(0,10)+".csv",rows);
  status("Admin export prepared: "+rows.length+" CRM records.");
 }catch(e){status("Export failed. Check Admin database permissions: "+e.message)}
 finally{button.disabled=false;button.textContent="Export CRM data (Admin)"}
}

function realtime(){
 if(channel)db.removeChannel(channel);
 channel=db.channel("ctr-live-"+user.id)
 .on("postgres_changes",{event:"*",schema:"public",table:"ctr_group_notes"},async(payload)=>{if(payload.eventType==="INSERT")sendMessageNotification("group",payload.new);adminAuditData=null;try{await loadGroupPage(true);renderGroup();renderAgentDashboard()}catch(e){status("Group history refresh failed: "+e.message)}})

 .on("postgres_changes",{event:"*",schema:"public",table:"ctr_personal_notes"},async()=>{adminAuditData=null;try{await loadPersonalPage(true);renderPersonal();renderAgentDashboard()}catch(e){status("Personal notes refresh failed: "+e.message)}})
 .on("postgres_changes",{event:"*",schema:"public",table:"ctr_direct_messages"},async(payload)=>{adminAuditData=null;if(payload.eventType==="INSERT")sendMessageNotification("direct",payload.new);await loadDirect()})
 .on("postgres_changes",{event:"*",schema:"public",table:"ctr_user_avatars"},async()=>{try{await loadAvatarProfiles();renderDirect();renderAccountAvatars()}catch{}})
 .on("postgres_changes",{event:"*",schema:"public",table:"ctr_followups"},async()=>{adminAuditData=null;await loadFollowups();if(isAdmin()&&adminAuditAgentId)renderAdminChatExplorer()})
 .on("postgres_changes",{event:"INSERT",schema:"public",table:"ctr_notifications",filter:"recipient_id=eq."+user.id},async(payload)=>{const exists=notifications.some(n=>n.id===payload.new.id);notifications=[payload.new,...notifications.filter(n=>n.id!==payload.new.id)].slice(0,50);if(!exists&&!payload.new.read_at)notificationUnread++;renderNotificationCentre();await loadNotifications()})
 .on("postgres_changes",{event:"UPDATE",schema:"public",table:"ctr_notifications",filter:"recipient_id=eq."+user.id},loadNotifications)
 .subscribe(s=>{if(s==="SUBSCRIBED")status("Live sync connected · group updates appear automatically.");if(s==="CHANNEL_ERROR"||s==="TIMED_OUT")status("Live sync interrupted. Refresh to reconnect.")});
}
function currentDmPresence(){
 const state=presenceChannel?.presenceState?.()||{},now=Date.now();
 onlineUserIds=new Set(Object.keys(state).filter(id=>id!==user.id));
 typingUserIds=new Set();
 Object.entries(state).forEach(([id,entries])=>{
  if(id===user.id)return;
  const meta=Array.isArray(entries)?entries[entries.length-1]:entries;
  if(meta?.typing_to===user.id&&meta?.typing===true&&now-Date.parse(meta.typing_at||0)<6500)typingUserIds.add(id);
 });
}
async function publishDmPresence(typing=false){
 if(!presenceChannel||!user)return;
 try{await presenceChannel.track({user_id:user.id,display_name:displayName(user.email),online_at:new Date().toISOString(),typing:!!typing&&!!selectedDirectRecipient,typing_to:typing?selectedDirectRecipient:null,typing_at:new Date().toISOString()})}catch(error){console.warn("Typing presence update failed",error)}
}
function updateDmTyping(){
 if(!selectedDirectRecipient||!presenceChannel)return;
 publishDmPresence(true);
 clearTimeout(dmTypingTimeout);
 dmTypingTimeout=setTimeout(()=>publishDmPresence(false),1800);
}
function stopDmTyping(){clearTimeout(dmTypingTimeout);dmTypingTimeout=null;publishDmPresence(false)}
function setupPresence(){
 if(presenceChannel)db.removeChannel(presenceChannel);
 onlineUserIds=new Set();typingUserIds=new Set();
 presenceChannel=db.channel("ctr-presence",{config:{presence:{key:user.id}}})
 .on("presence",{event:"sync"},()=>{currentDmPresence();renderDirect()})
 .on("presence",{event:"join"},()=>{currentDmPresence();renderDirect()})
 .on("presence",{event:"leave"},()=>{currentDmPresence();renderDirect()})
 .subscribe(async state=>{if(state==="SUBSCRIBED"){await publishDmPresence(false);currentDmPresence();renderDirect()}});
}
function timeoutTask(promise,ms,label){return Promise.race([promise,new Promise((_,reject)=>setTimeout(()=>reject(new Error(label+" timed out. Check your connection and retry.")),ms))])}
async function enter(u){
 user=u;currentRole="agent";
 // Switch away from the sign-in screen immediately after session validation.
 $("authView").classList.add("hidden");$("appView").classList.remove("hidden");
 const verifiedRole=await timeoutTask(loadMyRole(),10000,"Role verification").catch(error=>{console.error("Role verification timed out",error);return null});
 currentRole=verifiedRole||"agent";
 if(!verifiedRole)status("Role verification unavailable. Admin privileges are disabled for this session. Sign out and retry once your connection is stable.");
 setupAccountSettings();
 const themeMigrationKey="ctr_theme_magnetic_red_v1_"+u.id;
 let savedTheme="dark";
 try{
  if(!localStorage.getItem(themeMigrationKey)){
   localStorage.setItem(themeMigrationKey,"1");
   localStorage.setItem("ctr_theme_"+u.id,"dark");
   localStorage.setItem("ctr_theme_preference","dark");
  }else{
   savedTheme=localStorage.getItem("ctr_theme_"+u.id)||localStorage.getItem("ctr_theme_preference")||"dark";
  }
 }catch{}
 setTheme(savedTheme);
 $("exportCrmData")?.classList.toggle("hidden",!isSuperAdmin());$("securityExportCrm")?.closest("article")?.classList.toggle("hidden",!isSuperAdmin());
 const name=displayName(u.email);$("userEmail").textContent=name;updateNotificationButton();
 try{await timeoutTask(loadAvatarProfiles(),12000,"Avatar profile");const chosen=avatarFor(u.id);avatarGateActive=!chosen;const modal=$("accountSettingsModal");if(avatarGateActive){modal.classList.remove("hidden");modal.querySelector(".account-settings-close").hidden=true;$("accountSettingsTitle").textContent="Choose your avatar to continue";$("avatarGateMessage").textContent="Avatar selection is mandatory. Each avatar is unique, and you can change it anytime with no limit.";renderAccountAvatars();status("Select an avatar before entering the workspace.");}else{modal.classList.add("hidden");modal.querySelector(".account-settings-close").hidden=false;$("accountSettingsTitle").textContent="Your chat avatar";$("avatarGateMessage").textContent="Each avatar can belong to only one team member. You can change your avatar anytime, with no change limit.";}await timeoutTask(loadAll(),18000,"Initial records");realtime();setupPresence();await Promise.all([timeoutTask(loadDirect(),18000,"Chats"),timeoutTask(loadNotifications(),12000,"Notifications")]);showView("group")}catch(e){status("Database load issue: "+(e.message||"Unable to load records.")+" — tap Refresh to retry.")}
}
async function ensureSupabaseLibrary(){
 if(window.supabase?.createClient)return true;
 const sources=[
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.1/dist/umd/supabase.js",
  "https://unpkg.com/@supabase/supabase-js@2.49.1/dist/umd/supabase.js"
 ];
 for(let index=0;index<sources.length;index++){
  const src=sources[index];
  status("Loading secure sign-in service ("+(index+1)+"/"+sources.length+")…",true);
  try{
   await new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    let settled=false;
    const finish=(fn,value)=>{if(settled)return;settled=true;clearTimeout(timer);script.onload=null;script.onerror=null;if(!window.supabase?.createClient)script.remove();fn(value)};
    const timer=setTimeout(()=>finish(reject,new Error("The sign-in library took too long to load.")),9000);
    script.src=src;
    script.async=true;
    script.crossOrigin="anonymous";
    script.onload=()=>window.supabase?.createClient?finish(resolve):finish(reject,new Error("The sign-in library loaded but its client was unavailable."));
    script.onerror=()=>finish(reject,new Error("Could not reach the sign-in library CDN."));
    document.head.appendChild(script);
   });
   if(window.supabase?.createClient)return true;
  }catch(err){console.warn("Supabase CDN failed",src,err)}
 }
 return false;
}
let authBootPromise=null;
async function sessionIsActive(){
 const {data,error}=await db.rpc("ctr_session_is_active");
 if(error){
  console.error("Workspace session validation RPC failed",error);
  throw new Error(error.message||"The workspace session validation could not be completed.");
 }
 return data===true;
}
async function verifySessionOrExplain(){
 try{
  const active=await sessionIsActive();
  if(active)return true;
  await db.auth.signOut({scope:"local"});
  status("Your sign-in session is not active in the workspace. Please sign in again. If this repeats, ask the workspace admin to verify the Supabase session setup.",true);
  return false;
 }catch(error){
  await db.auth.signOut({scope:"local"});
  status("Login blocked by workspace security validation: "+(error?.message||"Unknown session validation error")+". Please share this exact message with the workspace admin.",true);
  return false;
 }
}
async function boot(){
 status("Connecting to sign-in service…",true);$("authRetry")?.classList.add("hidden");
 if(!await ensureSupabaseLibrary()){status("Could not connect to the sign-in service. Check internet and tap Retry connection.",true);$("authRetry")?.classList.remove("hidden");return}
 if(!db)db=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
 const {data,error}=await db.auth.getSession();if(error){status("Session error: "+error.message,true);$("authRetry")?.classList.remove("hidden");return}
 if(!authListenerReady){
  authListenerReady=true;
  db.auth.onAuthStateChange((_e,s)=>{setTimeout(async()=>{if(s?.user){if(await verifySessionOrExplain()){if(!user||user.id!==s.user.id)await enter(s.user)}}else{user=null;enteredUserId="";avatarGateActive=false;$("appView").classList.add("hidden");$("authView").classList.remove("hidden")}},0)});
 }
 if(data.session){if(await verifySessionOrExplain())await enter(data.session.user)}
}
let authListenerReady=false,enteredUserId="";
async function connectAuth(){
 if(db&&authListenerReady)return true;
 if(!authBootPromise)authBootPromise=boot().finally(()=>{authBootPromise=null});
 await authBootPromise;
 return !!db;
}
$("authForm").addEventListener("submit",async e=>{
 e.preventDefault();
 if(!db){
  $("authSubmit").disabled=true;status("Connecting to sign-in service…",true);
  try{await connectAuth()}catch(err){console.error("Sign-in connection failed",err)}
  if(!db){$("authSubmit").disabled=false;status("Could not connect to sign-in service. Check internet and tap Retry connection.",true);$("authRetry")?.classList.remove("hidden");return}
 }
 const email=$("email").value.trim().toLowerCase(),password=$("password").value;
 $("authSubmit").disabled=true;status("Signing in…",true);
 try{const r=await db.auth.signInWithPassword({email,password});if(r.error)status("Sign-in failed: "+r.error.message,true);else if(r.data.user)status("Signed in. Loading your workspace…",true)}
 catch(err){status("Sign-in error: "+(err.message||"Please try again."),true)}
 finally{$("authSubmit").disabled=false}
});
$("authRetry")?.addEventListener("click",()=>connectAuth().catch(err=>{console.error("CTR retry failed",err);status("Connection failed: "+(err?.message||"Please try again."),true)}));
$("forgotPassword").onclick=async()=>{if(!db){status("Connecting to sign-in service…",true);try{await connectAuth()}catch(err){status("Could not connect to sign-in service: "+(err?.message||"Please try again."),true);return}}if(!db){status("Could not connect to sign-in service. Please retry.",true);$("authRetry")?.classList.remove("hidden");return}const email=$("email").value.trim().toLowerCase();if(!email){status("Enter your registered email address first.",true);$("email").focus();return}const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:"https://nottybuddy.github.io/Orbit/"});status(error?error.message:"If this email belongs to a CTR account, a password reset link will be sent.",true)};
document.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>showView(b.dataset.view));
$("refreshData").onclick=refreshMessages;
$("enableNotifications")?.addEventListener("click",enableNotifications);
$("toggleNotificationPanel")?.addEventListener("click",async()=>{if(!notifications.length)await loadNotifications();$("unreadFocusOverlay")?.classList.remove("hidden");renderNotificationCentre()});
$("unreadFocusList")?.addEventListener("click",e=>{const row=e.target.closest("[data-notification-id]");if(row){const item=notifications.find(n=>n.id===row.dataset.notificationId);openNotification(item)}});
$("closeNotificationCentre")?.addEventListener("click",()=>$("unreadFocusOverlay")?.classList.add("hidden"));
$("markAllNotificationsRead")?.addEventListener("click",markAllNotificationsRead);
$("unreadFocusOverlay")?.addEventListener("click",e=>{if(e.target.id==="unreadFocusOverlay")e.target.classList.add("hidden")});

$("exportCrmData")?.addEventListener("click",()=>{if(isSuperAdmin()&&confirm("Export all CRM records, including personal notes, direct messages and customer contact details, to a CSV file on this device? Keep the file private."))exportAllCrmData()});
$("securityExportCrm")?.addEventListener("click",()=>{if(isSuperAdmin()&&confirm("Export all CRM records, including private notes and direct messages, to a CSV file on this device? Keep it secure."))exportAllCrmData()});
$("roleManagementList")?.addEventListener("click",async e=>{
 if(!isSuperAdmin())return;
 const remove=e.target.closest("[data-member-remove]");
 if(remove){
  const target=remove.dataset.memberRemove,email=remove.dataset.memberEmail;
  if(!confirm("Remove "+email+" from Orbit workspace access? Existing chats, notes and follow-up records will be retained."))return;
  remove.disabled=true;
  const {data,error}=await db.functions.invoke("ctr-manage-member",{body:{action:"remove",user_id:target}});
  if(error||data?.error){status("Member removal failed: "+(error?.message||data.error));remove.disabled=false;return}
  team=team.filter(p=>p.user_id!==target);if(adminAuditAgentId===target){adminAuditAgentId="";adminAuditData=null}status("Member access removed. Existing records were retained.");await loadRoleManagement();await renderAgentDashboard();return;
 }
 const b=e.target.closest("[data-role-toggle]");if(!b)return;
 const target=b.dataset.roleToggle,next=b.dataset.currentRole==="admin"?"agent":"admin";
 if(!confirm("Change this member's role to "+(next==="admin"?"Admin":"Agent")+"?"))return;
 b.disabled=true;
 const {error}=await db.rpc("ctr_set_member_role",{p_user_id:target,p_role:next});
 if(error){status("Role update failed: "+error.message);b.disabled=false;return}
 status("Workspace role updated successfully.");await loadRoleManagement();await loadDirect();
});
$("memberCreateForm")?.addEventListener("submit",async e=>{
 e.preventDefault();if(!isSuperAdmin())return;
 const form=e.currentTarget,button=form.querySelector('button[type="submit"]');
 const display_name=$("memberDisplayName").value.trim(),email=$("memberEmail").value.trim().toLowerCase(),role=$("memberRole").value;
 if(!display_name||!email)return;
 button.disabled=true;button.textContent="Creating…";
 const {data,error}=await db.functions.invoke("ctr-manage-member",{body:{action:"invite",display_name,email,role}});
 button.disabled=false;button.textContent="＋ Create member";
 if(error||data?.error){status("Member creation failed: "+(error?.message||data.error));return}
 form.reset();status(data?.invited?"Invitation sent to "+email:email+" added to workspace.");await loadRoleManagement();await loadDirect();await renderAgentDashboard();
});
$("verifySessionNow")?.addEventListener("click",async()=>{if(!isAdmin())return;const b=$("verifySessionNow");b.disabled=true;b.textContent="Checking…";try{const active=await sessionIsActive();status(active?"Security check passed: this session is active.":"Session is not active. Please sign in again.");if(!active)await db.auth.signOut({scope:"local"})}catch(err){status("Session verification failed: "+(err.message||"Unknown error"))}finally{b.disabled=false;b.textContent="Verify current session"}});
$("directRecipient").onchange=()=>{selectedDirectRecipient=$("directRecipient").value||"";selectedDirectKey=selectedDirectRecipient?directPairKey(user.id,selectedDirectRecipient):"";renderDirect()};
$("dmNewRecipient").addEventListener("change",e=>{const id=e.target.value;if(!id)return;openDirectConversation(id);$("directInput").focus()});
$("dmThreadHeader").addEventListener("input",e=>{if(e.target.id!=="dmThreadSearch")return;dmMessageSearch=e.target.value||"";const q=dmMessageSearch.trim().toLowerCase();$("directNotes").querySelectorAll(".dm-message").forEach(card=>{const hay=(card.querySelector(".dm-message-body")?.textContent||"")+" "+(card.querySelector(".dm-image-attachment")?.textContent||"");card.hidden=!!q&&!hay.toLowerCase().includes(q)});});
$("dmThreadHeader").addEventListener("click",async e=>{const pin=e.target.closest("[data-pin-active-chat]");if(pin){const peer=String(pin.dataset.pinActiveChat),was=dmPinnedPeers.has(peer);pin.disabled=true;const result=was?await db.from("ctr_dm_chat_pins").delete().eq("user_id",user.id).eq("peer_id",peer):await db.from("ctr_dm_chat_pins").insert({user_id:user.id,peer_id:peer});pin.disabled=false;if(result.error){status("Pin chats require the Orbit chat SQL migration: "+result.error.message);return}if(was)dmPinnedPeers.delete(peer);else dmPinnedPeers.add(peer);renderDirect();return}if(e.target.closest("[data-dm-header-search]")){const search=$("dmThreadSearch");if(search){search.classList.toggle("hidden");if(!search.classList.contains("hidden")){search.focus();search.select()}else{dmMessageSearch="";renderDirect()}}return}if(window.matchMedia("(max-width:760px)").matches){mobileThreadOpen=false;$("directView").querySelector(".dm-inbox").classList.remove("mobile-thread-open")}});
 $("dmNewChatBtn")?.addEventListener("click",()=>{const picker=$("dmNewRecipient");if(!picker)return;try{if(typeof picker.showPicker==="function")picker.showPicker();else{picker.focus();picker.click()}}catch{picker.focus();picker.click()}});
document.querySelectorAll("[data-dm-filter]").forEach(b=>b.addEventListener("click",()=>{directInboxFilter=b.dataset.dmFilter;document.querySelectorAll("[data-dm-filter]").forEach(x=>x.classList.toggle("active",x===b));renderDirect()}));
 document.addEventListener("click",e=>{
 const t=e.target instanceof Element?e.target:null;if(!t)return;
 const agent=t.closest("[data-audit-agent]");if(agent){adminAuditAgentId=agent.dataset.auditAgent;adminAuditPairKey="";adminAuditCategory="";adminAuditSearch="";adminAuditDate="";adminAuditData=null;$("auditBackButton")?.removeAttribute("hidden");renderAgentDashboard();return}const auditBack=t.closest("[data-audit-back]");if(auditBack){adminAuditAgentId="";adminAuditCategory="";adminAuditData=null;$("auditBackButton")?.setAttribute("hidden","");renderAgentDashboard();return}
 if(t.closest("[data-audit-retry]")){adminAuditData=null;adminAuditLoadingAgentId="";renderAdminChatExplorer();return}
 if(t.closest("[data-audit-back-agents]")){adminAuditAgentId="";adminAuditPairKey="";adminAuditCategory="";adminAuditData=null;adminAuditLoadingAgentId="";renderAgentDashboard();return}
 const category=t.closest("[data-audit-category]");if(category){adminAuditCategory=category.dataset.auditCategory;adminAuditSearch="";adminAuditDate="";renderAdminChatExplorer();return}
 if(t.closest("[data-audit-category-back]")){adminAuditCategory="";adminAuditSearch="";adminAuditDate="";renderAdminChatExplorer();return}
 if(t.closest("[data-audit-back-list]")){adminAuditPairKey="";renderAdminChatExplorer();return}
 const pair=t.closest("[data-audit-pair]");if(pair){adminAuditPairKey=pair.dataset.auditPair;renderAdminChatExplorer()}
});
document.addEventListener("input",e=>{if(e.target?.id==="agentDirectorySearch"){const q=e.target.value.trim().toLowerCase();let visible=0;document.querySelectorAll("#agentDashboard .agent-directory-row").forEach(row=>{const match=!q||row.dataset.agentName.includes(q);row.hidden=!match;if(match)visible++});const count=$("agentDirectoryCount");if(count)count.textContent=visible+" "+(visible===1?"agent":"agents");return}if(e.target?.id==="agentChatAuditSearch"){adminAuditSearch=e.target.value;const pos=e.target.selectionStart;renderAdminChatExplorer();const input=$("agentChatAuditSearch");input?.focus();input?.setSelectionRange(pos,pos)}});
document.addEventListener("change",e=>{if(e.target?.id==="agentAuditDatePreset"){adminAuditDatePreset=e.target.value;renderAdminChatExplorer()}if(e.target?.id==="agentAuditSort"){adminAuditSort=e.target.value;renderAdminChatExplorer()}if(e.target?.id==="agentAuditFrom"){adminAuditFrom=e.target.value;renderAdminChatExplorer()}if(e.target?.id==="agentAuditTo"){adminAuditTo=e.target.value;renderAdminChatExplorer()}});

$("dashboardFrom")?.addEventListener("change",e=>{dashboardFrom=e.target.value||"";if(dashboardTo&&dashboardFrom>dashboardTo){dashboardTo="";$("dashboardTo").value=""}renderAgentDashboard()});
$("dashboardTo")?.addEventListener("change",e=>{dashboardTo=e.target.value||"";if(dashboardFrom&&dashboardTo<dashboardFrom){dashboardFrom="";$("dashboardFrom").value=""}renderAgentDashboard()});
$("dashboardReset")?.addEventListener("click",()=>{dashboardFrom=dashboardTo="";$("dashboardFrom").value="";$("dashboardTo").value="";renderAgentDashboard()});
$("globalSearch")?.addEventListener("input",e=>globalSearch(e.target.value));
$("groupSearch").oninput=e=>{groupFilter=e.target.value.toLowerCase().trim();renderGroup()};$("groupDate").onchange=e=>{dateFilter=e.target.value;renderGroup()};$("personalSearch").oninput=e=>{personalFilter=e.target.value.toLowerCase().trim();renderPersonal()};$("directSearch").oninput=e=>{directFilter=e.target.value||"";renderDirect()};$("clearFilters").onclick=()=>{$("groupSearch").value="";$("groupDate").value="";groupFilter=dateFilter="";renderGroup()};
let pendingDmImageUrl=null;function setPendingDmImage(file){if(!file)return;if(!/^image\/(jpeg|png|webp|gif)$/i.test(file.type)){status("Choose a JPG, PNG, WEBP or GIF image.");return}if(file.size>8*1024*1024){status("Image must be 8 MB or smaller.");return}if(pendingDmImageUrl)URL.revokeObjectURL(pendingDmImageUrl);pendingDmImage=file;pendingDmImageUrl=URL.createObjectURL(file);$("dmImagePreview").innerHTML=`<img src="${pendingDmImageUrl}" alt="Image to send"><span>${esc(file.name||"Pasted image")} · ${(file.size/1024/1024).toFixed(1)} MB</span><button type="button" id="dmImageRemove" aria-label="Remove selected image">×</button>`;$("dmImagePreview").classList.remove("hidden");status("Image ready to send. Press Send to share it.")};
$("dmImageInput").onchange=e=>{setPendingDmImage(e.target.files?.[0]);e.target.value=""};
async function imageFromClipboard(clipboard){
 let file=[...(clipboard?.files||[])].find(f=>/^image\//i.test(f.type));
 if(!file){const item=[...(clipboard?.items||[])].find(i=>i.kind==="file"&&/^image\//i.test(i.type));file=item?.getAsFile()||null}
 if(file)return file;
 try{
  if(navigator.clipboard&&navigator.clipboard.read){
   const entries=await navigator.clipboard.read();
   for(const entry of entries){
    for(const type of entry.types){
     if(/^image\//i.test(type)){
      const blob=await entry.getType(type);
      return new File([blob],"pasted-image-"+Date.now()+"."+(type.split("/")[1]||"png").replace("jpeg","jpg"),{type});
     }
    }
   }
  }
 }catch(error){}
 return null;
}
document.addEventListener("paste",async e=>{
 const input=$("directInput"),view=$("directView"),target=e.target;
 const inDirectChat=view&&!view.classList.contains("hidden")&&!!selectedDirectRecipient;
 const pasteTarget=target===input||target.closest?.("#directNotes")||target.closest?.(".dm-compose-wrap")||target===view||target===document.body||target===document.documentElement;
 if(!inDirectChat||input.disabled||(!pasteTarget&&document.activeElement!==input))return;
 const file=await imageFromClipboard(e.clipboardData);
 if(!file)return;
 e.preventDefault();e.stopPropagation();
 setPendingDmImage(file);
},true);
$("dmReplyPreview")?.addEventListener("click",e=>{if(e.target.id==="dmCancelReply"){dmReplyTargetId=null;renderDmReplyPreview()}});
$("dmImagePreview").onclick=e=>{if(e.target.closest("#dmImageRemove")){pendingDmImage=null;$("dmImageInput").value="";$("dmImagePreview").classList.add("hidden");$("dmImagePreview").innerHTML=""}};
let pendingDmImage=null;
$("directForm").onsubmit=async e=>{
 e.preventDefault();
 const body=$("directInput").value.trim(),image=pendingDmImage;
 const recipient=selectedDirectRecipient||$("directRecipient").value||(team.find(p=>directPairKey(user.id,p.user_id)===selectedDirectKey)?.user_id)||"";
 if(!user||!recipient||recipient===user.id){status("Open a team member chat before sending.");return}
 if(!body&&!image)return;
 const send=$("directForm").querySelector('button[type="submit"]');
 const imageBtn=$("dmImageButton");
 send.disabled=true;if(imageBtn)imageBtn.classList.add("is-uploading");
 let attachmentPath=null;
 try{
  if(image){
   const ext=(image.name.split(".").pop()||"img").toLowerCase().replace(/[^a-z0-9]/g,"")||"img";
   attachmentPath=`${user.id}/${recipient}/${crypto.randomUUID()}.${ext}`;
   const {error:uploadError}=await db.storage.from("orbit-dm-images").upload(attachmentPath,image,{contentType:image.type,upsert:false});
   if(uploadError)throw uploadError;
  }
  const replyId=dmReplyTargetId&&dmReceiptSchemaReady?dmReplyTargetId:null;
  const messagePayload={sender_id:user.id,recipient_id:recipient,sender_email:user.email,body,attachment_path:attachmentPath,attachment_name:image?.name||null,attachment_type:image?.type||null,attachment_size:image?.size||null};if(replyId)messagePayload.reply_to_id=replyId;
  const {error}=await db.from("ctr_direct_messages").insert(messagePayload);
  if(error){if(attachmentPath)await db.storage.from("orbit-dm-images").remove([attachmentPath]);status("Message could not be sent: "+error.message);return}
  $("directInput").value="";dmReplyTargetId=null;renderDmReplyPreview();autoGrowDirectInput();try{localStorage.removeItem(directDraftKey(recipient))}catch(error){}pendingDmImage=null;if(pendingDmImageUrl)URL.revokeObjectURL(pendingDmImageUrl);pendingDmImageUrl=null;$("dmImageInput").value="";$("dmImagePreview").classList.add("hidden");$("dmImagePreview").innerHTML="";
  selectedDirectRecipient=String(recipient);
  selectedDirectKey=directPairKey(user.id,recipient);
  $("directRecipient").value=recipient;
  await loadDirect();
  if(selectedDirectRecipient===String(recipient))renderDirect();
  markSeen("direct");
  status("Message sent.");
 }catch(err){status("Message failed: "+(err?.message||"Please try again."))}
 finally{send.disabled=false;if(imageBtn)imageBtn.classList.remove("is-uploading")}
};
let dmImageContextMenuAt=0; $("directNotes").addEventListener("contextmenu",e=>{if(e.target.closest(".dm-image-attachment img"))dmImageContextMenuAt=Date.now()}); $("directNotes").addEventListener("click",e=>{const image=e.target.closest(".dm-image-attachment img");if(image?.src){if(Date.now()-dmImageContextMenuAt<1200)return;openDmImage(image.src,image.alt);return}if(e.target.closest("[data-load-older-direct]")){loadOlderDirect();return}});
$("notes").addEventListener("click",e=>{if(e.target.closest("[data-load-older-group]"))loadOlderGroup()});
$("personalNotes").addEventListener("click",e=>{if(e.target.closest("[data-load-older-personal]"))loadOlderPersonal()});
$("directNotes").addEventListener("click",async e=>{const star=e.target.closest("[data-dm-star]");if(star){const id=String(star.dataset.dmStar),was=dmStars.has(id);star.disabled=true;const result=was?await db.from("ctr_dm_message_stars").delete().eq("message_id",id).eq("user_id",user.id):await db.from("ctr_dm_message_stars").insert({message_id:id,user_id:user.id});star.disabled=false;if(result.error){status("Star feature requires the Orbit chat SQL migration: "+result.error.message);return}if(was)dmStars.delete(id);else dmStars.add(id);renderDirect();return}const react=e.target.closest("[data-dm-react]");if(react){const id=String(react.dataset.dmReact),em=react.dataset.emoji,existing=dmReactions.find(r=>String(r.message_id)===id&&r.user_id===user.id&&r.emoji===em);react.disabled=true;const result=existing?await db.from("ctr_dm_message_reactions").delete().eq("message_id",id).eq("user_id",user.id).eq("emoji",em):await db.from("ctr_dm_message_reactions").insert({message_id:id,user_id:user.id,emoji:em});react.disabled=false;if(result.error){status("Reactions require the Orbit chat SQL migration: "+result.error.message);return}if(existing)dmReactions=dmReactions.filter(r=>r!==existing);else dmReactions.push({message_id:id,user_id:user.id,emoji:em});renderDirect();return}const reply=e.target.closest("[data-dm-reply]");if(reply){const msg=direct.find(m=>String(m.id)===String(reply.dataset.dmReply));if(msg){dmReplyTargetId=String(msg.id);renderDmReplyPreview();$("directInput").focus()}return}const edit=e.target.closest("[data-dm-edit]");if(edit){const msg=direct.find(m=>String(m.id)===String(edit.dataset.dmEdit));if(!msg||msg.sender_id!==user.id)return;const body=prompt("Edit your message",msg.body||"");if(body===null)return;if(!body.trim()){status("Message cannot be empty.");return}edit.disabled=true;const {error}=await db.from("ctr_direct_messages").update({body:body.trim(),edited_at:new Date().toISOString()}).eq("id",msg.id).eq("sender_id",user.id);edit.disabled=false;if(error){status("Edit failed. Apply the direct-message edit permission migration in Supabase: "+error.message);return}await loadDirect();renderDirect();status("Message updated.");}});
$("directInboxList").addEventListener("click",e=>{
 const target=e.target instanceof Element?e.target:null;if(!target)return;
 if(target.closest("[data-direct-retry]")){loadDirect();return}
 const row=target.closest("button.dm-conversation[data-dm-other]");
 if(!row||!$("directInboxList").contains(row))return;
 e.preventDefault();
 const id=row.dataset.dmOther;
 if(!id)return;
 openDirectConversation(id);
});
document.addEventListener("click",async e=>{
 const replyNote=e.target.closest("[data-reply-note]");if(replyNote){const n=group.find(x=>x.id===replyNote.dataset.replyNote);if(n){$("noteInput").value="↪ "+displayName(n.author_email)+": "+n.body+"\n\n";$("noteInput").focus()}return}
 const cp=e.target.closest("[data-copy-phone]");if(cp){try{await navigator.clipboard.writeText(cp.dataset.copyPhone);status("Phone copied.")}catch{status("Clipboard unavailable.")}return}
 const cn=e.target.closest("[data-copy-note]");if(cn){const n=group.find(x=>x.id===cn.dataset.copyNote);if(n){try{await navigator.clipboard.writeText(n.body);status("CRM note copied.")}catch{status("Clipboard unavailable.")}}return}
 const dmCopy=e.target.closest("[data-copy-dm]");if(dmCopy){const m=direct.find(x=>x.id===dmCopy.dataset.copyDm);if(m){try{await navigator.clipboard.writeText(m.body);status("Message copied.")}catch{status("Clipboard unavailable.")}}return}
 const searchHit=e.target.closest("[data-search-view]");if(searchHit){const view=searchHit.dataset.searchView;showView(view);const q=$("globalSearch").value.trim();if(view==="group"){$("groupSearch").value=q;groupFilter=q;renderGroup()}else if(view==="personal"){$("personalSearch").value=q;personalFilter=q;renderPersonal()}else if(view==="direct"){$("directSearch").value=q;directFilter=q;renderDirect()}else if(view==="followups"){followupSearchFilter=q;renderFollowups();requestAnimationFrame(()=>{const target=$("followupList").querySelector(".followup-item");target?.scrollIntoView({behavior:"smooth",block:"center"})})}$("globalSearchResults").classList.add("hidden");return}
 const followHistory=e.target.closest("[data-follow-history]");if(followHistory){const panel=$("followupHistoryPanel");panel.classList.remove("hidden");panel.innerHTML='<div class="empty-state">Loading activity history…</div>';const r=await db.from("ctr_followup_activity").select("*").eq("followup_id",followHistory.dataset.followHistory).order("created_at",{ascending:false});if(r.error){panel.innerHTML='<div class="empty-state">Activity history unavailable. Apply the Follow-ups 2.0 SQL migration in Supabase. '+esc(r.error.message)+'</div>';return}const historyRows=r.data||[];panel.innerHTML='<div class="followup-history-head"><strong>Follow-up Activity History</strong><button type="button" class="message-action" data-history-close>Close</button></div>'+(historyRows.length?historyRows.map(x=>'<article class="followup-history-row"><strong>'+esc(x.action)+'</strong><span>'+esc(x.actor_email||"Team member")+' · '+esc(time(x.created_at))+'</span><small>'+(x.reason?esc(x.reason):"Record activity captured")+'</small></article>').join(""):'<div class="empty-state">No activity recorded yet.</div>');return}
if(e.target.closest("[data-history-close]")){$("followupHistoryPanel").classList.add("hidden");return}
const editFollow=e.target.closest("[data-follow-edit]");if(editFollow){const f=followups.find(x=>x.id===editFollow.dataset.followEdit);if(!f)return;const name=prompt("Customer name",f.customer_name);if(name===null)return;const phone=prompt("Contact number",f.phone);if(phone===null)return;const details=prompt("Follow-up details",f.details||"");if(details===null)return;const priority=prompt("Priority: high / medium / low",f.priority||"medium");if(priority===null)return;if(!["high","medium","low"].includes(priority.trim().toLowerCase())){status("Priority must be High, Medium or Low.");return}editFollow.disabled=true;const r=await db.from("ctr_followups").update({customer_name:name.trim(),phone:phone.trim(),details:details.trim(),priority:priority.trim().toLowerCase(),updated_at:new Date().toISOString()}).eq("id",f.id);editFollow.disabled=false;if(r.error){status("Could not edit follow-up: "+r.error.message);return}await loadFollowups();status("Follow-up updated. Existing record preserved.");return}
const reschedule=e.target.closest("[data-follow-reschedule]");if(reschedule){const f=followups.find(x=>x.id===reschedule.dataset.followReschedule);if(!f)return;const current=new Date(f.callback_at),local=new Date(current.getTime()-current.getTimezoneOffset()*60000).toISOString().slice(0,16);const next=prompt("New callback date and time (YYYY-MM-DDTHH:mm)",local);if(next===null)return;const date=new Date(next);if(Number.isNaN(date.getTime())){status("Enter a valid callback date and time.");return}const reason=prompt("Reason for rescheduling","");if(reason===null)return;reschedule.disabled=true;const r=await db.from("ctr_followups").update({callback_at:date.toISOString(),reschedule_reason:reason.trim(),updated_at:new Date().toISOString()}).eq("id",f.id);reschedule.disabled=false;if(r.error){status("Could not reschedule follow-up: "+r.error.message);return}await loadFollowups();status("Follow-up rescheduled. Previous due date retained in Activity History.");return}
const done=e.target.closest("[data-follow-done]");if(done){const f=followups.find(x=>x.id===done.dataset.followDone);const remarks=prompt("Completion remarks (optional)","");if(remarks===null)return;if(!window.confirm("Mark this follow-up as complete?"))return;done.disabled=true;const r=await db.from("ctr_followups").update({status:"completed",completed_at:new Date().toISOString(),completion_remarks:remarks.trim(),updated_at:new Date().toISOString()}).eq("id",done.dataset.followDone).eq("status","pending");done.disabled=false;if(r.error)status("Could not complete follow-up: "+r.error.message);else{await loadFollowups();if(isAdmin()&&adminAuditAgentId){adminAuditData=null;await loadAdminAuditData(adminAuditAgentId);renderAdminChatExplorer()}status("Follow-up completed and remarks saved.")}return}

});
$("followupForm").onsubmit=async e=>{e.preventDefault();if(!user)return;const customer_name=$("followupCustomer").value.trim(),phone=$("followupPhone").value.trim(),rawAt=$("followupAt").value,callback=new Date(rawAt);if(!customer_name||!phone||!rawAt||Number.isNaN(callback.getTime())){status("Enter customer name, phone and a valid callback date/time.");return}const submit=$("followupForm").querySelector("button[type=submit]");submit.disabled=true;const payload={user_id:user.id,customer_name,phone,callback_at:callback.toISOString(),details:$("followupDetails").value.trim(),priority:$("followupPriority")?.value||"medium",status:"pending"};const r=await db.from("ctr_followups").insert(payload).select("id").single();submit.disabled=false;if(r.error){status("Could not schedule follow-up: "+r.error.message);return}$("followupForm").reset();$("followupForm").classList.add("hidden");$("newFollowupBtn").textContent="＋ Create Follow-up";await loadFollowups();status("Callback saved to the shared pending list.");};
$("noteForm").onsubmit=async e=>{
 e.preventDefault();
 const body=$("noteInput").value.trim();
 if(!body||!user||!db)return;
 const send=$("noteForm").querySelector('button[type="submit"]');
 send.disabled=true;
 try{
  const {data,error}=await db.from("ctr_group_notes").insert({user_id:user.id,author_email:user.email,body}).select("*").single();
  if(error)throw error;
  $("noteInput").value="";
  groupFilter="";dateFilter="";
  $("groupSearch").value="";$("groupDate").value="";
  const saved={...data,chat_color:data.chat_color||"#8E7CFF"};
  if(!group.some(n=>String(n.id)===String(saved.id)))group.push(saved);
  group.sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
  renderGroup(true);
  status("Update shared successfully.");
 }catch(err){
  console.error("Group note send failed",err);
  status("Could not send update: "+(err.message||"Please try again."));
 }finally{send.disabled=false}
};
$("personalForm").onsubmit=async e=>{
 e.preventDefault();
 const body=$("personalInput").value.trim();
 if(!body||!user)return;
 const submit=$("personalForm").querySelector('button[type="submit"]');
 submit.disabled=true;
 try{
  const {error}=await db.from("ctr_personal_notes").insert({user_id:user.id,body});
  if(error){status("Could not save personal note: "+error.message);return}
  $("personalInput").value="";
  let refreshFailed=false;
  try{await loadPersonalPage(true)}
  catch(readError){refreshFailed=true;status("Note saved, but refresh failed: "+readError.message)}
  renderPersonal();
  if(!refreshFailed)status("Personal note saved.");
 }catch(err){status("Could not save personal note: "+(err?.message||"Please try again."))}
 finally{submit.disabled=false}
};
document.addEventListener("click",async e=>{const target=e.target.closest("button");if(!target)return;const g=target.dataset.gdelete,p=target.dataset.pdelete,d=target.dataset.ddelete;const edit=target.dataset.edit,pedit=target.dataset.pedit,pin=target.dataset.pin,rid=target.dataset.react,emoji=target.dataset.emoji;
if(edit){const n=group.find(x=>String(x.id)===String(edit));if(n){const body=prompt("Edit group note",n.body);if(body!==null&&body.trim()){target.disabled=true;const {error}=await db.from("ctr_group_notes").update({body:body.trim(),edited_at:new Date().toISOString()}).eq("id",edit).eq("user_id",n.user_id);target.disabled=false;if(error)status("Group note edit failed: "+error.message);else{await loadGroupPage(true);renderGroup();status("Group note updated.")}}}}
if(pedit){const n=personal.find(x=>String(x.id)===String(pedit));if(n){const body=prompt("Edit personal note",n.body);if(body!==null&&body.trim()){target.disabled=true;const {error}=await db.from("ctr_personal_notes").update({body:body.trim(),edited_at:new Date().toISOString()}).eq("id",pedit).eq("user_id",n.user_id);target.disabled=false;if(error)status("Personal note edit failed: "+error.message);else{await loadPersonalPage(true);renderPersonal();status("Personal note updated.")}}}}
if(pin&&isSuperAdmin()){const n=group.find(x=>x.id===pin);if(n){target.disabled=true;const {error}=await db.rpc("ctr_toggle_group_pin",{p_note_id:pin});target.disabled=false;if(error){status("Pin update failed: "+error.message)}else{try{await loadGroupPage(true)}catch(readError){status("Pin saved, refresh failed: "+readError.message);return}renderGroup();status(n.is_pinned?"Message unpinned.":"Message pinned.")}}}
if(rid&&emoji){target.disabled=true;const {error}=await db.rpc("ctr_toggle_group_reaction",{p_note_id:rid,p_emoji:emoji});target.disabled=false;if(error){status("Reaction failed: "+error.message)}else{try{await loadGroupPage(true)}catch(readError){status("Reaction saved, refresh failed: "+readError.message);return}renderGroup();status("Reaction updated.")}}
if(g){const note=group.find(x=>x.id===g);if(!note||(!isSuperAdmin()&&note.user_id!==user.id))return;if(!confirm("Permanently delete this group message?"))return;const {error}=await db.from("ctr_group_notes").delete().eq("id",g);if(error)status("Delete failed: "+error.message);else{await loadGroupPage(true);renderGroup();status("Group message deleted.")}}if(p){const note=personal.find(x=>x.id===p);if(!note||(!isSuperAdmin()&&note.user_id!==user.id))return;if(!confirm("Permanently delete this personal note?"))return;const {error}=await db.from("ctr_personal_notes").delete().eq("id",p);if(error)status("Delete failed: "+error.message);else{await loadPersonalPage(true);renderPersonal();status("Personal note deleted.")}}if(d){const msg=direct.find(x=>String(x.id)===String(d));if(!msg||(!isSuperAdmin()&&msg.sender_id!==user.id))return;if(!confirm("Permanently delete this direct message?"))return;target.disabled=true;const {error}=await db.from("ctr_direct_messages").delete().eq("id",d).eq("sender_id",msg.sender_id);target.disabled=false;if(error)status("Direct message delete failed: "+error.message);else{try{await loadDirect();renderDirect();status("Direct message deleted.")}catch(refreshError){status("Message deleted, but chat refresh failed: "+refreshError.message)}}}});
$("signOut").onclick=async()=>{if(channel)await db.removeChannel(channel);if(presenceChannel)await db.removeChannel(presenceChannel);await db.auth.signOut({scope:"local"})};
connectAuth().catch(err=>{console.error("CTR startup failed",err);status("App startup failed: "+(err?.message||"Please refresh the page."),true)});
function renderDmReplyPreview(){let el=$("dmReplyPreview");if(!el){el=document.createElement("div");el.id="dmReplyPreview";el.className="dm-reply-preview";$("directForm")?.before(el)}const msg=dmReplyTargetId?direct.find(m=>String(m.id)===String(dmReplyTargetId)):null;if(!msg){el.classList.add("hidden");el.innerHTML="";return}const sender=team.find(p=>p.user_id===msg.sender_id)?.display_name||"CTR Member";el.innerHTML=`<span><strong>Replying to ${esc(sender)}</strong><small>${esc(msg.body||msg.attachment_name||"Image attachment")}</small></span><button type="button" id="dmCancelReply" aria-label="Cancel reply">×</button>`;el.classList.remove("hidden");$("dmCancelReply").onclick=()=>{dmReplyTargetId=null;renderDmReplyPreview()}}
function autoGrowDirectInput(){const input=$("directInput");if(!input)return;const style=getComputedStyle(input);const line=parseFloat(style.lineHeight)||22;const padding=(parseFloat(style.paddingTop)||0)+(parseFloat(style.paddingBottom)||0);const min=Math.ceil(line+padding+2),max=Math.ceil(line*18+padding+2);input.style.minHeight=min+"px";input.style.maxHeight=max+"px";input.style.height="auto";const content=input.scrollHeight;input.style.height=Math.min(max,Math.max(min,content))+"px";input.style.overflowY=content>max?"auto":"hidden"}
$("directInput")?.addEventListener("input",autoGrowDirectInput);
$("directInput")?.addEventListener("change",autoGrowDirectInput);
window.addEventListener("resize",autoGrowDirectInput);
function directDraftKey(peer=selectedDirectRecipient){return user&&peer?"orbit-dm-draft:"+user.id+":"+peer:""}
function saveDirectDraft(){const key=directDraftKey();if(!key)return;try{const value=$("directInput").value;if(value)localStorage.setItem(key,value);else localStorage.removeItem(key)}catch(error){console.warn("Direct draft could not be saved",error)}}
function restoreDirectDraft(){const key=directDraftKey();if(!key)return;try{$("directInput").value=localStorage.getItem(key)||""}catch(error){$("directInput").value=""}autoGrowDirectInput()}
$("directInput")?.addEventListener("input",()=>{autoGrowDirectInput();saveDirectDraft();if($("directInput").value.trim())updateDmTyping();else stopDmTyping()});
$("directInput")?.addEventListener("blur",stopDmTyping);
$("directInput")?.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();$("directForm").requestSubmit()}});

function syncVisualViewport(){const height=window.visualViewport?.height||window.innerHeight;document.documentElement.style.setProperty("--app-viewport-height",height+"px")}
syncVisualViewport();window.addEventListener("resize",syncVisualViewport);window.visualViewport?.addEventListener("resize",syncVisualViewport);
["noteInput","personalInput","directInput"].forEach(id=>$(id)?.addEventListener("focus",()=>setTimeout(syncVisualViewport,180)));

document.addEventListener("visibilitychange",()=>{if(!document.hidden&&user){if(!$("groupView").classList.contains("hidden"))markSeen("group");if(!$("directView").classList.contains("hidden"))markSeen("direct")}});
let holdTimer;document.addEventListener("touchstart",e=>{const card=e.target.closest(".note[data-note-id]");if(!card)return;holdTimer=setTimeout(()=>{const n=group.find(x=>x.id===card.dataset.noteId);if(n&&confirm("Quote this note?")){$("noteInput").value="↪ "+displayName(n.author_email)+": "+n.body+"\n\n";$("noteInput").focus()}},650)},{passive:true});document.addEventListener("touchend",()=>clearTimeout(holdTimer),{passive:true});document.addEventListener("touchmove",()=>clearTimeout(holdTimer),{passive:true});
document.addEventListener("touchstart",e=>{const c=e.target.closest(".note[data-note-id]");if(c)c.dataset.startX=e.touches[0].clientX},{passive:true});document.addEventListener("touchend",async e=>{const c=e.target.closest(".note[data-note-id]");if(!c||!c.dataset.startX)return;const dx=e.changedTouches[0].clientX-Number(c.dataset.startX);delete c.dataset.startX;const n=group.find(x=>x.id===c.dataset.noteId);if(!n)return;if(dx>85){$("noteInput").value="↪ "+displayName(n.author_email)+": "+n.body+"\n\n";$("noteInput").focus()}else if(dx< -85){try{await navigator.clipboard.writeText(n.body);status("CRM note copied by swipe.")}catch{status("Clipboard unavailable.")}}},{passive:true});


// Desktop sidebar expand/collapse preference.
(()=>{
 const root=document.querySelector(".app-view");
 const toggle=document.getElementById("sidebarToggle");
 if(!root||!toggle)return;
 const key="ctr_sidebar_collapsed";
 const apply=collapsed=>{
  root.classList.toggle("sidebar-collapsed",collapsed);
  toggle.setAttribute("aria-label",collapsed?"Expand sidebar":"Collapse sidebar");
  toggle.title=collapsed?"Expand sidebar":"Collapse sidebar";
  const label=toggle.querySelector(".toggle-label");
  if(label)label.textContent=collapsed?"Expand":"Collapse";
 };
 apply(localStorage.getItem(key)==="1");
 toggle.addEventListener("click",()=>{
  const collapsed=!root.classList.contains("sidebar-collapsed");
  localStorage.setItem(key,collapsed?"1":"0");
  apply(collapsed);
 });
})();

// Simple two-theme switch. Blue/Yellow stages and lamp character removed.
(()=>{
 const button=$("themePull");
 if(!button)return;
 button.addEventListener("click",()=>setTheme(document.body.classList.contains("theme-light")?"dark":"light"));
})();
