-- Private media bucket. Signed URLs are minted only after Storage RLS checks
-- a short-lived per-user upload intent.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values (
  'hush-media','hush-media',false,26214400,
  array['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm']::text[]
)
on conflict(id) do update set
  public=false,
  file_size_limit=excluded.file_size_limit,
  allowed_mime_types=excluded.allowed_mime_types;

create table public.rate_limit_counters (
  subject_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  window_started_at timestamptz not null,
  request_count integer not null check (request_count >= 0),
  primary key(subject_id,action)
);

create table public.media_upload_intents (
  media_id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  bucket text not null default 'hush-media' check (bucket='hush-media'),
  object_key text not null unique,
  media_kind text not null check (media_kind in ('avatar','image','video','story')),
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm')),
  byte_size bigint not null check (byte_size>0),
  expires_at timestamptz not null default (now()+interval '2 hours'),
  created_at timestamptz not null default now()
);
create index media_upload_intents_owner_idx on public.media_upload_intents(owner_id,created_at desc);

alter table public.rate_limit_counters enable row level security;
alter table public.media_upload_intents enable row level security;
revoke all on public.rate_limit_counters from anon,authenticated;
revoke all on public.media_upload_intents from anon,authenticated;
grant select,insert on public.media_upload_intents to authenticated;
create policy "media upload intents private to owner" on public.media_upload_intents
for select to authenticated using (owner_id=(select auth.uid()));
create policy "users create own media upload intents" on public.media_upload_intents
for insert to authenticated with check (owner_id=(select auth.uid()));

create function public.consume_rate_limit(p_action text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  max_requests integer;
  window_size interval;
  observed_count integer;
begin
  if current_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_action='media_upload' then
    max_requests := 12;
    window_size := interval '1 hour';
  elsif p_action='room_listing' then
    max_requests := 5;
    window_size := interval '1 day';
  elsif p_action='report' then
    max_requests := 20;
    window_size := interval '1 hour';
  elsif p_action='story_reaction' then
    max_requests := 40;
    window_size := interval '1 hour';
  elsif p_action='poll_vote' then
    max_requests := 40;
    window_size := interval '1 hour';
  elsif p_action='poll_create' then
    max_requests := 10;
    window_size := interval '1 day';
  else
    raise exception 'unsupported rate limit action' using errcode = '22023';
  end if;

  insert into public.rate_limit_counters(subject_id,action,window_started_at,request_count)
  values(current_user_id,p_action,now(),1)
  on conflict(subject_id,action) do update set
    window_started_at=case when public.rate_limit_counters.window_started_at<=now()-window_size then now() else public.rate_limit_counters.window_started_at end,
    request_count=case when public.rate_limit_counters.window_started_at<=now()-window_size then 1 else public.rate_limit_counters.request_count+1 end
  returning request_count into observed_count;
  return observed_count<=max_requests;
end;
$$;

revoke all on function public.consume_rate_limit(text) from public,anon;
grant execute on function public.consume_rate_limit(text) to authenticated;

create function public.validate_media_upload_intent()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  max_bytes bigint;
  extension text;
begin
  if new.media_kind='avatar' then max_bytes:=5242880;
  elsif new.media_kind='image' then max_bytes:=10485760;
  else max_bytes:=26214400;
  end if;

  if new.media_kind in ('avatar','image') and new.mime_type not in ('image/jpeg','image/png','image/webp','image/avif') then
    raise exception 'image media requires an image MIME type' using errcode = '22023';
  end if;
  if new.media_kind='video' and new.mime_type not in ('video/mp4','video/webm') then
    raise exception 'video media requires a video MIME type' using errcode = '22023';
  end if;
  if new.byte_size>max_bytes then
    raise exception 'media exceeds the allowed size for this type' using errcode = '22023';
  end if;

  extension:=case new.mime_type
    when 'image/jpeg' then 'jpg'
    when 'image/png' then 'png'
    when 'image/webp' then 'webp'
    when 'image/avif' then 'avif'
    when 'video/mp4' then 'mp4'
    when 'video/webm' then 'webm'
  end;
  if new.owner_id<>(select auth.uid()) or new.bucket<>'hush-media'
      or new.object_key<>new.media_kind||'/'||new.media_id::text||'.'||extension
      or new.expires_at<=now() or new.expires_at>now()+interval '2 hours' then
    raise exception 'invalid media upload intent' using errcode = '42501';
  end if;
  if not public.consume_rate_limit('media_upload') then
    raise exception 'media upload limit reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger media_upload_intent_guard before insert on public.media_upload_intents
for each row execute function public.validate_media_upload_intent();

create function public.rate_limit_room_listing_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if not public.consume_rate_limit('room_listing') then
    raise exception 'room listing limit reached' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger room_listing_rate_limit before insert on public.rooms
for each row execute function public.rate_limit_room_listing_insert();

create function public.can_upload_media_object(target_bucket text,target_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists(select 1 from public.media_upload_intents intent
    where intent.owner_id=(select auth.uid()) and intent.bucket=target_bucket
      and intent.object_key=target_name and intent.expires_at>now())
$$;

create function public.can_read_media_object(target_bucket text,target_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists(
    select 1 from public.media m
    where m.bucket=target_bucket and m.object_key=target_name
      and (
        m.owner_id=(select auth.uid())
        or (m.media_kind='avatar' and exists(select 1 from public.profiles profile
          where profile.avatar_media_id=m.id and profile.is_public
            and not exists(select 1 from public.blocks b where
              (b.blocker_id=(select auth.uid()) and b.blocked_id=profile.id)
              or (b.blocker_id=profile.id and b.blocked_id=(select auth.uid())))))
        or (m.media_kind in ('image','video') and exists(
          select 1 from public.posts p where p.id=m.post_id and p.status='published'
            and (
              p.visibility='public'
              or (p.visibility='followers' and (p.author_id=(select auth.uid()) or exists(
                select 1 from public.follows f where f.follower_id=(select auth.uid()) and f.followed_id=p.author_id)))
              or (p.visibility='community' and exists(select 1 from public.community_members member
                where member.community_id=p.community_id and member.user_id=(select auth.uid())))
            )
            and not exists(select 1 from public.blocks b where
              (b.blocker_id=(select auth.uid()) and b.blocked_id=p.author_id)
              or (b.blocker_id=p.author_id and b.blocked_id=(select auth.uid())))
        ))
        or (m.media_kind='story' and exists(select 1 from public.stories s where s.media_id=m.id
          and s.expires_at>now() and (s.author_id=(select auth.uid()) or s.visibility='everyone'
            or (s.visibility='followers' and exists(select 1 from public.follows f
              where f.follower_id=(select auth.uid()) and f.followed_id=s.author_id))
            or (s.visibility='college' and exists(select 1 from public.profiles viewer
              join public.profiles author on author.id=s.author_id
              where viewer.id=(select auth.uid()) and viewer.college_id=author.college_id and viewer.college_id is not null)))
          and not exists(select 1 from public.blocks b where
            (b.blocker_id=(select auth.uid()) and b.blocked_id=s.author_id)
            or (b.blocker_id=s.author_id and b.blocked_id=(select auth.uid())))))
      )
  )
$$;

create function public.can_delete_media_object(target_bucket text,target_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists(select 1 from public.media m where m.bucket=target_bucket and m.object_key=target_name and m.owner_id=(select auth.uid()) and m.post_id is null)
    or exists(select 1 from public.media_upload_intents i where i.bucket=target_bucket and i.object_key=target_name and i.owner_id=(select auth.uid()))
$$;

revoke all on function public.can_upload_media_object(text,text) from public,anon;
revoke all on function public.can_delete_media_object(text,text) from public,anon;
revoke all on function public.can_read_media_object(text,text) from public;
grant execute on function public.can_upload_media_object(text,text) to authenticated;
grant execute on function public.can_delete_media_object(text,text) to authenticated;
grant execute on function public.can_read_media_object(text,text) to anon,authenticated;

create policy "hush signed upload intents only" on storage.objects
for insert to authenticated with check (
  bucket_id='hush-media'
  and storage.allow_only_operation('storage.object.sign_upload_url')
  and public.can_upload_media_object(bucket_id,name)
);
create policy "hush media signed reads only" on storage.objects
for select to anon,authenticated using (
  bucket_id='hush-media'
  and (storage.allow_only_operation('storage.object.sign') or storage.allow_only_operation('storage.object.sign_many')
    or storage.allow_only_operation('storage.object.delete_many'))
  and public.can_read_media_object(bucket_id,name)
);
create policy "hush owners delete media only" on storage.objects
for delete to authenticated using (
  bucket_id='hush-media'
  and storage.allow_only_operation('storage.object.delete_many')
  and public.can_delete_media_object(bucket_id,name)
);

revoke insert,update,delete on public.media from anon,authenticated;
grant select on public.media to authenticated;
revoke update (avatar_media_id) on public.profiles from authenticated;

create function public.set_profile_avatar(p_media_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare current_user_id uuid := auth.uid();
begin
  if current_user_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_media_id is not null and not exists(select 1 from public.media m
    where m.id=p_media_id and m.owner_id=current_user_id and m.media_kind='avatar' and m.post_id is null) then
    raise exception 'avatar media is unavailable' using errcode = '42501';
  end if;
  update public.profiles set avatar_media_id=p_media_id where id=current_user_id;
  return found;
end;
$$;

create function public.cancel_media_upload_intent(p_media_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare current_user_id uuid := auth.uid();
begin
  if current_user_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  delete from public.media_upload_intents where media_id=p_media_id and owner_id=current_user_id;
  return found;
end;
$$;

create function public.finalize_media_upload(p_media_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  intent public.media_upload_intents%rowtype;
  actual_size bigint;
  actual_mime text;
begin
  if current_user_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  select * into intent from public.media_upload_intents i
  where i.media_id=p_media_id and i.owner_id=current_user_id and i.expires_at>now()
  for update;
  if not found then raise exception 'upload intent unavailable' using errcode = '42501'; end if;

  select (object.metadata->>'size')::bigint,object.metadata->>'mimetype'
  into actual_size,actual_mime
  from storage.objects object where object.bucket_id=intent.bucket and object.name=intent.object_key;
  if not found or actual_size is null or actual_size<1 or actual_size>intent.byte_size or actual_mime<>intent.mime_type then
    raise exception 'uploaded object does not match its intent' using errcode = '22023';
  end if;

  insert into public.media(id,owner_id,storage_provider,bucket,object_key,media_kind,mime_type,byte_size)
  values(intent.media_id,current_user_id,'supabase',intent.bucket,intent.object_key,intent.media_kind,actual_mime,actual_size);
  delete from public.media_upload_intents where media_id=intent.media_id;
  return intent.media_id;
end;
$$;

create function public.create_media_post(p_media_ids uuid[],p_body text,p_anonymous boolean default false)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  item_count integer;
  image_count integer;
  video_count integer;
  new_post_id uuid;
  post_kind text;
  post_body text := trim(coalesce(p_body,''));
begin
  if current_user_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_media_ids is null or cardinality(p_media_ids)<1 or cardinality(p_media_ids)>4
      or array_position(p_media_ids,null) is not null or p_anonymous is null or char_length(post_body)>10000 then
    raise exception 'invalid media post' using errcode = '22023';
  end if;

  select count(*),count(*) filter(where m.media_kind='image'),count(*) filter(where m.media_kind='video')
  into item_count,image_count,video_count
  from public.media m where m.id=any(p_media_ids) and m.owner_id=current_user_id and m.post_id is null
    and m.media_kind in ('image','video');
  if item_count<>cardinality(p_media_ids) or video_count>1 or (video_count>0 and image_count>0) then
    raise exception 'media is unavailable or incompatible' using errcode = '42501';
  end if;
  post_kind:=case when video_count=1 then 'video' else 'image' end;

  insert into public.posts(author_id,post_type,body,visibility,is_anonymous,status)
  values(current_user_id,post_kind,post_body,'public',p_anonymous,'published')
  returning id into new_post_id;
  if p_anonymous then
    insert into public.anonymous_post_authors(post_id,author_id,public_alias)
    values(new_post_id,current_user_id,'Anonymous student');
  end if;
  update public.media set post_id=new_post_id where id=any(p_media_ids) and owner_id=current_user_id;
  return new_post_id;
end;
$$;

create function public.get_post_media(p_post_ids uuid[])
returns table(post_id uuid,media_id uuid,mime_type text,width integer,height integer,media_kind text)
language sql stable security definer set search_path = ''
as $$
  select m.post_id,m.id,m.mime_type,m.width,m.height,m.media_kind
  from public.media m where cardinality(p_post_ids)<=50 and m.post_id=any(p_post_ids)
    and public.can_read_media_object(m.bucket,m.object_key)
  order by m.created_at,m.id
$$;

create function public.get_media_storage_access(p_media_ids uuid[])
returns table(media_id uuid,bucket text,object_key text,mime_type text,media_kind text)
language sql stable security definer set search_path = ''
as $$
  select m.id,m.bucket,m.object_key,m.mime_type,m.media_kind
  from public.media m where cardinality(p_media_ids)<=200 and m.id=any(p_media_ids)
    and public.can_read_media_object(m.bucket,m.object_key)
$$;

create function public.delete_media_metadata(p_media_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare current_user_id uuid := auth.uid();
begin
  if current_user_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  delete from public.media where id=p_media_id and owner_id=current_user_id and post_id is null;
  return found;
end;
$$;

create or replace function public.report_room_listing(p_room_id uuid,p_reason text,p_details text default '')
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare current_user_id uuid := auth.uid();
begin
  if current_user_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_room_id is null or p_reason is null
      or p_reason not in ('spam','harassment','threats','personal_information','sexual_content','hate','misinformation','other')
      or p_details is null or char_length(p_details)>2000 then
    raise exception 'invalid report' using errcode = '22023';
  end if;
  if not exists(select 1 from public.rooms r where r.id=p_room_id and r.status='open' and r.author_id<>current_user_id) then
    raise exception 'listing unavailable' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(current_user_id::text||p_room_id::text,0));
  if exists(select 1 from public.reports report where report.reporter_id=current_user_id
    and report.target_type='room' and report.target_id=p_room_id) then
    return true;
  end if;
  if not public.consume_rate_limit('report') then
    raise exception 'report limit reached' using errcode = 'P0001';
  end if;
  insert into public.reports(reporter_id,target_type,target_id,reason,details)
  values(current_user_id,'room',p_room_id,p_reason,trim(p_details));
  return true;
end;
$$;

revoke all on function public.cancel_media_upload_intent(uuid) from public,anon;
revoke all on function public.finalize_media_upload(uuid) from public,anon;
revoke all on function public.create_media_post(uuid[],text,boolean) from public,anon;
revoke all on function public.get_post_media(uuid[]) from public;
revoke all on function public.get_media_storage_access(uuid[]) from public;
revoke all on function public.delete_media_metadata(uuid) from public,anon;
revoke all on function public.set_profile_avatar(uuid) from public,anon;
revoke all on function public.report_room_listing(uuid,text,text) from public,anon;
grant execute on function public.cancel_media_upload_intent(uuid) to authenticated;
grant execute on function public.finalize_media_upload(uuid) to authenticated;
grant execute on function public.create_media_post(uuid[],text,boolean) to authenticated;
grant execute on function public.get_post_media(uuid[]) to anon,authenticated;
grant execute on function public.get_media_storage_access(uuid[]) to anon,authenticated;
grant execute on function public.delete_media_metadata(uuid) to authenticated;
grant execute on function public.set_profile_avatar(uuid) to authenticated;
grant execute on function public.report_room_listing(uuid,text,text) to authenticated;
