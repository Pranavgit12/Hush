-- Polls are created and voted through transactional functions so clients cannot
-- bypass single-choice rules or read individual voters.
drop policy "post owner creates attributed posts" on public.posts;
create policy "post owner creates attributed posts" on public.posts
for insert to authenticated
with check (
  author_id=(select auth.uid()) and not is_anonymous and post_type<>'poll' and status in ('draft','published')
  and (community_id is null or exists(select 1 from public.community_members member
    where member.community_id=posts.community_id and member.user_id=(select auth.uid())))
);

drop policy "post owner edits attributed posts" on public.posts;
create policy "post owner edits attributed posts" on public.posts
for update to authenticated
using (author_id=(select auth.uid()) and not is_anonymous and post_type<>'poll')
with check (
  author_id=(select auth.uid()) and not is_anonymous and post_type<>'poll'
  and (community_id is null or exists(select 1 from public.community_members member
    where member.community_id=posts.community_id and member.user_id=(select auth.uid())))
);

revoke all on public.polls,public.poll_options,public.poll_votes from anon,authenticated;

create function public.create_community_poll(
  p_community_id uuid,p_body text,p_options text[],p_allow_multiple boolean,p_closes_at timestamptz default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  new_post_id uuid;
  option_count integer;
begin
  if current_user_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_community_id is null or p_body is null or char_length(trim(p_body)) not between 1 and 10000
      or p_options is null or cardinality(p_options) not between 2 and 10
      or array_position(p_options,null) is not null or p_allow_multiple is null
      or exists(select 1 from unnest(p_options) as choices(option_label)
        where char_length(trim(choices.option_label)) not between 1 and 180)
      or cardinality(p_options)<>(select count(distinct lower(trim(choices.option_label)))
        from unnest(p_options) as choices(option_label))
      or (p_closes_at is not null and (p_closes_at<=now() or p_closes_at>now()+interval '30 days')) then
    raise exception 'invalid poll details' using errcode = '22023';
  end if;
  if not exists(select 1 from public.communities c where c.id=p_community_id and c.is_active and not c.is_private)
      or not exists(select 1 from public.community_members m where m.community_id=p_community_id and m.user_id=current_user_id) then
    raise exception 'join this community before creating a poll' using errcode = '42501';
  end if;
  if not public.consume_rate_limit('poll_create') then
    raise exception 'poll creation limit reached' using errcode = 'P0001';
  end if;

  insert into public.posts(author_id,community_id,post_type,body,visibility,status)
  values(current_user_id,p_community_id,'poll',trim(p_body),'community','published')
  returning id into new_post_id;
  insert into public.polls(post_id,closes_at,allow_multiple)
  values(new_post_id,p_closes_at,p_allow_multiple);
  insert into public.poll_options(poll_post_id,label,position)
  select new_post_id,trim(option_label),(ordinality-1)::smallint
  from unnest(p_options) with ordinality as option_rows(option_label,ordinality);
  get diagnostics option_count=row_count;
  if option_count<>cardinality(p_options) then raise exception 'poll options could not be saved' using errcode = '22023'; end if;
  return new_post_id;
end;
$$;

create function public.cast_poll_vote(p_post_id uuid,p_option_ids uuid[])
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  multiple_choice boolean;
  poll_closes_at timestamptz;
  option_count integer;
  previous_count integer;
begin
  if current_user_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_post_id is null or p_option_ids is null or cardinality(p_option_ids) not between 1 and 10
      or array_position(p_option_ids,null) is not null
      or cardinality(p_option_ids)<>(select count(distinct selected.option_id)
        from unnest(p_option_ids) as selected(option_id)) then
    raise exception 'invalid poll vote' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(current_user_id::text||p_post_id::text,0));
  select poll.allow_multiple,poll.closes_at into multiple_choice,poll_closes_at
  from public.polls poll join public.posts post on post.id=poll.post_id
  where poll.post_id=p_post_id and post.status='published' and public.can_interact_with_post(post.id)
  for update of poll;
  if not found then raise exception 'poll unavailable' using errcode = '42501'; end if;
  if poll_closes_at is not null and poll_closes_at<=now() then
    raise exception 'poll is closed' using errcode = 'P0001';
  end if;
  if not multiple_choice and cardinality(p_option_ids)<>1 then
    raise exception 'choose one option' using errcode = '22023';
  end if;
  select count(*) into option_count from public.poll_options option_row
  where option_row.poll_post_id=p_post_id and option_row.id=any(p_option_ids);
  if option_count<>cardinality(p_option_ids) then raise exception 'poll option unavailable' using errcode = '22023'; end if;
  select count(*) into previous_count from public.poll_votes vote
  where vote.poll_post_id=p_post_id and vote.user_id=current_user_id;
  if previous_count>0 and not multiple_choice then raise exception 'already voted' using errcode = 'P0001'; end if;
  if not public.consume_rate_limit('poll_vote') then
    raise exception 'poll vote limit reached' using errcode = 'P0001';
  end if;
  insert into public.poll_votes(poll_post_id,option_id,user_id)
  select p_post_id,selected.option_id,current_user_id
  from unnest(p_option_ids) as selected(option_id);
  return true;
end;
$$;

create function public.get_poll_results(p_post_ids uuid[])
returns table(post_id uuid,closes_at timestamptz,allow_multiple boolean,total_votes bigint,
  option_id uuid,label text,position smallint,vote_count bigint,voted_by_me boolean,is_closed boolean)
language sql stable security definer set search_path = ''
as $$
  select poll.post_id,poll.closes_at,poll.allow_multiple,
    (select count(distinct vote.user_id) from public.poll_votes vote where vote.poll_post_id=poll.post_id),
    option_row.id,option_row.label,option_row.position,
    count(vote.user_id)::bigint,
    coalesce(bool_or(vote.user_id=(select auth.uid())),false),
    poll.closes_at is not null and poll.closes_at<=now()
  from public.polls poll
  join public.posts post on post.id=poll.post_id and post.status='published'
  join public.poll_options option_row on option_row.poll_post_id=poll.post_id
  left join public.poll_votes vote on vote.poll_post_id=poll.post_id and vote.option_id=option_row.id
  where p_post_ids is not null and cardinality(p_post_ids)<=50 and poll.post_id=any(p_post_ids)
    and public.can_interact_with_post(post.id)
  group by poll.post_id,poll.closes_at,poll.allow_multiple,option_row.id,option_row.label,option_row.position
  order by poll.post_id,option_row.position
$$;

revoke all on function public.create_community_poll(uuid,text,text[],boolean,timestamptz) from public,anon;
revoke all on function public.cast_poll_vote(uuid,uuid[]) from public,anon;
revoke all on function public.get_poll_results(uuid[]) from public;
grant execute on function public.create_community_poll(uuid,text,text[],boolean,timestamptz) to authenticated;
grant execute on function public.cast_poll_vote(uuid,uuid[]) to authenticated;
grant execute on function public.get_poll_results(uuid[]) to anon,authenticated;
