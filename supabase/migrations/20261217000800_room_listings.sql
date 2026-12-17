-- Room discovery returns a safe projection rather than exposing auth user IDs.
revoke select on public.rooms from anon,authenticated;

create function public.get_room_listings(
  p_room_type text default null,
  p_search text default null,
  p_budget_max integer default null,
  p_before_created_at timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 20
)
returns table (
  id uuid,
  title text,
  description text,
  location text,
  budget_min integer,
  budget_max integer,
  room_type text,
  contact_preference text,
  college_name text,
  author_label text,
  is_mine boolean,
  created_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  viewer_id uuid := auth.uid();
  page_size integer := least(greatest(coalesce(p_limit,20),1),50);
  search_term text := lower(trim(coalesce(p_search,'')));
begin
  if viewer_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_room_type is not null and p_room_type not in ('roommate','available_room','looking_for_room') then
    raise exception 'invalid room type' using errcode = '22023';
  end if;
  if p_budget_max is not null and p_budget_max < 0 then
    raise exception 'invalid budget' using errcode = '22023';
  end if;
  if char_length(search_term)>80 then
    raise exception 'search is too long' using errcode = '22023';
  end if;
  if (p_before_created_at is null) <> (p_before_id is null) then
    raise exception 'Cursor timestamp and ID must be provided together' using errcode = '22023';
  end if;

  return query
  select r.id,r.title,r.description,r.location,r.budget_min,r.budget_max,r.room_type,r.contact_preference,
    c.name,
    case when profile.is_public then coalesce(profile.username,'Hush student') else 'Hush student' end::text,
    r.author_id=viewer_id,
    r.created_at
  from public.rooms r
  left join public.profiles profile on profile.id=r.author_id
  left join public.colleges c on c.id=r.college_id and c.is_active
  where r.status='open'
    and (p_room_type is null or r.room_type=p_room_type)
    and (p_budget_max is null or r.budget_min is null or r.budget_min<=p_budget_max)
    and (search_term='' or position(search_term in lower(r.title||' '||r.description||' '||r.location))>0)
    and not exists(select 1 from public.blocks b where
      (b.blocker_id=viewer_id and b.blocked_id=r.author_id) or (b.blocker_id=r.author_id and b.blocked_id=viewer_id))
    and (p_before_created_at is null or (r.created_at,r.id)<(p_before_created_at,p_before_id))
  order by r.created_at desc,r.id desc
  limit page_size;
end;
$$;

revoke all on function public.get_room_listings(text,text,integer,timestamptz,uuid,integer) from public,anon;
grant execute on function public.get_room_listings(text,text,integer,timestamptz,uuid,integer) to authenticated;

create function public.close_room_listing(p_room_id uuid)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  update public.rooms set status='closed',updated_at=now()
  where id=p_room_id and author_id=current_user_id and status='open';
  return found;
end;
$$;

revoke all on function public.close_room_listing(uuid) from public,anon;
grant execute on function public.close_room_listing(uuid) to authenticated;

create function public.report_room_listing(p_room_id uuid, p_reason text, p_details text default '')
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if p_room_id is null or p_reason is null or p_reason not in ('spam','harassment','threats','personal_information','sexual_content','hate','misinformation','other')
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
  insert into public.reports(reporter_id,target_type,target_id,reason,details)
  values(current_user_id,'room',p_room_id,p_reason,trim(p_details));
  return true;
end;
$$;

revoke all on function public.report_room_listing(uuid,text,text) from public,anon;
grant execute on function public.report_room_listing(uuid,text,text) to authenticated;
