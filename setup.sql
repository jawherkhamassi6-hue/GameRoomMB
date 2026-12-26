create table if not exists clients(id uuid primary key references auth.users on delete cascade, nom text not null, tel text unique not null, pts int not null default 0 check(pts>=0), code text unique not null, ref text unique not null, parrain uuid references clients);
create table if not exists staff(id uuid primary key references clients on delete cascade);
create table if not exists matchs(id bigint generated always as identity primary key, client uuid not null references clients on delete cascade, pts int not null, montant int not null, n numeric not null, d timestamptz not null default now());
create table if not exists postes(id int primary key, occ boolean not null default false);
insert into postes(id) values(1),(2),(3),(4) on conflict do nothing;
create table if not exists reservations(id bigint generated always as identity primary key, poste int not null references postes, client uuid not null references clients on delete cascade, t timestamptz not null, st text not null default 'attente');
create table if not exists tournois(id bigint generated always as identity primary key, jeu text not null, t timestamptz not null, frais numeric not null default 0, places int not null check(places>1), cadeau text);
create table if not exists inscriptions(tournoi bigint references tournois on delete cascade, client uuid references clients on delete cascade, primary key(tournoi,client));
create table if not exists cfg(id int primary key check(id=1), h1 int not null, h2 int not null);
insert into cfg values(1,9,14) on conflict do nothing;

create or replace function est_staff() returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from staff where id=auth.uid()) $$;
create or replace function neuf() returns text language sql volatile as $$ select upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)) $$;

create or replace function nouveau_client() returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into clients(id,nom,tel,code,ref,parrain) values(new.id, left(coalesce(new.raw_user_meta_data->>'nom','Client'),40), split_part(new.email,'@',1), neuf(), neuf(),
    (select id from clients where ref=upper(new.raw_user_meta_data->>'parrain')));
  return new;
end $$;
drop trigger if exists t_client on auth.users;
create trigger t_client after insert on auth.users for each row execute function nouveau_client();

create or replace function encaisser(p_code text, p_n numeric, p_gratuit boolean) returns text language plpgsql security definer set search_path=public as $$
declare c clients; p int:=0; m int:=0; h int; x int:=1; g cfg; l timestamp:=now() at time zone 'Africa/Tunis';
begin
  if not est_staff() then raise exception 'Réservé aux employés'; end if;
  select * into c from clients where code=upper(p_code) for update;
  if not found then raise exception 'Code invalide ou déjà utilisé'; end if;
  if p_gratuit then
    if c.pts<300 then raise exception 'Points insuffisants'; end if;
    p:=-300; p_n:=1;
  else
    if p_n is null or p_n<0.5 or p_n>20 or p_n*2<>floor(p_n*2) then raise exception 'Nombre de matchs invalide'; end if;
    select * into g from cfg; h:=extract(hour from l);
    if extract(isodow from l)<6 and h>=g.h1 and h<g.h2 then x:=2; end if;
    m:=p_n*1500; p:=p_n*30*x;
  end if;
  update clients set pts=pts+p, code=neuf() where id=c.id;
  insert into matchs(client,pts,montant,n) values(c.id,greatest(p,0),m,p_n);
  if m>0 and c.parrain is not null then
    update clients set pts=pts+30 where id in (c.id,c.parrain);
    update clients set parrain=null where id=c.id;
  end if;
  return (select nom||' : '||pts||' points' from clients where id=c.id);
end $$;

create or replace function etat_postes() returns table(id int, etat text) language sql stable security definer set search_path=public as $$
  select p.id, case when p.occ then 'Occupé' when exists(select 1 from reservations r where r.poste=p.id and r.st='attente' and r.t>now()-interval '10 min' and r.t<now()+interval '1 hour') then 'Réservé' else 'Libre' end from postes p order by p.id $$;

create or replace function reserver(p_poste int, p_t timestamptz) returns void language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  perform pg_advisory_xact_lock(p_poste);
  if p_t is null or p_t<now() then raise exception 'Choisis une date future'; end if;
  if (select count(*) from reservations where client=auth.uid() and st='attente' and t>now())>=2 then raise exception 'Maximum 2 réservations'; end if;
  if exists(select 1 from reservations where poste=p_poste and st='attente' and t>now()-interval '10 min' and abs(extract(epoch from t-p_t))<3600) then raise exception 'Poste déjà réservé à cette heure'; end if;
  insert into reservations(poste,client,t) values(p_poste,auth.uid(),p_t);
end $$;

create or replace function changer_reservation(p_id bigint, p_st text) returns void language plpgsql security definer set search_path=public as $$
declare r reservations;
begin
  select * into r from reservations where id=p_id;
  if not (est_staff() or (p_st='annule' and r.client=auth.uid())) then raise exception 'Interdit'; end if;
  update reservations set st=p_st where id=p_id;
  if p_st='venu' then update postes set occ=true where id=r.poste; end if;
end $$;

create or replace function liste_tournois() returns table(id bigint, jeu text, t timestamptz, frais numeric, places int, cadeau text, nb bigint, inscrit boolean, noms text) language sql stable security definer set search_path=public as $$
  select t.id,t.jeu,t.t,t.frais,t.places,t.cadeau,count(i.client),coalesce(bool_or(i.client=auth.uid()),false), case when est_staff() then string_agg(c.nom,', ') end
  from tournois t left join inscriptions i on i.tournoi=t.id left join clients c on c.id=i.client where auth.uid() is not null group by t.id order by t.t $$;

create or replace function rejoindre(p_id bigint) returns void language plpgsql security definer set search_path=public as $$
declare n int;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select places into n from tournois where id=p_id for update;
  if (select count(*) from inscriptions where tournoi=p_id)>=n then raise exception 'Complet'; end if;
  insert into inscriptions values(p_id,auth.uid()) on conflict do nothing;
end $$;

create or replace function classement() returns table(nom text, pts bigint) language sql stable security definer set search_path=public as $$
  select c.nom,sum(m.pts) from matchs m join clients c on c.id=m.client
  where auth.uid() is not null and date_trunc('month',m.d at time zone 'Africa/Tunis')=date_trunc('month',now() at time zone 'Africa/Tunis')
  group by c.id having sum(m.pts)>0 order by 2 desc limit 5 $$;

create or replace function stats() returns json language sql stable security definer set search_path=public as $$
  with m as (select *, d at time zone 'Africa/Tunis' l from matchs), a as (select now() at time zone 'Africa/Tunis' auj)
  select case when est_staff() then json_build_object(
    'jour',(select coalesce(sum(montant),0)/1000.0 from m,a where l::date=auj::date),
    'mois',(select coalesce(sum(montant),0)/1000.0 from m,a where date_trunc('month',l)=date_trunc('month',auj)),
    'matchs',(select coalesce(sum(n),0) from m), 'gratuits',(select count(*) from m where montant=0),
    'clients',(select count(*) from clients),
    'heure',(select extract(hour from l) from m group by 1 order by count(*) desc limit 1)) end $$;

alter table clients enable row level security; alter table staff enable row level security; alter table matchs enable row level security;
alter table postes enable row level security; alter table reservations enable row level security; alter table tournois enable row level security;
alter table inscriptions enable row level security; alter table cfg enable row level security;
drop policy if exists a on clients;
create policy a on clients for select using(id=auth.uid() or est_staff());
drop policy if exists a on matchs;
create policy a on matchs for select using(client=auth.uid() or est_staff());
drop policy if exists a on reservations;
create policy a on reservations for select using(client=auth.uid() or est_staff());
drop policy if exists a on postes;
create policy a on postes for all using(est_staff()) with check(est_staff());
drop policy if exists a on tournois;
create policy a on tournois for all using(est_staff()) with check(est_staff());
drop policy if exists a on cfg;
create policy a on cfg for select using(auth.uid() is not null);
drop policy if exists b on cfg;
create policy b on cfg for update using(est_staff());

revoke all on clients,staff,matchs,postes,reservations,tournois,inscriptions,cfg from anon,authenticated;
grant select on clients,matchs,reservations,cfg to authenticated;
grant select,insert,update,delete on postes,tournois to authenticated;
grant update on cfg to authenticated;

insert into clients(id,nom,tel,code,ref) select id, coalesce(raw_user_meta_data->>'nom','Client'), split_part(email,'@',1), neuf(), neuf() from auth.users where email like '%@gameroom.app' on conflict do nothing;
create table if not exists demandes(id bigint generated always as identity primary key, client uuid not null references clients on delete cascade, n numeric not null, cadeau boolean not null default false, st text not null default 'attente', d timestamptz not null default now());
create unique index if not exists une_attente on demandes(client) where st='attente';
alter table demandes enable row level security;
drop policy if exists a on demandes;
create policy a on demandes for select using(client=auth.uid() or est_staff());
revoke all on demandes from anon,authenticated;
grant select on demandes to authenticated;

create or replace function crediter(p_client uuid, p_n numeric, p_gratuit boolean) returns text language plpgsql security definer set search_path=public as $$
declare c clients; p int:=0; m int:=0; h int; x int:=1; g cfg; l timestamp:=now() at time zone 'Africa/Tunis';
begin
  select * into c from clients where id=p_client for update;
  if p_gratuit then
    if p_n is null or p_n not in (1,2,4) then raise exception 'Cadeau : 1, 2 ou 4 matchs'; end if;
    p:=-150*p_n;
    if c.pts+p<0 then raise exception 'Points insuffisants'; end if;
  else
    if p_n is null or p_n<0.5 or p_n>20 or p_n*2<>floor(p_n*2) then raise exception 'Nombre de matchs invalide'; end if;
    select * into g from cfg; h:=extract(hour from l);
    if extract(isodow from l)<6 and h>=g.h1 and h<g.h2 then x:=2; end if;
    m:=p_n*1500; p:=p_n*30*x;
  end if;
  update clients set pts=pts+p, code=neuf() where id=c.id;
  insert into matchs(client,pts,montant,n) values(c.id,greatest(p,0),m,p_n);
  if m>0 and c.parrain is not null then
    update clients set pts=pts+30 where id in (c.id,c.parrain);
    update clients set parrain=null where id=c.id;
  end if;
  return (select nom||' : '||pts||' points' from clients where id=c.id);
end $$;
revoke execute on function crediter(uuid,numeric,boolean) from public,anon,authenticated;

create or replace function encaisser(p_code text, p_n numeric, p_gratuit boolean) returns text language plpgsql security definer set search_path=public as $$
declare i uuid;
begin
  if not est_staff() then raise exception 'Réservé aux employés'; end if;
  select id into i from clients where code=upper(p_code) for update;
  if not found then raise exception 'Code invalide ou déjà utilisé'; end if;
  return crediter(i,p_n,p_gratuit);
end $$;

create or replace function demander(p_n numeric, p_cadeau boolean) returns void language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if p_cadeau then
    if p_n is null or p_n not in (1,2,4) or (select pts from clients where id=auth.uid())<150*p_n then raise exception 'Points insuffisants'; end if;
  elsif p_n is null or p_n<0.5 or p_n>20 or p_n*2<>floor(p_n*2) then raise exception 'Nombre de matchs invalide';
  end if;
  if exists(select 1 from demandes where client=auth.uid() and st='attente') then raise exception 'Tu as déjà une demande en attente'; end if;
  insert into demandes(client,n,cadeau) values(auth.uid(),p_n,p_cadeau);
end $$;

create or replace function traiter(p_id bigint, p_ok boolean, p_n numeric) returns text language plpgsql security definer set search_path=public as $$
declare r demandes;
begin
  if not est_staff() then raise exception 'Réservé aux employés'; end if;
  select * into r from demandes where id=p_id and st='attente' for update;
  if not found then raise exception 'Demande déjà traitée'; end if;
  if not p_ok then update demandes set st='refuse' where id=p_id; return 'Demande refusée'; end if;
  update demandes set st='ok', n=p_n where id=p_id;
  return crediter(r.client,p_n,r.cadeau);
end $$;

