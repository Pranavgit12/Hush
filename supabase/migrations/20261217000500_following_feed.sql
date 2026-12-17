-- Replace the feed RPC to add a Following filter and safe relationship state.
drop function public.get_public_feed(timestamptz,uuid,integer);

create function public.get_public_feed(
  p_before_published_at timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 20,
  p_following_only boolean default false
)
returns table (
  id uuid,
  author_label text,
  community_id uuid,
  post_type text,
  body text,
  is_anonymous boolean,
  published_at timestamptz,
  like_count bigint,
  comment_count bigint,
  liked_by_me boolean,
  followed_by_me boolean,
  can_follow_author boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  page_size integer := least(greatest(coalesce(p_limit,20),1),50);
  viewer_id uuid := auth.uid();
begin
  if (p_before_published_at is null) <> (p_before_id is null) then
    raise exception 'Cursor timestamp and ID must be provided together' using errcode = '22023';
  end if;
  if coalesce(p_following_only,false) and viewer_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  return query
  select
    p.id,
    case
      when p.is_anonymous then coalesce(anonymous_author.public_alias,'Anonymous student')
      when profile.is_public then coalesce(profile.username,'Hush student')
      else 'Hush student'
    end as author_label,
    p.community_id,p.post_type,p.body,p.is_anonymous,p.published_at,
    coalesce(likes.total,0)::bigint,
    coalesce(comments.total,0)::bigint,
    exists(select 1 from public.likes mine where mine.post_id=p.id and mine.user_id=viewer_id),
    exists(select 1 from public.follows mine where mine.follower_id=viewer_id and mine.followed_id=p.author_id),
    coalesce((not p.is_anonymous and viewer_id is not null and profile.is_public and profile.id<>viewer_id
      and coalesce(author_settings.profile_discoverable,true)
      and not exists(select 1 from public.blocks b where
        (b.blocker_id=viewer_id and b.blocked_id=p.author_id) or (b.blocker_id=p.author_id and b.blocked_id=viewer_id))),false)
  from public.posts p
  left join public.profiles profile on profile.id=p.author_id and not p.is_anonymous
  left join public.user_settings author_settings on author_settings.user_id=p.author_id
  left join public.anonymous_post_authors anonymous_author on anonymous_author.post_id=p.id and p.is_anonymous
  left join lateral (select count(*)::bigint as total from public.likes l where l.post_id=p.id) likes on true
  left join lateral (select count(*)::bigint as total from public.comments c where c.post_id=p.id) comments on true
  where p.status='published' and p.published_at is not null
    and (
      p.visibility='public'
      or (p.visibility='followers' and (p.author_id=viewer_id or exists(
        select 1 from public.follows f where f.follower_id=viewer_id and f.followed_id=p.author_id
      )))
      or (p.visibility='community' and exists(
        select 1 from public.community_members member where member.community_id=p.community_id and member.user_id=viewer_id
      ))
    )
    and (not coalesce(p_following_only,false) or p.author_id=viewer_id or exists(
      select 1 from public.follows f where f.follower_id=viewer_id and f.followed_id=p.author_id
    ))
    and not exists(select 1 from public.blocks b where
      (b.blocker_id=viewer_id and b.blocked_id=p.author_id) or (b.blocker_id=p.author_id and b.blocked_id=viewer_id))
    and (p_before_published_at is null or (p.published_at,p.id)<(p_before_published_at,p_before_id))
  order by p.published_at desc,p.id desc
  limit page_size;
end;
$$;

revoke all on function public.get_public_feed(timestamptz,uuid,integer,boolean) from public;
grant execute on function public.get_public_feed(timestamptz,uuid,integer,boolean) to anon,authenticated;

-- Prevent direct follow inserts from bypassing profile visibility and block checks.
revoke insert on public.follows from anon,authenticated;

create or replace function public.set_follow_by_username(p_username text, p_following boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  target_user_id uuid;
begin
  if current_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_username is null or p_username !~ '^[a-zA-Z0-9_]{3,24}$' or p_following is null then
    raise exception 'invalid follow request' using errcode = '22023';
  end if;

  select profile.id into target_user_id from public.profiles profile
  where lower(profile.username)=lower(p_username);
  if target_user_id is null or target_user_id=current_user_id then
    raise exception 'profile unavailable' using errcode = '22023';
  end if;

  if p_following then
    if not exists(
      select 1 from public.profiles profile
      left join public.user_settings settings on settings.user_id=profile.id
      where profile.id=target_user_id and profile.is_public and coalesce(settings.profile_discoverable,true)
    ) or exists(select 1 from public.blocks b where
      (b.blocker_id=current_user_id and b.blocked_id=target_user_id)
      or (b.blocker_id=target_user_id and b.blocked_id=current_user_id)) then
      raise exception 'profile unavailable' using errcode = '42501';
    end if;
    insert into public.follows(follower_id,followed_id) values(current_user_id,target_user_id)
    on conflict(follower_id,followed_id) do nothing;
    return true;
  end if;

  delete from public.follows where follower_id=current_user_id and followed_id=target_user_id;
  return false;
end;
$$;

revoke all on function public.set_follow_by_username(text,boolean) from public,anon;
grant execute on function public.set_follow_by_username(text,boolean) to authenticated;
