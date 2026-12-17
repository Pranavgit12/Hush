-- Report intake, staff review, content removal, and storage cleanup use narrow
-- database functions. Browser clients cannot forge reports or audit entries.
create table public.moderation_media_cleanup (
  media_id uuid not null,
  bucket text not null check(bucket='hush-media'),
  object_key text not null,
  queued_at timestamptz not null default now(),
  primary key(bucket,object_key),
  unique(media_id,bucket,object_key)
);
alter table public.moderation_media_cleanup enable row level security;
revoke all on public.moderation_media_cleanup from anon,authenticated;
revoke insert,update,delete on public.reports from anon,authenticated;
grant select on public.reports to authenticated;
revoke insert,update,delete on public.moderation_actions from anon,authenticated;
grant select on public.moderation_actions to authenticated;
alter table public.moderation_actions drop constraint moderation_actions_action_type_check;
alter table public.moderation_actions add constraint moderation_actions_action_type_check
  check(action_type in ('remove_content','restore_content','warn_user','suspend_user','unsuspend_user','ban_user','dismiss_report','community_action','review_report'));

create function public.create_content_report(p_target_type text,p_target_id uuid,p_reason text,p_details text default '')
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  existing_report_id uuid;
  new_report_id uuid;
  target_is_available boolean := false;
begin
  if current_user_id is null then raise exception 'authentication required' using errcode = '28000'; end if;
  if p_target_id is null or p_target_type is null or p_target_type not in ('post','comment','profile','community','room','story')
      or p_reason is null or p_reason not in ('spam','harassment','threats','personal_information','sexual_content','hate','misinformation','other')
      or p_details is null or char_length(p_details)>2000 then
    raise exception 'invalid report' using errcode = '22023';
  end if;

  if p_target_type='post' then
    select exists(select 1 from public.posts post where post.id=p_target_id
      and post.author_id<>current_user_id and public.can_interact_with_post(post.id)) into target_is_available;
  elsif p_target_type='comment' then
    select exists(select 1 from public.comments comment where comment.id=p_target_id
      and comment.author_id<>current_user_id and public.can_interact_with_post(comment.post_id)) into target_is_available;
  elsif p_target_type='profile' then
    select exists(select 1 from public.profiles profile where profile.id=p_target_id and profile.id<>current_user_id
      and (profile.is_public or exists(select 1 from public.follows edge where
        (edge.follower_id=current_user_id and edge.followed_id=profile.id)
        or (edge.follower_id=profile.id and edge.followed_id=current_user_id)))) into target_is_available;
  elsif p_target_type='community' then
    select exists(select 1 from public.communities community where community.id=p_target_id
      and community.is_active and not community.is_private) into target_is_available;
  elsif p_target_type='room' then
    select exists(select 1 from public.rooms room where room.id=p_target_id
      and room.status='open' and room.author_id<>current_user_id) into target_is_available;
  elsif p_target_type='story' then
    select exists(select 1 from public.stories story where story.id=p_target_id
      and story.author_id<>current_user_id and public.can_view_story(story.id)) into target_is_available;
  end if;
  if not target_is_available then raise exception 'report target unavailable' using errcode = '42501'; end if;

  perform pg_advisory_xact_lock(hashtextextended(current_user_id::text||p_target_type||p_target_id::text,0));
  select report.id into existing_report_id from public.reports report
  where report.reporter_id=current_user_id and report.target_type=p_target_type
    and report.target_id=p_target_id and report.status in ('open','reviewing')
  limit 1;
  if existing_report_id is not null then return existing_report_id; end if;
  if not public.consume_rate_limit('report') then
    raise exception 'report limit reached' using errcode = 'P0001';
  end if;
  insert into public.reports(reporter_id,target_type,target_id,reason,details)
  values(current_user_id,p_target_type,p_target_id,p_reason,trim(p_details))
  returning id into new_report_id;
  return new_report_id;
end;
$$;

create function public.get_moderation_queue(p_status text default 'open',p_limit integer default 50)
returns table(report_id uuid,target_type text,target_id uuid,reason text,details text,status text,
  created_at timestamptz,reporter_id uuid,reporter_label text,target_author_id uuid,
  target_author_label text,target_summary text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_staff() then raise exception 'staff access required' using errcode = '42501'; end if;
  if p_status not in ('open','reviewing','actioned','dismissed','all') then
    raise exception 'invalid queue filter' using errcode = '22023';
  end if;
  return query
  select r.id,r.target_type,r.target_id,r.reason,r.details,r.status,r.created_at,r.reporter_id,
    coalesce(reporter.username,'Deleted student'),
    case r.target_type
      when 'post' then coalesce(anonymous_author.author_id,post.author_id)
      when 'comment' then comment.author_id
      when 'room' then room.author_id
      when 'story' then story.author_id
      when 'profile' then target_profile.id
      else null::uuid
    end,
    coalesce(target_author.username,'Deleted student'),
    case r.target_type
      when 'post' then left(coalesce(post.body,''),500)
      when 'comment' then left(coalesce(comment.body,''),500)
      when 'room' then left(concat_ws(' · ',room.title,room.location,room.description),500)
      when 'story' then left(coalesce(story.caption,''),500)
      when 'profile' then left(concat_ws(' · ',target_profile.full_name,target_profile.bio),500)
      when 'community' then left(concat_ws(' · ',community.name,community.description),500)
      else 'Unavailable content'
    end
  from public.reports r
  left join public.profiles reporter on reporter.id=r.reporter_id
  left join public.posts post on r.target_type='post' and post.id=r.target_id
  left join public.anonymous_post_authors anonymous_author on anonymous_author.post_id=post.id
  left join public.comments comment on r.target_type='comment' and comment.id=r.target_id
  left join public.rooms room on r.target_type='room' and room.id=r.target_id
  left join public.stories story on r.target_type='story' and story.id=r.target_id
  left join public.communities community on r.target_type='community' and community.id=r.target_id
  left join public.profiles target_profile on r.target_type='profile' and target_profile.id=r.target_id
  left join public.profiles target_author on target_author.id=case r.target_type
    when 'post' then coalesce(anonymous_author.author_id,post.author_id)
    when 'comment' then comment.author_id
    when 'room' then room.author_id
    when 'story' then story.author_id
    when 'profile' then target_profile.id
    else null::uuid end
  where (p_status='all' or r.status=p_status)
  order by r.created_at desc,r.id desc
  limit greatest(1,least(coalesce(p_limit,50),100));
end;
$$;

create function public.get_admin_stats()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_platform_staff() then raise exception 'staff access required' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users',(select count(*) from auth.users),
    'published_posts',(select count(*) from public.posts where status='published'),
    'open_reports',(select count(*) from public.reports where status in ('open','reviewing')),
    'active_communities',(select count(*) from public.communities where is_active)
  );
end;
$$;

create function public.start_content_report_review(p_report_id uuid,p_reason text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare current_user_id uuid := auth.uid(); moderator_label text; report_row public.reports%rowtype;
begin
  if current_user_id is null or not public.is_platform_staff() then
    raise exception 'staff access required' using errcode = '42501';
  end if;
  if p_report_id is null or p_reason is null or char_length(trim(p_reason)) not between 3 and 2000 then
    raise exception 'invalid review note' using errcode = '22023';
  end if;
  select * into report_row from public.reports r where r.id=p_report_id and r.status in ('open','reviewing') for update;
  if not found then raise exception 'report unavailable' using errcode = '42501'; end if;
  select profile.username into moderator_label from public.profiles profile where profile.id=current_user_id;
  update public.reports set status='reviewing' where id=report_row.id and status='open';
  insert into public.moderation_actions(moderator_id,moderator_label,action_type,target_type,target_id,reason,metadata)
  values(current_user_id,coalesce(moderator_label,'Staff user'),'review_report',report_row.target_type,report_row.target_id,
    trim(p_reason),jsonb_build_object('report_id',report_row.id));
  return true;
end;
$$;

create function public.resolve_content_report(p_report_id uuid,p_resolution text,p_reason text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  moderator_label text;
  report_row public.reports%rowtype;
  target_author uuid;
begin
  if current_user_id is null or not public.is_platform_staff() then
    raise exception 'staff access required' using errcode = '42501';
  end if;
  select profile.username into moderator_label from public.profiles profile where profile.id=current_user_id;
  moderator_label:=coalesce(moderator_label,'Staff user');
  if p_report_id is null or p_resolution is null or p_resolution not in ('dismiss','remove') or p_reason is null
      or char_length(trim(p_reason)) not between 3 and 2000 then
    raise exception 'invalid moderation action' using errcode = '22023';
  end if;
  select * into report_row from public.reports r where r.id=p_report_id and r.status in ('open','reviewing') for update;
  if not found then raise exception 'report unavailable' using errcode = '42501'; end if;

  if p_resolution='dismiss' then
    update public.reports set status='dismissed',resolved_at=now(),resolved_by=current_user_id where id=report_row.id;
    insert into public.moderation_actions(moderator_id,moderator_label,action_type,target_type,target_id,reason,metadata)
    values(current_user_id,moderator_label,'dismiss_report',report_row.target_type,report_row.target_id,trim(p_reason),jsonb_build_object('report_id',report_row.id));
    return true;
  end if;

  if report_row.target_type='post' then
    select post.author_id into target_author from public.posts post where post.id=report_row.target_id for update;
    if target_author is null then raise exception 'content unavailable' using errcode = '42501'; end if;
    insert into public.moderation_media_cleanup(media_id,bucket,object_key)
      select media.id,media.bucket,media.object_key from public.media media where media.post_id=report_row.target_id
      on conflict(bucket,object_key) do nothing;
    update public.posts set status='removed' where id=report_row.target_id;
  elsif report_row.target_type='comment' then
    delete from public.comments where id=report_row.target_id;
    if not found then raise exception 'content unavailable' using errcode = '42501'; end if;
  elsif report_row.target_type='room' then
    update public.rooms set status='removed' where id=report_row.target_id and status='open';
    if not found then raise exception 'content unavailable' using errcode = '42501'; end if;
  elsif report_row.target_type='story' then
    insert into public.moderation_media_cleanup(media_id,bucket,object_key)
      select media.id,media.bucket,media.object_key from public.stories story
      join public.media media on media.id=story.media_id where story.id=report_row.target_id
      on conflict(bucket,object_key) do nothing;
    delete from public.stories where id=report_row.target_id;
    if not found then raise exception 'content unavailable' using errcode = '42501'; end if;
  elsif report_row.target_type='community' then
    update public.communities set is_active=false where id=report_row.target_id and is_active;
    if not found then raise exception 'content unavailable' using errcode = '42501'; end if;
    insert into public.moderation_media_cleanup(media_id,bucket,object_key)
      select media.id,media.bucket,media.object_key from public.media media
      join public.posts post on post.id=media.post_id where post.community_id=report_row.target_id
      on conflict(bucket,object_key) do nothing;
    update public.posts set status='removed' where community_id=report_row.target_id and status='published';
  else
    raise exception 'profile removal requires a separate account action' using errcode = '22023';
  end if;

  update public.reports set status='actioned',resolved_at=now(),resolved_by=current_user_id where id=report_row.id;
  insert into public.moderation_actions(moderator_id,moderator_label,action_type,target_type,target_id,reason,metadata)
  values(current_user_id,moderator_label,'remove_content',report_row.target_type,report_row.target_id,trim(p_reason),jsonb_build_object('report_id',report_row.id));
  return true;
end;
$$;

create function public.get_pending_media_cleanup(p_limit integer default 100)
returns table(media_id uuid,bucket text,object_key text)
language sql security definer set search_path = ''
as $$
  select queue.media_id,queue.bucket,queue.object_key from public.moderation_media_cleanup queue
  order by queue.queued_at,queue.media_id limit greatest(1,least(coalesce(p_limit,100),200))
$$;

create function public.complete_media_cleanup(p_media_ids uuid[])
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
  delete from public.moderation_media_cleanup where media_id=any(p_media_ids);
  get diagnostics completed=row_count;
  return completed;
end;
$$;

revoke all on function public.create_content_report(text,uuid,text,text) from public,anon;
revoke all on function public.get_moderation_queue(text,integer) from public,anon;
revoke all on function public.get_admin_stats() from public,anon;
revoke all on function public.start_content_report_review(uuid,text) from public,anon;
revoke all on function public.resolve_content_report(uuid,text,text) from public,anon;
revoke all on function public.get_pending_media_cleanup(integer) from public,anon,authenticated;
revoke all on function public.complete_media_cleanup(uuid[]) from public,anon,authenticated;
grant execute on function public.create_content_report(text,uuid,text,text) to authenticated;
grant execute on function public.get_moderation_queue(text,integer) to authenticated;
grant execute on function public.get_admin_stats() to authenticated;
grant execute on function public.start_content_report_review(uuid,text) to authenticated;
grant execute on function public.resolve_content_report(uuid,text,text) to authenticated;
grant execute on function public.get_pending_media_cleanup(integer) to service_role;
grant execute on function public.complete_media_cleanup(uuid[]) to service_role;
