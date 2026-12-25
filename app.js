const sb=supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
let me=null,staff=false,view='client',tab='encaisser',scan=null,saisi='',tour=0;
const $=id=>document.getElementById(id),v=id=>$(id).value.trim(),esc=s=>String(s??'').replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const fd=t=>new Date(t).toLocaleString('fr-TN',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const sec=(t,h)=>`<section><h2>${t}</h2>${h}</section>`,btn=(a,i,t)=>`<button class="s" data-a="${a}" data-i="${i}">${t}</button>`;
const q=async p=>{const{data,error}=await p;if(error)throw error;return data};
const rpc=(f,a)=>q(sb.rpc(f,a));
const mail=t=>t+'@gameroom.app';
const coul={Libre:'--gr','Occupé':'--rd','Réservé':'--pk'};
const etat=p=>`<b style="color:var(${coul[p.etat]})">${p.etat}</b>`;
const resas=()=>q(sb.from('reservations').select('*,clients(nom)').eq('st','attente').gt('t',new Date(Date.now()-6e5).toISOString()).order('t'));
const top5=async()=>(await rpc('classement')).map((c,i)=>`<div class="r"><span>${i+1}. ${esc(c.nom)}</span><b>${c.pts} pts</b></div>`).join('')||'<small>Pas encore de matchs ce mois.</small>';

async function client(){
const[postes,res,ts,cl]=await Promise.all([rpc('etat_postes'),resas(),rpc('liste_tournois'),top5()]);
const n=Math.min(10,Math.floor(me.pts/30));
return sec(esc(me.nom),`<div class="big">${me.pts} pts</div><div class="slots">${Array.from({length:10},(_,i)=>`<i class="${i<n?'f':''}"></i>`).join('')}</div><small>${me.pts>=300?'Tor7 blech disponible !':`Encore ${300-me.pts} pts pour un tor7 blech`}</small><div id="qr"></div><small>Code à usage unique : <b style="font-size:22px">${me.code}</b><br>Code parrain : <b>${me.ref}</b></small>`)
+sec('Réserver un poste',postes.map(p=>`<div class="r">PS ${p.id} ${etat(p)}</div>`).join('')+`<select id="rp">${postes.map(p=>`<option value="${p.id}">PS ${p.id}</option>`).join('')}</select><input id="rt" type="datetime-local"><button data-a="reserver">Réserver</button>`+res.filter(r=>r.client===me.id).map(r=>`<div class="r">PS ${r.poste} le ${fd(r.t)}${btn('annuler',r.id,'Annuler')}</div>`).join(''))
+sec('Tournois',ts.map(t=>`<div class="r"><span>${esc(t.jeu)} - ${fd(t.t)}<br><small>${t.frais} DT · ${t.nb}/${t.places} · ${esc(t.cadeau)}</small></span>${t.inscrit?'<b>Inscrit</b>':t.nb>=t.places?'<b>Complet</b>':btn('join',t.id,"S'inscrire")}</div>`).join('')||'<small>Aucun tournoi.</small>')
+sec('Classement du mois',cl)}

async function employe(){
let h='';
if(tab==='encaisser'){const m=await q(sb.from('matchs').select('*,clients(nom)').order('d',{ascending:false}).limit(5));
h=sec('Encaisser',`<input id="code" placeholder="Code du client" value="${esc(saisi)}"><button class="s" data-a="scan">Scanner le QR</button><div id="reader"></div><label>Matchs payés (0.5 = moitié)<input id="nb" type="number" min="0.5" step="0.5" value="1"></label><select id="pay"><option value="cash">Argent (1500 millimes / match)</option><option value="gratuit">Tor7 blech (300 points)</option></select><button data-a="encaisser">Valider</button>`)
+sec('Derniers paiements',m.map(x=>`<div class="r"><span>${esc(x.clients.nom)}</span><small>${x.montant?x.montant/1000+' DT · +'+x.pts+' pts':'tor7 blech'} · ${fd(x.d)}</small></div>`).join(''))}
if(tab==='postes'){const[p,r]=await Promise.all([rpc('etat_postes'),resas()]);
h=sec('Postes',p.map(p=>`<div class="r">PS ${p.id} ${etat(p)}${btn('occ',p.id+':'+(p.etat!=='Occupé'),p.etat==='Occupé'?'Libérer':'Occuper')}</div>`).join('')+btn('addp',p.length+1,'Ajouter un poste'))
+sec('Réservations',r.map(r=>`<div class="r"><span>PS ${r.poste} · ${esc(r.clients.nom)} · ${fd(r.t)}</span><span>${btn('venu',r.id,'Arrivé')}${btn('annuler',r.id,'Annuler')}</span></div>`).join('')||'<small>Aucune.</small>')}
if(tab==='tournois')h=sec('Créer un tournoi',`<input id="tj" placeholder="Jeu"><input id="tt" type="datetime-local"><input id="tf" type="number" placeholder="Frais (DT)"><input id="tp" type="number" placeholder="Places"><input id="tc" placeholder="Cadeau"><button data-a="creer">Créer</button>`)+(await rpc('liste_tournois')).map(t=>sec(esc(t.jeu),`<small>${fd(t.t)} · ${esc(t.noms||'aucun inscrit')}</small><br>${btn('suppr',t.id,'Supprimer')}`)).join('');
if(tab==='dashboard'){const[s,c,cl]=await Promise.all([rpc('stats'),q(sb.from('cfg').select().single()),top5()]);
h=sec('Recette',Object.entries({"Aujourd'hui (DT)":s.jour,'Ce mois (DT)':s.mois,Matchs:s.matchs,'Matchs blech':s.gratuits,Clients:s.clients,'Heure la plus chargée':s.heure??'-'}).map(([k,x])=>`<div class="r">${k}<b>${x}</b></div>`).join(''))+sec('Meilleurs clients',cl)+sec('Double points (lundi à vendredi)',`<input id="h1" type="number" value="${c.h1}"><input id="h2" type="number" value="${c.h2}"><button data-a="cfg">Enregistrer</button>`)}
return ['encaisser','postes','tournois','dashboard'].map(t=>`<button class="s ${tab===t?'on':''}" data-a="tab" data-i="${t}">${t}</button>`).join('')+h}

const accueil=()=>sec('Inscription',`<input id="n" placeholder="Nom"><input id="t" inputmode="tel" placeholder="Téléphone (8 chiffres)"><input id="pw" type="password" placeholder="Mot de passe (6 caractères min.)"><input id="pr" placeholder="Code parrain (optionnel)"><button data-a="reg">Créer ma carte</button>`)+sec('Connexion',`<input id="lt" placeholder="Téléphone"><input id="lp" type="password" placeholder="Mot de passe"><button data-a="login">Entrer</button>`);

async function render(){const k=++tour;
const{data:{session}}=await sb.auth.getSession();
let h,nav='';
if(!session){me=null;h=accueil()}else{
me=await q(sb.from('clients').select().eq('id',session.user.id).single());
staff=await rpc('est_staff');if(!staff)view='client';
nav=(staff?btn('view','client','Client')+btn('view','employe','Employé'):'')+btn('out','','Déconnexion');
h=await(view==='client'?client():employe())}
if(k!==tour)return;
$('nav').innerHTML=nav;$('app').innerHTML=h;
if($('qr'))new QRCode($('qr'),{text:me.code,width:180,height:180})}
function stop(){if(scan){const s=scan;scan=null;s.stop().catch(()=>{})}}
const A={
view:i=>{stop();view=i},tab:i=>{stop();tab=i},
out:async()=>{stop();view='client';await sb.auth.signOut()},
reg:async()=>{if(!v('n')||!/^\d{8}$/.test(v('t')))throw Error('Nom et téléphone (8 chiffres) obligatoires');
await q(sb.auth.signUp({email:mail(v('t')),password:v('pw'),options:{data:{nom:v('n'),parrain:v('pr')}}}))},
login:async()=>{await q(sb.auth.signInWithPassword({email:mail(v('lt')),password:v('lp')}))},
scan:async()=>{stop();scan=new Html5Qrcode('reader');await scan.start({facingMode:'environment'},{fps:10,qrbox:200},c=>{if(!scan)return;saisi=c;$('code').value=c;stop()});return false},
encaisser:async()=>{alert(await rpc('encaisser',{p_code:v('code'),p_n:+v('nb'),p_gratuit:v('pay')==='gratuit'}));saisi=''},
reserver:async()=>{if(!v('rt'))throw Error('Choisis une date');await rpc('reserver',{p_poste:+v('rp'),p_t:new Date(v('rt')).toISOString()})},
annuler:async i=>{await rpc('changer_reservation',{p_id:+i,p_st:'annule'})},
venu:async i=>{await rpc('changer_reservation',{p_id:+i,p_st:'venu'})},
join:async i=>{await rpc('rejoindre',{p_id:+i})},
occ:async i=>{const[id,o]=i.split(':');await q(sb.from('postes').update({occ:o==='true'}).eq('id',id))},
addp:async i=>{await q(sb.from('postes').insert({id:+i}))},
creer:async()=>{await q(sb.from('tournois').insert({jeu:v('tj'),t:new Date(v('tt')).toISOString(),frais:+v('tf'),places:+v('tp'),cadeau:v('tc')}))},
suppr:async i=>{await q(sb.from('tournois').delete().eq('id',i))},
cfg:async()=>{await q(sb.from('cfg').update({h1:+v('h1'),h2:+v('h2')}).eq('id',1));alert('Enregistré')}};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;b.disabled=true;
try{if(await A[b.dataset.a](b.dataset.i)!==false)await render()}catch(x){alert(x.message||x)}b.disabled=false});
setInterval(async()=>{if(!me||view!=='client'||document.hidden)return;const{data}=await sb.from('clients').select('code,pts').eq('id',me.id).single();if(data&&(data.code!==me.code||data.pts!==me.pts))render()},5000);
addEventListener('pointermove',e=>{const c=$('qr')&&$('qr').closest('section');if(!c)return;const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5,d=Math.abs(x)<.5&&Math.abs(y)<.5;
c.style.animation=d?'none':'';c.style.transform=d?`perspective(800px) rotateY(${x*16}deg) rotateX(${-y*16}deg)`:''});
render().catch(x=>{$('app').innerHTML=sec('Erreur','Vérifie config.js et schema.sql.<br>'+esc(x.message))});
