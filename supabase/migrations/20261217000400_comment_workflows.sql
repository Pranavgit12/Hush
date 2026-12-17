-- Keep nested reply integrity and comment author projection inside PostgreSQL.
revoke insert on public.comments from anon,authenticated;

create or replace function public.create_post_comment(p_post_id uuid, p_parent_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  new_comment_id uuid;
begin
  if current_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_body is null or char_length(trim(p_body)) not between 1 and 5000 then
    raise exception 'invalid comment body' using errcode = '22023';
  end if;
  if not public.can_interact_with_post(p_post_id) then
    raise exception 'post unavailable' using errcode = '42501';
  end if;
  if p_parent_id is not null and not exists (
    select 1 from public.comments c where c.id=p_parent_id and c.post_id=p_post_id
  ) then
    raise exception 'reply parent does not belong to post' using errcode = '22023';
  end if;

  insert into public.comments (post_id,author_id,parent_id,body)
  values (p_post_id,current_user_id,p_parent_id,trim(p_body))
  returning id into new_comment_id;
  return new_comment_id;
end;
$$;

create or replace function public.get_post_comments(p_post_id uuid, p_limit integer default 50)
returns table (
  id uuid,
  parent_id uuid,
  body text,
  created_at timestamptz,
  author_label text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  page_size integer := least(greatest(coalesce(p_limit,50),1),100);
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if not public.can_interact_with_post(p_post_id) then
    raise exception 'post unavailable' using errcode = '42501';
  end if;

  return query
  select c.id,c.parent_id,c.body,c.created_at,
    case when profile.is_public then profile.username else 'Hush student' end::text
  from public.comments c
  left join public.profiles profile on profile.id=c.author_id
  where c.post_id=p_post_id
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id=current_user_id and b.blocked_id=c.author_id)
         or (b.blocker_id=c.author_id and b.blocked_id=current_user_id)
    )
  order by c.created_at asc,c.id asc
  limit page_size;
end;
$$;

revoke all on function public.create_post_comment(uuid,uuid,text) from public,anon;
revoke all on function public.get_post_comments(uuid,integer) from public,anon;
grant execute on function public.create_post_comment(uuid,uuid,text) to authenticated;
grant execute on function public.get_post_comments(uuid,integer) to authenticated;
