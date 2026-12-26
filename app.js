const sb=supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
let me=null,staff=false,view='client',tab='messages',scan=null,saisi='',tour=0;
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

const ERR=[
[/failed to fetch|networkerror|load failed/i,"Pas de connexion au serveur. Vérifie ton internet, sinon appelle l'employé."],
[/invalid api key|no api key/i,"Problème de configuration du site. Appelle l'employé."],
[/already registered/i,"Ce numéro a déjà une carte. Utilise « Connexion »."],
[/invalid login/i,"Numéro ou mot de passe incorrect."],
[/password should/i,"Mot de passe trop court : 6 caractères au minimum."],
[/not confirmed/i,"Compte non activé. Appelle l'employé."],
[/rate limit|too many/i,"Trop d'essais. Attends quelques minutes."],
[/email.*invalid|invalid.*email|signups? (not allowed|disabled)|database error|schema cache|does not exist|permission denied/i,"Problème de configuration du site. Appelle l'employé."]];
function message(t,ok){let b=$('msg');if(!b){b=document.createElement('div');b.id='msg';b.setAttribute('role','alert');document.body.appendChild(b)}
b.textContent=t;b.style.cssText='position:fixed;left:12px;right:12px;top:12px;margin:auto;max-width:520px;z-index:99;padding:14px 18px;border-radius:4px 18px;text-align:center;font-weight:700;color:#fff;cursor:pointer;box-shadow:0 10px 30px #000c;border:1px solid #ff8a94;background:'+(ok?'#14563a':'#8f0b1f');
b.onclick=()=>b.remove();clearTimeout(b.h);b.h=setTimeout(()=>b.remove(),6000)}
function erreur(x){const m=x.message||String(x);console.error(x);const f=ERR.find(e=>e[0].test(m));message(f?f[1]:m)}
const exige=(c,m)=>{if(!c)throw Error(m)};
const tel=id=>{const t=v(id).replace(/\s/g,'');exige(/^\d{8}$/.test(t),'Le numéro doit contenir 8 chiffres.');return t};

let dos=false,vus='';
const attentes=()=>q(sb.from('demandes').select('*,clients(nom,pts)').eq('st','attente').order('d'));
const derniere=async()=>(await q(sb.from('demandes').select().eq('client',me.id).order('id',{ascending:false}).limit(1)))[0];
function carte(att){const tot=Math.floor(me.pts/30*10)/10;
return `<div class="carte ${dos?'dos':''}" data-a="flip"><div class="faces"><div class="face"><h2>Carte de fidélité</h2><b>${esc(me.nom)}</b><div class="big">${me.pts} pts</div><small>Touche la carte pour voir tes achievements</small></div>
<div class="face verso"><h2>Achievements</h2>${[[5,1],[10,2],[20,4]].map(([n,g])=>`<div class="r"><span>${me.pts>=n*30?'🏆':'🔒'} ${n} matchs : ${g} gratuit${g>1?'s':''}<br><progress max="${n*30}" value="${me.pts}"></progress> <small>${Math.min(tot,n)}/${n}</small></span>${me.pts>=n*30&&!att?btn('cadeau',g,'Prendre'):''}</div>`).join('')}</div></div></div>`}

async function client(){
const[postes,res,ts,cl]=await Promise.all([rpc('etat_postes'),resas(),rpc('liste_tournois'),top5()]);
const d=await derniere(),att=d&&d.st==='attente';
return carte(att)
+sec("J'ai joué",att?`<b>⏳ ${d.cadeau?'Cadeau de':'Déclaration de'} ${d.n} match(s) : en attente de l'employé.</b>`:`<label>Nombre de matchs joués (0.5 = moitié)<input id="nj" type="number" min="0.5" step="0.5" value="1"></label><button data-a="declarer">Envoyer à l'employé</button>${d?`<small>Dernière demande : ${d.st==='ok'?'confirmée ✅':'refusée ❌'}</small>`:''}`)
+sec('Mon QR',`<div id="qr"></div><small>Code à usage unique : <b style="font-size:22px">${me.code}</b><br>Code parrain : <b>${me.ref}</b></small>`)+sec('Réserver un poste',postes.map(p=>`<div class="r">PS ${p.id} ${etat(p)}</div>`).join('')+`<select id="rp">${postes.map(p=>`<option value="${p.id}">PS ${p.id}</option>`).join('')}</select><input id="rt" type="datetime-local"><button data-a="reserver">Réserver</button>`+res.filter(r=>r.client===me.id).map(r=>`<div class="r">PS ${r.poste} le ${fd(r.t)}${btn('annuler',r.id,'Annuler')}</div>`).join(''))
+sec('Tournois',ts.map(t=>`<div class="r"><span>${esc(t.jeu)} - ${fd(t.t)}<br><small>${t.frais} DT · ${t.nb}/${t.places} · ${esc(t.cadeau)}</small></span>${t.inscrit?'<b>Inscrit</b>':t.nb>=t.places?'<b>Complet</b>':btn('join',t.id,"S'inscrire")}</div>`).join('')||'<small>Aucun tournoi.</small>')
+sec('Classement du mois',cl)}

async function employe(){
let h='';
if(tab==='messages'){const l=await attentes();vus=l.map(x=>x.id).join();
h=sec('Messages ('+l.length+')',l.map(x=>`<div class="r"><span><b>${esc(x.clients.nom)}</b> ${x.cadeau?'demande un cadeau':'a joué'}<br><small>${x.clients.pts} pts · ${fd(x.d)}</small></span><span><input id="m${x.id}" type="number" min="0.5" step="0.5" value="${x.n}" style="width:80px">${btn('ok',x.id,'Confirmer')}${btn('non',x.id,'Refuser')}</span></div>`).join('')||'<small>Aucun message.</small>')}
if(tab==='encaisser'){const m=await q(sb.from('matchs').select('*,clients(nom)').order('d',{ascending:false}).limit(5));
h=sec('Encaisser',`<input id="code" placeholder="Code du client" value="${esc(saisi)}"><button class="s" data-a="scan">Scanner le QR</button><div id="reader"></div><label>Matchs payés (0.5 = moitié)<input id="nb" type="number" min="0.5" step="0.5" value="1"></label><select id="pay"><option value="cash">Argent (1500 millimes / match)</option><option value="gratuit">Cadeau : 1, 2 ou 4 matchs (150 pts chacun)</option></select><button data-a="encaisser">Valider</button>`)
+sec('Derniers paiements',m.map(x=>`<div class="r"><span>${esc(x.clients.nom)}</span><small>${x.montant?x.montant/1000+' DT · +'+x.pts+' pts':'tor7 blech'} · ${fd(x.d)}</small></div>`).join(''))}
if(tab==='postes'){const[p,r]=await Promise.all([rpc('etat_postes'),resas()]);
h=sec('Postes',p.map(p=>`<div class="r">PS ${p.id} ${etat(p)}${btn('occ',p.id+':'+(p.etat!=='Occupé'),p.etat==='Occupé'?'Libérer':'Occuper')}</div>`).join('')+btn('addp',p.length+1,'Ajouter un poste'))
+sec('Réservations',r.map(r=>`<div class="r"><span>PS ${r.poste} · ${esc(r.clients.nom)} · ${fd(r.t)}</span><span>${btn('venu',r.id,'Arrivé')}${btn('annuler',r.id,'Annuler')}</span></div>`).join('')||'<small>Aucune.</small>')}
if(tab==='tournois')h=sec('Créer un tournoi',`<input id="tj" placeholder="Jeu"><input id="tt" type="datetime-local"><input id="tf" type="number" placeholder="Frais (DT)"><input id="tp" type="number" placeholder="Places"><input id="tc" placeholder="Cadeau"><button data-a="creer">Créer</button>`)+(await rpc('liste_tournois')).map(t=>sec(esc(t.jeu),`<small>${fd(t.t)} · ${esc(t.noms||'aucun inscrit')}</small><br>${btn('suppr',t.id,'Supprimer')}`)).join('');
if(tab==='dashboard'){const[s,c,cl]=await Promise.all([rpc('stats'),q(sb.from('cfg').select().single()),top5()]);
h=sec('Recette',Object.entries({"Aujourd'hui (DT)":s.jour,'Ce mois (DT)':s.mois,Matchs:s.matchs,'Matchs blech':s.gratuits,Clients:s.clients,'Heure la plus chargée':s.heure??'-'}).map(([k,x])=>`<div class="r">${k}<b>${x}</b></div>`).join(''))+sec('QR de la salle (à imprimer)','<div id="qrs"></div><small>Le client le scanne pour ouvrir sa carte.</small>')+sec('Meilleurs clients',cl)+sec('Double points (lundi à vendredi)',`<input id="h1" type="number" value="${c.h1}"><input id="h2" type="number" value="${c.h2}"><button data-a="cfg">Enregistrer</button>`)}
return ['messages','encaisser','postes','tournois','dashboard'].map(t=>`<button class="s ${tab===t?'on':''}" data-a="tab" data-i="${t}">${t}</button>`).join('')+h}

const EMP=!!window.EMPLOYE;
const accueil=()=>EMP?sec('Espace employé',`<input id="lt" inputmode="tel" placeholder="Téléphone"><input id="lp" type="password" placeholder="Mot de passe"><button data-a="login">Entrer</button>`):sec('Inscription',`<input id="n" placeholder="Nom"><input id="t" inputmode="tel" placeholder="Téléphone (8 chiffres)"><input id="pw" type="password" placeholder="Mot de passe (6 caractères min.)"><input id="pr" placeholder="Code parrain (optionnel)"><button data-a="reg">Créer ma carte</button>`)+sec('Connexion',`<input id="lt" placeholder="Téléphone"><input id="lp" type="password" placeholder="Mot de passe"><button data-a="login">Entrer</button>`);

async function render(){const k=++tour;
const{data:{session}}=await sb.auth.getSession();
let h,nav='';
if(!session){me=null;h=accueil()}else{
me=await q(sb.from('clients').select().eq('id',session.user.id).single());
staff=await rpc('est_staff');if(!staff)view='client';else if(EMP)view='employe';
nav=(staff&&!EMP?btn('view','client','Client')+btn('view','employe','Employé'):'')+btn('out','','Déconnexion');
h=EMP&&!staff?sec('Accès refusé',"Ce compte n'est pas un compte employé."):await(view==='client'?client():employe())}
if(k!==tour)return;
$('nav').innerHTML=nav;$('app').innerHTML=h;
if($('qrs'))new QRCode($('qrs'),{text:new URL('index.html',location.href.split('#')[0]).href,width:180,height:180});
if($('qr'))new QRCode($('qr'),{text:me.code,width:180,height:180})}
function stop(){if(scan){const s=scan;scan=null;s.stop().catch(()=>{})}}
const A={
flip:()=>{dos=!dos;document.querySelector('.carte').classList.toggle('dos',dos);return false},
declarer:async()=>{await rpc('demander',{p_n:+v('nj'),p_cadeau:false});message("Envoyé à l'employé",true)},
cadeau:async i=>{await rpc('demander',{p_n:+i,p_cadeau:true});message("Demande envoyée à l'employé",true)},
ok:async i=>{message(await rpc('traiter',{p_id:+i,p_ok:true,p_n:+v('m'+i)}),true)},
non:async i=>{message(await rpc('traiter',{p_id:+i,p_ok:false,p_n:null}),true)},
view:i=>{stop();view=i},tab:i=>{stop();tab=i},
out:async()=>{stop();view='client';await sb.auth.signOut()},
reg:async()=>{exige(v('n'),'Écris ton nom.');const t=tel('t'),p=v('pw'),pr=v('pr');
exige(p.length>=6,'Mot de passe trop court : 6 caractères au minimum.');
exige(!pr||/^[0-9a-f]{8}$/i.test(pr),'Code parrain invalide (8 caractères). Laisse vide si tu n\'en as pas.');
const d=await q(sb.auth.signUp({email:mail(t),password:p,options:{data:{nom:v('n'),parrain:pr}}}));
exige(d.session,"Compte créé mais non activé. Appelle l'employé.");
const c=await q(sb.from('clients').select('parrain').eq('id',d.user.id).single());
if(pr&&!c.parrain)message("Carte créée, mais ce code parrain n'existe pas.");else message('Carte créée, bienvenue !',true)},
login:async()=>{const t=tel('lt');exige(v('lp'),'Écris ton mot de passe.');await q(sb.auth.signInWithPassword({email:mail(t),password:v('lp')}))},
scan:async()=>{stop();scan=new Html5Qrcode('reader');await scan.start({facingMode:'environment'},{fps:10,qrbox:200},c=>{if(!scan)return;saisi=c;$('code').value=c;stop()});return false},
encaisser:async()=>{exige(v('code'),'Scanne ou écris le code du client.');message(await rpc('encaisser',{p_code:v('code'),p_n:+v('nb'),p_gratuit:v('pay')==='gratuit'}),true);saisi=''},
reserver:async()=>{if(!v('rt'))throw Error('Choisis une date');await rpc('reserver',{p_poste:+v('rp'),p_t:new Date(v('rt')).toISOString()})},
annuler:async i=>{await rpc('changer_reservation',{p_id:+i,p_st:'annule'})},
venu:async i=>{await rpc('changer_reservation',{p_id:+i,p_st:'venu'})},
join:async i=>{await rpc('rejoindre',{p_id:+i})},
occ:async i=>{const[id,o]=i.split(':');await q(sb.from('postes').update({occ:o==='true'}).eq('id',id))},
addp:async i=>{await q(sb.from('postes').insert({id:+i}))},
creer:async()=>{exige(v('tj')&&v('tt')&&+v('tp')>1,'Remplis le jeu, la date et les places (2 au minimum).');await q(sb.from('tournois').insert({jeu:v('tj'),t:new Date(v('tt')).toISOString(),frais:+v('tf'),places:+v('tp'),cadeau:v('tc')}))},
suppr:async i=>{await q(sb.from('tournois').delete().eq('id',i))},
cfg:async()=>{await q(sb.from('cfg').update({h1:+v('h1'),h2:+v('h2')}).eq('id',1));message('Enregistré',true)}};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;$('msg')?.remove();b.disabled=true;
try{if(await A[b.dataset.a](b.dataset.i)!==false)await render()}catch(x){erreur(x)}b.disabled=false});
let dern='';
setInterval(async()=>{if(!me||document.hidden)return;try{
if(view==='client'){const c=await q(sb.from('clients').select('code,pts').eq('id',me.id).single()),d=await derniere(),k=d?d.id+d.st:'';
if(c.code!==me.code||c.pts!==me.pts||(dern&&k!==dern)){dern=k;render()}else dern=k}
else{const k=(await attentes()).map(x=>x.id).join();if(k!==vus){const neuf=k.split(',').some(x=>x&&!vus.split(',').includes(x));vus=k;if(tab==='messages')render();else if(neuf)message('📩 Nouveau message client',true)}}}catch(x){}},5000);
addEventListener('pointermove',e=>{const c=document.querySelector('.carte');if(!c)return;const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5,d=Math.abs(x)<.5&&Math.abs(y)<.5;
c.style.animation=d?'none':'';c.style.transform=d?`perspective(900px) rotateY(${x*14}deg) rotateX(${-y*14}deg)`:''});
render().catch(x=>{$('app').innerHTML=sec('Erreur','Vérifie config.js et schema.sql.<br>'+esc(x.message))});
