const $ = s => document.querySelector(s);
let currentUser = null, currentFilter = 'All', activeConversation = null;
const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(path, options={}) {
  const r = await fetch(path,{...options,headers:{'Content-Type':'application/json',...(options.headers||{})}});
  const data = await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(data.error || (r.status===401?'Please sign in first.':'Something went wrong.'));
  return data;
}
function toast(s){const t=$('#toast');t.textContent=s;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600);}
function priceLabel(l){if(l.price_type==='free')return 'Free';if((l.price_type==='paid'||l.price_type==='fixed')&&l.price_amount!==null)return 'Paid · '+esc(l.price_amount)+' '+esc(l.price_currency);return 'Negotiable';}
function showModal(title,copy,fields,submitText,handler){
  $('#modalTitle').textContent=title;$('#modalCopy').textContent=copy;
  const form=$('#dynamicForm');form.innerHTML=fields;
  $('#modal').hidden=false;
  form.onsubmit=async e=>{e.preventDefault();const btn=form.querySelector('[type=submit]');btn.disabled=true;try{const values=Object.fromEntries(new FormData(form));await handler(values);$('#modal').hidden=true;form.reset();}catch(err){toast(err.message);}finally{btn.disabled=false;}};
}
function requireLogin(){if(!currentUser){location.href='/login?next='+encodeURIComponent('/');return false;}return true;}
async function loadPeople(){
  const params=new URLSearchParams();if($('#searchInput').value.trim())params.set('q',$('#searchInput').value.trim());if(currentFilter!=='All')params.set('category',currentFilter);
  const grid=$('#peopleGrid');grid.innerHTML='<div class="empty">Loading listings…</div>';
  try{const {listings}=await api('/api/listings?'+params);grid.innerHTML=listings.length?listings.map(l=>`<article class="person-card"><div class="person-top"><div class="person-avatar">${esc((l.display_name||'?').slice(0,1).toUpperCase())}</div><div><div class="person-name">${esc(l.display_name)}</div><div class="person-meta">${esc(l.city||'')} ${l.country?'· '+esc(l.country):''}</div></div><span class="verified">★ ${Number(l.rating||0).toFixed(1)}</span></div><h3>${esc(l.title)}</h3><p>${esc(l.description)}</p><div class="card-bottom"><span>${esc(l.category)} · ${priceLabel(l)}</span><button data-connect="${l.id}">Connect ↗</button></div><button class="save-btn" data-save="${l.id}" aria-label="Save listing">♡ Save</button></article>`).join(''):'<div class="empty">No listings yet. Be the first to offer a skill.</div>';}
  catch(e){grid.innerHTML='<div class="empty">Could not load listings. Please refresh.</div>';}
}
async function loadRequests(){
  try{const {requests}=await api('/api/requests');$('#requestList').innerHTML=requests.length?requests.map(r=>`<article class="request-card"><span class="cat">${esc(r.category)}</span><h3>${esc(r.title)}</h3><p>${esc(r.description)}</p><small>${esc(r.display_name)} · ${new Date(r.created_at).toLocaleDateString()}</small>${r.is_owner?`<button class="request-delete" data-delete-request="${r.id}" type="button">Delete my request</button>`:''}</article>`).join(''):'<div class="empty">No open requests yet.</div>';}
  catch(e){$('#requestList').innerHTML='<div class="empty">Could not load requests.</div>';}
}
async function loadMyPosts(){
 const host=$('#myPostsList');if(!currentUser){host.innerHTML='<p class="empty">Sign in to see and manage your ads.</p>';return;}
 host.innerHTML='<p class="empty">Loading your ads…</p>';
 try{
  const data=await api('/api/my-posts');
  const items=[...(data.listings||[]).map(x=>({...x,kind:'listing',kindLabel:'Service ad',price:priceLabel(x)})),...(data.requests||[]).map(x=>({...x,kind:'request',kindLabel:'Help request',price:''}))];
  host.innerHTML=items.length?items.map(x=>`<article class="my-post-card"><div><span class="cat">${esc(x.kindLabel)} · ${esc(x.category)}</span><h3>${esc(x.title)}</h3><small>${new Date(x.created_at).toLocaleDateString()} ${x.price?' · '+esc(x.price):''}</small></div><button class="request-delete" type="button" data-my-delete="${x.id}" data-my-type="${x.kind}">Delete ad</button></article>`).join(''):'<p class="empty">You have not published any ads or requests yet.</p>';
 }catch(e){host.innerHTML='<p class="empty">Could not load your ads. Please sign in again and refresh.</p>';toast(e.message);}
}
function postForm(mode){
 const offer=mode==='offer';
 showModal(offer?'Offer a skill':'Post a help request',offer?'Describe the service you can provide.':'Tell the community what help you need.',
 `<label>Title</label><input name="title" required minlength="4" maxlength="100" placeholder="${offer?'e.g. I can design a logo':'e.g. Help me improve my CV'}"><label>Description</label><textarea name="description" rows="4" maxlength="1500" placeholder="Add useful details"></textarea><label>Category</label><select name="category" required><option>Design</option><option>Learning</option><option>Tech</option><option>Everyday</option><option>Business</option><option>Home</option><option>Transport</option><option>Other</option></select>${offer?'<label>How do you want to offer this service?</label><select name="price_type"><option value="free">Free help</option><option value="paid">Paid service</option><option value="negotiable">Price negotiable</option></select><label>Amount (required for paid services)</label><input name="price_amount" type="number" min="0.01" max="1000000" step="0.01" placeholder="e.g. 150"><label>Currency</label><select name="price_currency"><option value="MAD">MAD · Moroccan dirham</option><option value="EUR">EUR · Euro</option><option value="USD">USD · US dollar</option><option value="GBP">GBP · Pound sterling</option></select>':''}<label>City</label><input name="city" maxlength="80"><label>Country</label><input name="country" maxlength="80"><button class="primary submit" type="submit">${offer?'Publish service':'Publish request'} ↗</button>`,
 offer?'Publish service':'Publish request',async v=>{await api(offer?'/api/listings/create':'/api/requests/create',{method:'POST',body:JSON.stringify(v)});toast('Published successfully.');await (offer?loadPeople():loadRequests());});
}
async function loadAccount(){
 try{const s=await window.hatchable.auth.getSession();currentUser=s&&s.user||null;}catch(e){currentUser=null;}
 const strip=$('#accountStrip');
 if(currentUser){strip.innerHTML=`<p>Signed in as <b>${esc(currentUser.email)}</b></p><div class="account-actions"><button class="primary" id="editProfile">Edit profile</button><button class="text-btn" id="signOut">Sign out</button></div>`;$('#profileBtn').textContent=(currentUser.email||'U').slice(0,1).toUpperCase();$('#editProfile').onclick=editProfile;$('#signOut').onclick=async()=>{await window.hatchable.auth.signOut();location.reload();};}
 else{strip.innerHTML='<p>Sign in to publish, save listings and message people.</p><a class="primary" href="/login">Create account / Sign in</a>';$('#profileBtn').textContent='?';}
}
async function editProfile(){
 if(!requireLogin())return;
 let p={};try{p=(await api('/api/profile')).profile||{};}catch(e){}
 showModal('Your profile','A clear profile helps people trust your offer.',`<label>Display name</label><input name="display_name" required minlength="2" maxlength="80" value="${esc(p.display_name||'')}"><label>Username (public)</label><input name="username" required minlength="3" maxlength="24" pattern="[A-Za-z0-9_]+" value="${esc(p.username||'')}"><label>About you</label><textarea name="bio" maxlength="500" rows="3">${esc(p.bio||'')}</textarea><label>City</label><input name="city" maxlength="80" value="${esc(p.city||'')}"><label>Country</label><input name="country" maxlength="80" value="${esc(p.country||'')}"><button class="primary submit" type="submit">Save profile</button>`,'Save profile',async v=>{await api('/api/profile',{method:'PUT',body:JSON.stringify(v)});toast('Profile saved.');});
}
async function connect(id){
 if(!requireLogin())return;
 try{const {conversation}=await api('/api/conversations',{method:'POST',body:JSON.stringify({listing_id:Number(id)})});await loadInbox();openConversation(conversation.id);$('#inboxSection').hidden=false;$('#inboxSection').scrollIntoView({behavior:'smooth'});}catch(e){toast(e.message);}
}
async function loadInbox(){
 if(!requireLogin())return;
 const {conversations}=await api('/api/conversations');$('#conversationList').innerHTML=conversations.length?conversations.map(c=>`<button class="conversation-item" data-conversation="${c.id}"><b>${esc(c.other_name)}</b><small>${esc(c.last_message||'Start a conversation')}</small></button>`).join(''):'<p class="empty">No conversations yet.</p>';
}
async function openConversation(id){
 activeConversation=id;const {messages}=await api('/api/messages?conversation_id='+id);
 $('#messagePanel').innerHTML=`<div class="message-list">${messages.map(m=>`<div class="message-bubble ${m.sender_id===currentUser.id?'mine':''}">${esc(m.body)}<small>${new Date(m.created_at).toLocaleString()}</small></div>`).join('')}</div><form id="sendMessage"><input name="body" required maxlength="2000" placeholder="Write a message…"><button class="primary">Send</button></form>`;
 $('#sendMessage').onsubmit=async e=>{e.preventDefault();const body=new FormData(e.currentTarget).get('body');try{await api('/api/messages',{method:'POST',body:JSON.stringify({conversation_id:id,body})});await openConversation(id);}catch(err){toast(err.message);}};
}
$('#searchBtn').onclick=loadPeople;$('#searchInput').addEventListener('keydown',e=>{if(e.key==='Enter')loadPeople();});
document.querySelectorAll('.tag').forEach(b=>b.onclick=()=>{$('#searchInput').value=b.dataset.query;loadPeople();});
$('#filters').onclick=e=>{const b=e.target.closest('[data-filter]');if(!b)return;currentFilter=b.dataset.filter;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x===b));loadPeople();};
$('#peopleGrid').onclick=async e=>{const c=e.target.closest('[data-connect]'),s=e.target.closest('[data-save]');if(c)connect(c.dataset.connect);if(s){if(!requireLogin())return;try{await api('/api/favorites',{method:'POST',body:JSON.stringify({listing_id:Number(s.dataset.save)})});toast('Saved to your favorites.');}catch(err){toast(err.message);}}};
$('#requestList').onclick=async e=>{const b=e.target.closest('[data-delete-request]');if(!b)return;if(!requireLogin())return;if(!confirm('Delete this help request? This cannot be undone.'))return;b.disabled=true;try{await api('/api/requests/delete',{method:'POST',body:JSON.stringify({id:Number(b.dataset.deleteRequest),type:'request'})});toast('Your request was deleted.');await loadRequests();await loadMyPosts();}catch(err){toast(err.message);b.disabled=false;}};
$('#myPostsList').onclick=async e=>{const b=e.target.closest('[data-my-delete]');if(!b)return;if(!requireLogin())return;if(!confirm('Delete this ad? This cannot be undone.'))return;b.disabled=true;try{await api('/api/requests/delete',{method:'POST',body:JSON.stringify({id:Number(b.dataset.myDelete),type:b.dataset.myType})});toast('Your ad was deleted.');await Promise.all([loadMyPosts(),loadPeople(),loadRequests()]);}catch(err){toast(err.message);b.disabled=false;}};
$('#refreshMyPosts').onclick=loadMyPosts;
['postTop','navCreate'].forEach(id=>$('#'+id).onclick=()=>postForm('request'));
$('#offerBtn').onclick=()=>postForm('offer');
$('#profileBtn').onclick=()=>currentUser?editProfile():location.href='/login';
$('#navProfile').onclick=()=>currentUser?editProfile():location.href='/login';
$('#closeModal').onclick=()=>$('#modal').hidden=true;
$('#modal').onclick=e=>{if(e.target.id==='modal')$('#modal').hidden=true;};
$('#seeAll').onclick=()=>{currentFilter='All';document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x.dataset.filter==='All'));loadPeople();};
$('#inboxBtn').onclick=async()=>{if(!requireLogin())return;try{await loadInbox();$('#inboxSection').hidden=false;$('#inboxSection').scrollIntoView({behavior:'smooth'});}catch(e){toast(e.message);}};
$('#conversationList').onclick=e=>{const b=e.target.closest('[data-conversation]');if(b)openConversation(Number(b.dataset.conversation));};
const uiText={
 en:{eyebrow:'A little help can go a long way',headline:'What do you<br><em>need today?</em>',sub:'Find someone who can help — or share a skill the world needs.',discover:'DISCOVER',people:'People ready to help',view:'View all ↗',skill:'YOUR SKILL MATTERS',banner:"You can be someone's answer.",bannerSub:'Offer what you know. Meet people who need it.',offer:'Offer a skill ↗',community:'COMMUNITY BOARD',fresh:'Fresh requests',post:'＋ Post a request',search:'Search',placeholder:'Try “design a logo” or “learn English”'},
 fr:{eyebrow:"Un petit coup de main peut tout changer",headline:"De quoi avez-vous<br><em>besoin aujourd’hui ?</em>",sub:"Trouvez quelqu’un qui peut vous aider — ou partagez un talent utile.",discover:"DÉCOUVRIR",people:"Des personnes prêtes à aider",view:"Tout voir ↗",skill:"VOTRE TALENT COMPTE",banner:"Vous pouvez être la solution de quelqu’un.",bannerSub:"Partagez vos compétences avec ceux qui en ont besoin.",offer:"Proposer un service ↗",community:"ESPACE COMMUNAUTAIRE",fresh:"Demandes récentes",post:"＋ Publier une demande",search:"Chercher",placeholder:"Ex. créer un logo ou apprendre l’anglais"},
 ar:{eyebrow:"مساعدة صغيرة قد تصنع فرقاً كبيراً",headline:"ما الذي<br><em>تحتاجه اليوم؟</em>",sub:"اعثر على شخص يساعدك، أو شارك مهارة يحتاجها العالم.",discover:"اكتشف",people:"أشخاص مستعدون للمساعدة",view:"عرض الكل ↗",skill:"مهارتك مهمة",banner:"قد تكون أنت الحل لشخص ما.",bannerSub:"شارك ما تعرفه مع من يحتاج إليه.",offer:"اعرض خدمة ↗",community:"لوحة المجتمع",fresh:"طلبات جديدة",post:"＋ أضف طلب مساعدة",search:"بحث",placeholder:"مثلاً: تصميم شعار أو تعلم الإنجليزية"}
};
function setLanguage(lang){
 const t=uiText[lang];if(!t)return;
 document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
 $('.eyebrow span:last-child').textContent=t.eyebrow;
 $('.hero h1').innerHTML=t.headline;$('.hero-copy').textContent=t.sub;
 $('.section-head .section-kicker').textContent=t.discover;
 $('.section-head h2').textContent=t.people;$('#seeAll').textContent=t.view;
 $('.join-banner .section-kicker').textContent=t.skill;$('.join-banner h2').textContent=t.banner;
 $('.join-banner p').textContent=t.bannerSub;$('#offerBtn').textContent=t.offer;
 $('.requests-head .section-kicker').textContent=t.community;$('.requests-head h2').textContent=t.fresh;
 $('#postTop').textContent=t.post;$('#searchBtn').textContent=t.search;$('#searchInput').placeholder=t.placeholder;
}
$('#language').addEventListener('change',e=>setLanguage(e.target.value));
(async()=>{await loadAccount();await Promise.all([loadPeople(),loadRequests(),loadMyPosts()]);})();