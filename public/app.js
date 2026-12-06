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
function reportContent(type,id){
 if(!requireLogin())return;
 const reasons=['Spam or scam','Fake or misleading information','Harassment or hate','Sexual or inappropriate content','Violence or harmful content','Other'];
 showModal('Report this content','Reports are reviewed. Please explain the issue clearly.',`<label>Reason</label><select name="reason" required>${reasons.map(x=>'<option>'+x+'</option>').join('')}</select><label>Details (optional)</label><textarea name="details" rows="3" maxlength="1000" placeholder="Add context to help our review"></textarea><button class="primary submit" type="submit">Send report</button>`,'Send report',async v=>{await api('/api/reports',{method:'POST',body:JSON.stringify({target_type:type,target_id:String(id),reason:v.reason,details:v.details||''})});toast('Thank you. Your report was submitted.');});
}
function reviewListing(id,name){
 if(!requireLogin())return;
 showModal('Review '+name,'Share an honest rating based on your experience.',`<label>Rating</label><select name="rating" required><option value="5">★★★★★ — Excellent</option><option value="4">★★★★ — Good</option><option value="3">★★★ — Okay</option><option value="2">★★ — Poor</option><option value="1">★ — Very poor</option></select><label>Comment (optional)</label><textarea name="comment" rows="3" maxlength="1000" placeholder="Describe your experience"></textarea><button class="primary submit" type="submit">Submit review</button>`,'Submit review',async v=>{await api('/api/reviews',{method:'POST',body:JSON.stringify({listing_id:Number(id),rating:Number(v.rating),comment:v.comment||''})});toast('Your review was saved.');});
}
async function loadPeople(){
  const params=new URLSearchParams();if($('#searchInput').value.trim())params.set('q',$('#searchInput').value.trim());if(currentFilter!=='All')params.set('category',currentFilter);
  const grid=$('#peopleGrid');grid.innerHTML='<div class="empty">Loading listings…</div>';
  try{const {listings}=await api('/api/listings?'+params);grid.innerHTML=listings.length?listings.map(l=>`<article class="person-card"><div class="person-top"><div class="person-avatar">${esc((l.display_name||'?').slice(0,1).toUpperCase())}</div><div><div class="person-name">${esc(l.display_name)}</div><div class="person-meta">${esc(l.city||'')} ${l.country?'· '+esc(l.country):''}</div></div><span class="verified">★ ${Number(l.rating||0).toFixed(1)}</span></div>${l.images?.length?`<div class="post-images">${l.images.map(u=>`<img src="${esc(u)}" alt="Listing photo" loading="lazy">`).join('')}</div>`:''}<h3>${esc(l.title)}</h3><p>${esc(l.description)}</p><div class="card-bottom"><span>${esc(l.category)} · ${priceLabel(l)}</span><button data-connect="${l.id}">Connect ↗</button></div><div class="card-actions"><button class="save-btn" data-save="${l.id}" aria-label="Save listing">♡ Save</button><button class="save-btn" data-review="${l.id}" data-review-name="${esc(l.display_name)}">★ Review</button><button class="save-btn" data-report-type="listing" data-report-id="${l.id}">Report</button></div></article>`).join(''):'<div class="empty">No listings yet. Be the first to offer a skill.</div>';}
  catch(e){grid.innerHTML='<div class="empty">Could not load listings. Please refresh.</div>';}
}
async function loadRequests(){
  try{const {requests}=await api('/api/requests');$('#requestList').innerHTML=requests.length?requests.map(r=>`<article class="request-card"><span class="cat">${esc(r.category)}</span><h3>${esc(r.title)}</h3><p>${esc(r.description)}</p>${r.images?.length?`<div class="post-images">${r.images.map(u=>`<img src="${esc(u)}" alt="Request photo" loading="lazy">`).join('')}</div>`:''}<small>${esc(r.display_name)} · ${new Date(r.created_at).toLocaleDateString()}</small><div class="card-actions">${r.is_owner?`<button class="request-delete" data-delete-request="${r.id}" type="button">Delete my request</button>`:'' }<button class="save-btn" data-report-type="request" data-report-id="${r.id}">Report request</button></div></article>`).join(''):'<div class="empty">No open requests yet.</div>';}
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
 const cats=['Daily life','Home & repairs','Cleaning','Cooking & food','Shopping & errands','Transport','Delivery','Childcare','Elder care','Pet care','Health & wellness','Fitness & sports','Education & tutoring','Languages','Study groups','Career & jobs','Freelance','Business','Technology & IT','Design & media','Marketing','Events','Beauty','Fashion','Arts & crafts','Music','Gaming','Travel','Community & volunteering','Gardening','Finance & admin','Legal support','Other'];
 const codes='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
 const names=new Intl.DisplayNames(['en'],{type:'region'});
 const countries=[...new Set(codes.concat(['AF','AL','AD','AO','AG','AM','AT','AZ','BS','BH','BB','BY','BZ','BJ','BT','BO','BA','BW','BN','BG','BF','BI','KH','CM','CV','CF','TD','CL','CO','KM','CD','CG','CR','HR','CU','CY','CZ','DJ','DM','DO','EC','SV','GQ','ER','EE','SZ','ET','FJ','GA','GM','GE','GD','GT','GN','GW','GY','HT','HN','HU','IS','IR','IQ','IL','JM','JO','KZ','KE','KI','KW','KG','LA','LV','LB','LS','LR','LY','LI','LT','LU','MG','MW','MV','ML','MT','MH','MR','MU','FM','MD','MC','MN','ME','MZ','MM','NA','NR','NP','NI','NE','KP','MK','OM','PW','PA','PG','PY','PE','PS','RU','RW','KN','LC','VC','WS','SM','ST','RS','SC','SL','SK','SI','SB','SO','SS','LK','SD','SR','SY','TJ','TZ','TL','TG','TO','TT','UZ','UG','VU','VA','VE','YE','ZM','ZW']))].sort((a,b)=>names.of(a).localeCompare(names.of(b)));
 countries.splice(countries.indexOf('MA'),1);countries.unshift('MA');
 const cityList=['Casablanca','Rabat','Salé','Fès','Marrakech','Tanger','Agadir','Meknès','Oujda','Kénitra','Tétouan','Safi','El Jadida','Mohammedia','Béni Mellal','Nador','Khouribga','Settat','Larache','Taza','Essaouira','Ouarzazate','Laâyoune','Dakhla'];
 const html='<label>Title</label><input name="title" required minlength="4" maxlength="100" placeholder="'+(offer?'e.g. I can coach beginners':'e.g. Need help with homework')+'"><label>Description</label><textarea name="description" rows="4" maxlength="1500" placeholder="Add useful details"></textarea><label>Category · choose what best describes it</label><select name="category" required>'+cats.map(c=>'<option>'+c+'</option>').join('')+'</select>'+(offer?'<label>Service price</label><select name="price_type"><option value="free">Free help</option><option value="paid">Paid service</option><option value="negotiable">Price negotiable</option></select><label>Amount (for paid services)</label><input name="price_amount" type="number" min="0.01" max="1000000" step="0.01" placeholder="e.g. 150"><label>Currency</label><select name="price_currency"><option value="MAD">MAD · Moroccan dirham</option><option value="EUR">EUR · Euro</option><option value="USD">USD · US dollar</option><option value="GBP">GBP · Pound sterling</option></select>':'')+'<label>Country</label><select name="country" id="postCountry">'+countries.map(c=>'<option value="'+names.of(c)+'" '+(c==='MA'?'selected':'')+'>'+names.of(c)+(c==='MA'?' · Start here':'')+'</option>').join('')+'</select><label>City / town</label><input name="city" id="postCity" list="moroccoCities" maxlength="80" placeholder="Casablanca, Rabat, ..."><datalist id="moroccoCities">'+cityList.map(c=>'<option value="'+c+'">').join('')+'</datalist><label>Add photos (up to 4)</label><input id="postImages" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple><div id="imagePreview" class="image-preview"></div><label class="photo-policy"><input type="checkbox" name="photo_policy" required> I confirm these photos are lawful and contain no nudity, sexual content, violence, hate or harmful material.</label><small class="photo-note">Use clear photos related to this post. Images are compressed and file-checked. Do not upload private or sensitive information.</small><button class="primary submit" type="submit">'+(offer?'Publish service':'Publish request')+' ↗</button>';
 showModal(offer?'Offer a skill':'Post a help request',offer?'Describe your service and add photos so people can find you.':'Describe what you need and add helpful photos.',html,'Publish',async v=>{
  const files=Array.from($('#postImages').files||[]).slice(0,4),keys=[];
  for(const file of files){const dataUrl=await compressImage(file);const uploaded=await api('/api/images/upload',{method:'POST',body:JSON.stringify({dataUrl})});keys.push(uploaded.key);}
  delete v.photo_policy;v.image_keys=keys;
  await api(offer?'/api/listings/create':'/api/requests/create',{method:'POST',body:JSON.stringify(v)});
  toast('Published successfully.');await Promise.all([offer?loadPeople():loadRequests(),loadMyPosts()]);
 });
 $('#postImages').onchange=()=>{const host=$('#imagePreview');const fs=Array.from($('#postImages').files||[]).slice(0,4);host.innerHTML=fs.map(f=>'<span>'+esc(f.name)+'</span>').join('');if(($('#postImages').files||[]).length>4)toast('Maximum 4 photos.');};
}
async function compressImage(file){
 if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type))throw new Error('Only JPG, PNG, WEBP or GIF photos are allowed.');
 if(file.type==='image/gif')throw new Error('Animated GIF uploads are not supported yet. Please choose a JPG, PNG or WEBP image.');
 const source=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
 const img=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=source;});
 const scale=Math.min(1,1600/Math.max(img.width,img.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
 const result=canvas.toDataURL('image/jpeg',0.78);if(result.length>2.8*1024*1024)throw new Error('Photo is too large even after compression. Choose a smaller photo.');return result;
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
$('#peopleGrid').onclick=async e=>{const c=e.target.closest('[data-connect]'),s=e.target.closest('[data-save]'),r=e.target.closest('[data-report-type]'),v=e.target.closest('[data-review]');if(c)connect(c.dataset.connect);if(r)reportContent(r.dataset.reportType,r.dataset.reportId);if(v)reviewListing(v.dataset.review,v.dataset.reviewName||'this provider');if(s){if(!requireLogin())return;try{await api('/api/favorites',{method:'POST',body:JSON.stringify({listing_id:Number(s.dataset.save)})});toast('Saved to your favorites.');}catch(err){toast(err.message);}}};
$('#requestList').onclick=async e=>{const report=e.target.closest('[data-report-type]');if(report){reportContent(report.dataset.reportType,report.dataset.reportId);return;}const b=e.target.closest('[data-delete-request]');if(!b)return;if(!requireLogin())return;if(!confirm('Delete this help request? This cannot be undone.'))return;b.disabled=true;try{await api('/api/requests/delete',{method:'POST',body:JSON.stringify({id:Number(b.dataset.deleteRequest),type:'request'})});toast('Your request was deleted.');await loadRequests();await loadMyPosts();}catch(err){toast(err.message);b.disabled=false;}};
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