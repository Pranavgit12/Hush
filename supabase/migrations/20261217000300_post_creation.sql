-- Anonymous posts are created through this function so authorship linkage
-- remains in a table with no client grants or policies.
create or replace function public.create_anonymous_post(p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  new_post_id uuid;
begin
  if current_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_body is null or char_length(trim(p_body)) not between 1 and 10000 then
    raise exception 'invalid post body' using errcode = '22023';
  end if;

  insert into public.posts (author_id, post_type, body, visibility, is_anonymous, status)
  values (current_user_id, 'text', trim(p_body), 'public', true, 'published')
  returning id into new_post_id;

  insert into public.anonymous_post_authors (post_id, author_id, public_alias)
  values (new_post_id, current_user_id, 'Anonymous student');

  return new_post_id;
end;
$$;

revoke all on function public.create_anonymous_post(text) from public, anon;
grant execute on function public.create_anonymous_post(text) to authenticated;
