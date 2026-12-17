-- Keep account-owned object keys outside auth.users cascades until the server
-- confirms deletion, then wait out signed upload tokens before storage cleanup.
alter table public.moderation_media_cleanup add column available_at timestamptz not null default now();

create table public.account_deletion_batches (
  batch_id uuid primary key default extensions.gen_random_uuid(),
  user_id uuid not null,
  created_at timestamptz not null default now()
);
create table public.account_deletion_media_staging (
  batch_id uuid not null references public.account_deletion_batches(batch_id) on delete cascade,
  media_id uuid not null,
  bucket text not null check(bucket='hush-media'),
  object_key text not null,
  primary key(batch_id,bucket,object_key)
);
alter table public.account_deletion_batches enable row level security;
alter table public.account_deletion_media_staging enable row level security;
revoke all on public.account_deletion_batches,public.account_deletion_media_staging from anon,authenticated;

create or replace function public.prepare_account_deletion()
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  new_batch_id uuid;
  current_key text;
begin
  if current_user_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  insert into public.account_deletion_batches(user_id) values(current_user_id) returning batch_id into new_batch_id;
  insert into public.account_deletion_media_staging(batch_id,media_id,bucket,object_key)
  select new_batch_id,media.id,media.bucket,media.object_key
  from public.media media where media.owner_id=current_user_id
  on conflict(batch_id,bucket,object_key) do nothing;
  insert into public.account_deletion_media_staging(batch_id,media_id,bucket,object_key)
  select new_batch_id,intent.media_id,intent.bucket,intent.object_key
  from public.media_upload_intents intent where intent.owner_id=current_user_id
  on conflict(batch_id,bucket,object_key) do nothing;
  return new_batch_id;
end;
$$;

create or replace function public.get_pending_media_cleanup(p_limit integer default 100)
returns table(media_id uuid,bucket text,object_key text)
language sql security definer set search_path = ''
as $$
  select queue.media_id,queue.bucket,queue.object_key from public.moderation_media_cleanup queue
  where queue.available_at<=now()
  order by queue.queued_at,queue.media_id limit greatest(1,least(coalesce(p_limit,100),200))
$$;

create function public.get_account_deletion_batches(p_limit integer default 50)
returns table(batch_id uuid,user_id uuid)
language sql security definer set search_path = ''
as $$
  select batch.batch_id,batch.user_id from public.account_deletion_batches batch
  order by batch.created_at,batch.batch_id limit greatest(1,least(coalesce(p_limit,50),100))
$$;

create function public.activate_account_deletion_cleanup(p_batch_id uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  batch_user_id uuid;
  queued_count integer;
begin
  select batch.user_id into batch_user_id from public.account_deletion_batches batch where batch.batch_id=p_batch_id for update;
  if not found then return 0; end if;
  if exists(select 1 from auth.users auth_user where auth_user.id=batch_user_id) then return 0; end if;
  insert into public.moderation_media_cleanup(media_id,bucket,object_key,available_at)
  select staged.media_id,staged.bucket,staged.object_key,now()+interval '2 hours'
  from public.account_deletion_media_staging staged where staged.batch_id=p_batch_id
  on conflict(bucket,object_key) do update set available_at=greatest(public.moderation_media_cleanup.available_at,excluded.available_at);
  get diagnostics queued_count=row_count;
  delete from public.account_deletion_batches where batch_id=p_batch_id;
  return queued_count;
end;
$$;

create function public.cancel_account_deletion_cleanup(p_batch_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.account_deletion_batches where batch_id=p_batch_id;
  return found;
end;
$$;

create or replace function public.complete_media_cleanup(p_media_ids uuid[])
returns integer
language plpgsql security definer set search_path = ''
as $$
declare completed integer;
begin
  if p_media_ids is null or cardinality(p_media_ids)>200 then
    raise exception 'invalid cleanup batch' using errcode = '22023';
  end if;
  delete from public.media media using public.moderation_media_cleanup queue
    where queue.media_id=any(p_media_ids) and media.id=queue.media_id;
  delete from public.media_upload_intents where media_id=any(p_media_ids);
  delete from public.moderation_media_cleanup where media_id=any(p_media_ids);
  get diagnostics completed=row_count;
  return completed;
end;
$$;

revoke all on function public.prepare_account_deletion() from public,anon;
revoke all on function public.get_account_deletion_batches(integer) from public,anon,authenticated;
revoke all on function public.activate_account_deletion_cleanup(uuid) from public,anon,authenticated;
revoke all on function public.cancel_account_deletion_cleanup(uuid) from public,anon,authenticated;
grant execute on function public.prepare_account_deletion() to authenticated;
grant execute on function public.get_account_deletion_batches(integer) to service_role;
grant execute on function public.activate_account_deletion_cleanup(uuid) to service_role;
grant execute on function public.cancel_account_deletion_cleanup(uuid) to service_role;
