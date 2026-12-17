-- Story visibility, reactions, and close-friends access stay inside reviewed RPCs.
create table public.story_close_friends (
  owner_id uuid not null references auth.users(id) on delete cascade,
  friend_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(owner_id,friend_id),
  check(owner_id<>friend_id)
);

create table public.story_reactions (
  story_id uuid not null references public.stories(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null check(reaction in ('❤️','😂','🔥','👏','😮')),
  created_at timestamptz not null default now(),
  primary key(story_id,user_id)
);
create index story_reactions_user_idx on public.story_reactions(user_id,created_at desc);

alter table public.story_close_friends enable row level security;
alter table public.story_reactions enable row level security;
revoke all on public.story_close_friends,public.story_reactions,public.story_views,public.stories from anon,authenticated;

create function public.can_view_story(p_story_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists(
    select 1 from public.stories s
    where s.id=p_story_id and s.expires_at>now()
      and not exists(select 1 from public.blocks b where
        (b.blocker_id=(select auth.uid()) and b.blocked_id=s.author_id)
        or (b.blocker_id=s.author_id and b.blocked_id=(select auth.uid())))
      and (
        s.author_id=(select auth.uid())
        or s.visibility='everyone'
        or (s.visibility='followers' and exists(select 1 from public.follows f
          where f.follower_id=(select auth.uid()) and f.followed_id=s.author_id))
        or (s.visibility='college' and exists(select 1 from public.profiles viewer
          join public.profiles author on author.id=s.author_id
          where viewer.id=(select auth.uid()) and viewer.college_id=author.college_id and viewer.college_id is not null))
        or (s.visibility='close_friends' and exists(select 1 from public.story_close_friends cf
          where cf.owner_id=s.author_id and cf.friend_id=(select auth.uid())))
      )
  )
$$;

create function public.set_story_close_friends(p_usernames text[])
returns integer
language plpgsql security definer set search_path = ''
as $$
declare current_user_id uuid := auth.uid(); inserted_count integer; requested_count integer;
begin
  if current_user_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_usernames is null or cardinality(p_usernames)>50
      or exists(select 1 from unnest(p_usernames) as names(username)
        where names.username is null or names.username !~ '^[a-zA-Z0-9_]{3,24}$')
      or cardinality(p_usernames)<>(select count(distinct lower(names.username))
        from unnest(p_usernames) as names(username)) then
    raise exception 'invalid close friends list' using errcode = '22023';
  end if;
  requested_count:=cardinality(p_usernames);
  if exists(select 1 from unnest(p_usernames) as names(username)
    left join public.profiles p on lower(p.username)=lower(names.username)
    where p.id is null or p.id=current_user_id
      or exists(select 1 from public.blocks b where
        (b.blocker_id=current_user_id and b.blocked_id=p.id)
        or (b.blocker_id=p.id and b.blocked_id=current_user_id))) then
    raise exception 'close friends list contains an unavailable profile' using errcode = '22023';
  end if;
  delete from public.story_close_friends where owner_id=current_user_id;
  insert into public.story_close_friends(owner_id,friend_id)
    select current_user_id,p.id from unnest(p_usernames) as names(username)
    join public.profiles p on lower(p.username)=lower(names.username);
  get diagnostics inserted_count=row_count;
  if inserted_count<>requested_count then raise exception 'close friends list could not be saved' using errcode = '22023'; end if;
  return inserted_count;
end;
$$;

create function public.get_story_close_friends()
returns table(username text)
language sql stable security definer set search_path = ''
as $$
  select p.username from public.story_close_friends cf
  join public.profiles p on p.id=cf.friend_id
  where cf.owner_id=(select auth.uid()) order by lower(p.username)
$$;

create function public.create_story(p_media_id uuid,p_caption text,p_visibility text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare current_user_id uuid := auth.uid(); new_story_id uuid;
begin
  if current_user_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_media_id is null or p_caption is null or char_length(p_caption)>500
      or p_visibility not in ('everyone','followers','college','close_friends') then
    raise exception 'invalid story' using errcode = '22023';
  end if;
  if not exists(select 1 from public.media m where m.id=p_media_id and m.owner_id=current_user_id
      and m.media_kind='story' and m.post_id is null) then
    raise exception 'story media is unavailable' using errcode = '42501';
  end if;
  insert into public.stories(author_id,media_id,caption,visibility)
  values(current_user_id,p_media_id,trim(p_caption),p_visibility)
  returning id into new_story_id;
  return new_story_id;
end;
$$;

create function public.get_active_stories(p_limit integer default 50)
returns table(story_id uuid,media_id uuid,bucket text,object_key text,mime_type text,
  author_label text,caption text,visibility text,created_at timestamptz,expires_at timestamptz,
  viewed_by_me boolean,is_mine boolean)
language sql stable security definer set search_path = ''
as $$
  select s.id,m.id,m.bucket,m.object_key,m.mime_type,
    case when p.is_public then p.username else 'Hush student' end,
    s.caption,s.visibility,s.created_at,s.expires_at,
    exists(select 1 from public.story_views v where v.story_id=s.id and v.viewer_id=(select auth.uid())),
    s.author_id=(select auth.uid())
  from public.stories s
  join public.media m on m.id=s.media_id and m.media_kind='story'
  join public.profiles p on p.id=s.author_id
  where s.expires_at>now() and public.can_view_story(s.id)
  order by (s.author_id=(select auth.uid())) desc,s.created_at desc,s.id desc
  limit greatest(1,least(coalesce(p_limit,50),100))
$$;

create function public.mark_story_viewed(p_story_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare current_user_id uuid := auth.uid();
begin
  if current_user_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if not public.can_view_story(p_story_id) then raise exception 'story unavailable' using errcode = '42501'; end if;
  if exists(select 1 from public.stories s where s.id=p_story_id and s.author_id=current_user_id) then return true; end if;
  insert into public.story_views(story_id,viewer_id) values(p_story_id,current_user_id)
  on conflict(story_id,viewer_id) do nothing;
  return true;
end;
$$;

create function public.react_to_story(p_story_id uuid,p_reaction text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare current_user_id uuid := auth.uid(); story_author_id uuid;
begin
  if current_user_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_reaction not in ('❤️','😂','🔥','👏','😮') or not public.can_view_story(p_story_id) then
    raise exception 'story or reaction unavailable' using errcode = '42501';
  end if;
  if not public.consume_rate_limit('story_reaction') then
    raise exception 'story reaction limit reached' using errcode = 'P0001';
  end if;
  select s.author_id into story_author_id from public.stories s where s.id=p_story_id;
  if story_author_id=current_user_id then raise exception 'cannot react to own story' using errcode = '22023'; end if;
  insert into public.story_reactions(story_id,user_id,reaction) values(p_story_id,current_user_id,p_reaction)
  on conflict(story_id,user_id) do update set reaction=excluded.reaction,created_at=now()
    where public.story_reactions.reaction is distinct from excluded.reaction;
  if not found then return true; end if;
  insert into public.notifications(recipient_id,actor_id,notification_type,entity_type,entity_id,payload)
    values(story_author_id,current_user_id,'story_reaction','story',p_story_id,jsonb_build_object('reaction',p_reaction));
  return true;
end;
$$;

create function public.delete_story(p_story_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare current_user_id uuid := auth.uid();
begin
  if current_user_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  delete from public.stories where id=p_story_id and author_id=current_user_id;
  return found;
end;
$$;

create function public.get_expired_story_media(p_limit integer default 100)
returns table(media_id uuid,bucket text,object_key text)
language sql security definer set search_path = ''
as $$
  select m.id,m.bucket,m.object_key
  from public.stories s join public.media m on m.id=s.media_id
  where s.expires_at<=now()
  order by s.expires_at,s.id
  limit greatest(1,least(coalesce(p_limit,100),200))
$$;

create function public.purge_expired_story_media(p_media_ids uuid[])
returns integer
language plpgsql security definer set search_path = ''
as $$
declare deleted_media integer;
begin
  if p_media_ids is null or cardinality(p_media_ids)>200 then
    raise exception 'invalid media batch' using errcode = '22023';
  end if;
  delete from public.stories s using public.media m
    where m.id=s.media_id and m.id=any(p_media_ids) and s.expires_at<=now();
  delete from public.media m where m.id=any(p_media_ids)
    and m.media_kind='story' and m.post_id is null
    and not exists(select 1 from public.stories s where s.media_id=m.id);
  get diagnostics deleted_media=row_count;
  return deleted_media;
end;
$$;

-- Expiry cleanup must remove storage objects before deleting their metadata.
revoke all on function public.delete_expired_stories() from service_role;

create or replace function public.can_read_media_object(target_bucket text,target_name text)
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
            and (p.visibility='public'
              or (p.visibility='followers' and (p.author_id=(select auth.uid()) or exists(
                select 1 from public.follows f where f.follower_id=(select auth.uid()) and f.followed_id=p.author_id)))
              or (p.visibility='community' and exists(select 1 from public.community_members member
                where member.community_id=p.community_id and member.user_id=(select auth.uid())))
            ) and not exists(select 1 from public.blocks b where
              (b.blocker_id=(select auth.uid()) and b.blocked_id=p.author_id)
              or (b.blocker_id=p.author_id and b.blocked_id=(select auth.uid())))
        ))
        or (m.media_kind='story' and exists(select 1 from public.stories s
          where s.media_id=m.id and public.can_view_story(s.id)))
      )
  )
$$;

revoke all on function public.can_view_story(uuid) from public;
grant execute on function public.can_view_story(uuid) to anon,authenticated;
revoke all on function public.set_story_close_friends(text[]) from public,anon;
revoke all on function public.get_story_close_friends() from public,anon;
revoke all on function public.create_story(uuid,text,text) from public,anon;
revoke all on function public.get_active_stories(integer) from public;
revoke all on function public.mark_story_viewed(uuid) from public,anon;
revoke all on function public.react_to_story(uuid,text) from public,anon;
revoke all on function public.delete_story(uuid) from public,anon;
revoke all on function public.get_expired_story_media(integer) from public,anon,authenticated;
revoke all on function public.purge_expired_story_media(uuid[]) from public,anon,authenticated;
grant execute on function public.set_story_close_friends(text[]) to authenticated;
grant execute on function public.get_story_close_friends() to authenticated;
grant execute on function public.create_story(uuid,text,text) to authenticated;
grant execute on function public.get_active_stories(integer) to anon,authenticated;
grant execute on function public.mark_story_viewed(uuid) to authenticated;
grant execute on function public.react_to_story(uuid,text) to authenticated;
grant execute on function public.delete_story(uuid) to authenticated;
grant execute on function public.get_expired_story_media(integer) to service_role;
grant execute on function public.purge_expired_story_media(uuid[]) to service_role;
