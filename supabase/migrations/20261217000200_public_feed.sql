-- Reviewed public feed projection: never return the author's UUID for anonymous posts.
-- Client roles cannot SELECT posts directly; this function is the only general feed surface.
create or replace function public.get_public_feed(
  p_before_published_at timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 20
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
  liked_by_me boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  page_size integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  viewer_id uuid := auth.uid();
begin
  if (p_before_published_at is null) <> (p_before_id is null) then
    raise exception 'Cursor timestamp and ID must be provided together' using errcode = '22023';
  end if;

  return query
  select
    p.id,
    case
      when p.is_anonymous then coalesce(anonymous_author.public_alias, 'Hush student')
      else coalesce(profile.username, 'Hush student')
    end as author_label,
    p.community_id,
    p.post_type,
    p.body,
    p.is_anonymous,
    p.published_at,
    coalesce(likes.total, 0)::bigint as like_count,
    coalesce(comments.total, 0)::bigint as comment_count,
    exists (select 1 from public.likes mine where mine.post_id = p.id and mine.user_id = viewer_id) as liked_by_me
  from public.posts p
  left join public.profiles profile on profile.id = p.author_id and not p.is_anonymous
  left join public.anonymous_post_authors anonymous_author on anonymous_author.post_id = p.id and p.is_anonymous
  left join lateral (
    select count(*)::bigint as total from public.likes l where l.post_id = p.id
  ) likes on true
  left join lateral (
    select count(*)::bigint as total from public.comments c where c.post_id = p.id
  ) comments on true
  where p.status = 'published'
    and p.published_at is not null
    and (
      p.visibility = 'public'
      or (p.visibility = 'followers' and (p.author_id = viewer_id or exists (
        select 1 from public.follows f where f.follower_id = viewer_id and f.followed_id = p.author_id
      )))
      or (p.visibility = 'community' and exists (
        select 1 from public.community_members member
        where member.community_id = p.community_id and member.user_id = viewer_id
      ))
    )
    and not exists (
      select 1 from public.blocks block_edge
      where (block_edge.blocker_id = viewer_id and block_edge.blocked_id = p.author_id)
         or (block_edge.blocker_id = p.author_id and block_edge.blocked_id = viewer_id)
    )
    and (p_before_published_at is null or (p.published_at, p.id) < (p_before_published_at, p_before_id))
  order by p.published_at desc, p.id desc
  limit page_size;
end;
$$;

revoke all on function public.get_public_feed(timestamptz, uuid, integer) from public;
grant execute on function public.get_public_feed(timestamptz, uuid, integer) to anon, authenticated;

