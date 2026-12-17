-- Hush Phase 1: relational foundation for a fresh Supabase project.
-- Anonymous linkage is deliberately separate from client-readable post projections.
create extension if not exists pgcrypto with schema extensions;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end;
$$;

create or replace function public.is_platform_staff()
returns boolean language sql stable security invoker set search_path = '' as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role' in ('admin', 'moderator'), false);
$$;

create table public.colleges (
  id uuid primary key default extensions.gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 160),
  normalized_name text generated always as (lower(trim(name))) stored unique,
  domain text check (domain is null or domain ~ '^[a-z0-9.-]+$'),
  website_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (username ~ '^[a-zA-Z0-9_]{3,24}$'),
  full_name text not null check (char_length(trim(full_name)) between 2 and 80),
  bio text not null default '' check (char_length(bio) <= 280),
  college_id uuid references public.colleges(id) on delete set null,
  course text, branch text,
  study_year smallint check (study_year is null or study_year between 1 and 12),
  avatar_media_id uuid,
  is_public boolean not null default true,
  college_verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_username_lower_uidx on public.profiles (lower(username));
create index profiles_college_id_idx on public.profiles (college_id) where college_id is not null;

create table public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'system' check (theme in ('system','light','dark')),
  feed_default text not null default 'discovery' check (feed_default in ('discovery','following')),
  profile_discoverable boolean not null default true,
  story_visibility text not null default 'followers' check (story_visibility in ('everyone','followers','college','close_friends')),
  push_enabled boolean not null default true,
  email_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.communities (
  id uuid primary key default extensions.gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  name text not null check (char_length(trim(name)) between 2 and 80),
  description text not null default '' check (char_length(description) <= 1000),
  category text not null,
  college_id uuid references public.colleges(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  is_private boolean not null default false,
  is_active boolean not null default true,
  rules jsonb not null default '[]'::jsonb check (jsonb_typeof(rules) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index communities_category_idx on public.communities (category,name) where is_active;
create index communities_college_idx on public.communities (college_id) where college_id is not null;

create table public.community_members (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_role text not null default 'member' check (member_role in ('member','moderator','owner')),
  joined_at timestamptz not null default now(),
  primary key (community_id,user_id)
);
create index community_members_user_idx on public.community_members (user_id,joined_at desc);

create table public.rooms (
  id uuid primary key default extensions.gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  college_id uuid references public.colleges(id) on delete set null,
  title text not null check (char_length(trim(title)) between 5 and 120),
  description text not null default '' check (char_length(description) <= 3000),
  location text not null check (char_length(trim(location)) between 2 and 180),
  budget_min integer check (budget_min is null or budget_min >= 0),
  budget_max integer check (budget_max is null or budget_max >= 0),
  room_type text not null check (room_type in ('roommate','available_room','looking_for_room')),
  contact_preference text not null check (contact_preference in ('platform','email','phone')),
  status text not null default 'open' check (status in ('open','closed','removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (budget_min is null or budget_max is null or budget_min <= budget_max)
);
create index rooms_discovery_idx on public.rooms (college_id,created_at desc) where status = 'open';

create table public.posts (
  id uuid primary key default extensions.gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  community_id uuid references public.communities(id) on delete set null,
  post_type text not null default 'text' check (post_type in ('text','image','video','poll','room')),
  body text not null default '' check (char_length(body) <= 10000),
  visibility text not null default 'public' check (visibility in ('public','followers','community')),
  is_anonymous boolean not null default false,
  status text not null default 'published' check (status in ('draft','published','hidden','removed')),
  reply_to_id uuid references public.posts(id) on delete cascade,
  room_listing_id uuid references public.rooms(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (visibility <> 'community' or community_id is not null),
  check (char_length(trim(body)) > 0 or post_type in ('image','video','poll','room'))
);
create index posts_feed_cursor_idx on public.posts (published_at desc,id desc) where status = 'published';
create index posts_author_cursor_idx on public.posts (author_id,created_at desc,id desc);
create index posts_community_cursor_idx on public.posts (community_id,published_at desc,id desc) where status = 'published';
create index posts_reply_idx on public.posts (reply_to_id,created_at,id) where reply_to_id is not null;

-- No client policies or grants: moderation server workflows only.
create table public.anonymous_post_authors (
  post_id uuid primary key references public.posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  public_alias text not null,
  created_at timestamptz not null default now()
);
create index anonymous_authors_author_idx on public.anonymous_post_authors (author_id,created_at desc);

create table public.media (
  id uuid primary key default extensions.gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  storage_provider text not null default 'supabase' check (storage_provider in ('supabase','r2')),
  bucket text not null,
  object_key text not null,
  media_kind text not null check (media_kind in ('avatar','image','video','story')),
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm')),
  byte_size bigint not null check (byte_size between 1 and 104857600),
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  duration_seconds numeric(8,2),
  thumbnail_object_key text,
  created_at timestamptz not null default now(),
  unique (storage_provider,bucket,object_key)
);
create index media_owner_created_idx on public.media (owner_id,created_at desc);
create index media_post_idx on public.media (post_id) where post_id is not null;
alter table public.profiles add constraint profiles_avatar_media_fk
  foreign key (avatar_media_id) references public.media(id) on delete set null deferrable initially deferred;

create table public.likes (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id,post_id)
);
create index likes_post_idx on public.likes (post_id,created_at desc);

create table public.comments (
  id uuid primary key default extensions.gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index comments_post_cursor_idx on public.comments (post_id,created_at,id);
create index comments_parent_idx on public.comments (parent_id,created_at) where parent_id is not null;

create table public.follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  followed_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id,followed_id),
  check (follower_id <> followed_id)
);
create index follows_followed_idx on public.follows (followed_id,created_at desc);

create table public.bookmarks (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id,post_id)
);
create index bookmarks_user_cursor_idx on public.bookmarks (user_id,created_at desc,post_id);

create table public.stories (
  id uuid primary key default extensions.gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  media_id uuid not null unique references public.media(id) on delete cascade,
  caption text not null default '' check (char_length(caption) <= 500),
  visibility text not null default 'followers' check (visibility in ('everyone','followers','college','close_friends')),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now(),
  check (expires_at <= created_at + interval '24 hours' and expires_at > created_at)
);
create index stories_active_idx on public.stories (expires_at,author_id);

create table public.story_views (
  story_id uuid not null references public.stories(id) on delete cascade,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (story_id,viewer_id)
);

create table public.polls (
  post_id uuid primary key references public.posts(id) on delete cascade,
  closes_at timestamptz,
  allow_multiple boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.poll_options (
  id uuid primary key default extensions.gen_random_uuid(),
  poll_post_id uuid not null references public.polls(post_id) on delete cascade,
  label text not null check (char_length(trim(label)) between 1 and 180),
  position smallint not null check (position between 0 and 19),
  unique (poll_post_id,position),
  unique (id,poll_post_id)
);
create table public.poll_votes (
  poll_post_id uuid not null references public.polls(post_id) on delete cascade,
  option_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (option_id,user_id),
  foreign key (option_id,poll_post_id) references public.poll_options(id,poll_post_id) on delete cascade
);
create index poll_votes_user_idx on public.poll_votes (user_id,poll_post_id);

create table public.notifications (
  id uuid primary key default extensions.gen_random_uuid(),
  recipient_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  notification_type text not null check (notification_type in ('follow','like','comment','reply','mention','community','story_reaction','system')),
  entity_type text,
  entity_id uuid,
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_inbox_idx on public.notifications (recipient_id,created_at desc,id desc);

create table public.reports (
  id uuid primary key default extensions.gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('post','comment','profile','community','room','story')),
  target_id uuid not null,
  reason text not null check (reason in ('spam','harassment','threats','personal_information','sexual_content','hate','misinformation','other')),
  details text not null default '' check (char_length(details) <= 2000),
  status text not null default 'open' check (status in ('open','reviewing','actioned','dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null
);
create index reports_queue_idx on public.reports (status,created_at) where status in ('open','reviewing');
create unique index reports_one_open_per_reporter_target_uidx on public.reports (reporter_id,target_type,target_id) where status in ('open','reviewing');

create table public.blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id,blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id,blocker_id);

create table public.moderation_actions (
  id uuid primary key default extensions.gen_random_uuid(),
  moderator_id uuid references auth.users(id) on delete set null,
  moderator_label text not null default 'Deleted moderator',
  action_type text not null check (action_type in ('remove_content','restore_content','warn_user','suspend_user','unsuspend_user','ban_user','dismiss_report','community_action')),
  target_type text not null,
  target_id uuid not null,
  reason text not null check (char_length(trim(reason)) between 3 and 2000),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);
create index moderation_actions_target_idx on public.moderation_actions (target_type,target_id,created_at desc);

create or replace function public.prepare_published_post()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'published' then
    if tg_op = 'INSERT' then
      new.published_at := now();
    elsif old.status is distinct from 'published' then
      new.published_at := now();
    end if;
  end if;
  return new;
end;
$$;
create trigger posts_prepare_publish before insert or update on public.posts
  for each row execute function public.prepare_published_post();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare base_name text; candidate text;
begin
  base_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'username'),''),'student_' || substr(replace(new.id::text,'-',''),1,12));
  candidate := left(regexp_replace(base_name,'[^a-zA-Z0-9_]','','g'),24);
  if length(candidate) < 3 then candidate := 'student_' || substr(replace(new.id::text,'-',''),1,12); end if;
  insert into public.profiles (id,username,full_name)
    values (new.id,candidate,coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'),''),'Hush student'))
    on conflict (id) do nothing;
  insert into public.user_settings (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

do $$
declare t text;
begin
  foreach t in array array['profiles','user_settings','communities','community_members','rooms','posts','anonymous_post_authors','media','likes','comments','follows','bookmarks','stories','story_views','polls','poll_options','poll_votes','notifications','reports','blocks','moderation_actions'] loop
    execute format('alter table public.%I enable row level security',t);
  end loop;
end;
$$;

revoke all on public.anonymous_post_authors,public.reports,public.moderation_actions from anon,authenticated;
grant select on public.colleges to anon,authenticated;
grant select on public.communities to anon,authenticated;
grant select on public.profiles to authenticated;
revoke insert,update,delete on public.profiles from anon,authenticated;
grant update (username,full_name,bio,college_id,course,branch,study_year,avatar_media_id,is_public) on public.profiles to authenticated;
grant select,insert,update,delete on public.user_settings,public.community_members,public.rooms,public.media,public.likes,public.comments,public.follows,public.bookmarks,public.stories,public.story_views,public.polls,public.poll_options,public.poll_votes,public.notifications,public.blocks to authenticated;
grant select on public.posts to authenticated;
grant insert (id,author_id,community_id,post_type,body,visibility,status,reply_to_id,room_listing_id) on public.posts to authenticated;
grant update (community_id,post_type,body,visibility,status,reply_to_id,room_listing_id) on public.posts to authenticated;
grant select,insert,update on public.reports to authenticated;
grant select,insert on public.moderation_actions to authenticated;

create policy "active colleges are readable" on public.colleges for select to anon,authenticated using (is_active);
create policy "profiles readable when public or self" on public.profiles for select to authenticated using (is_public or id=(select auth.uid()) or (select public.is_platform_staff()));
create policy "profile owner updates own row" on public.profiles for update to authenticated using (id=(select auth.uid())) with check (id=(select auth.uid()));
create policy "settings owner reads own" on public.user_settings for select to authenticated using (user_id=(select auth.uid()));
create policy "settings owner inserts own" on public.user_settings for insert to authenticated with check (user_id=(select auth.uid()));
create policy "settings owner updates own" on public.user_settings for update to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
create policy "active public communities readable" on public.communities for select to anon,authenticated using (is_active and not is_private);
create policy "memberships readable by self or mods" on public.community_members for select to authenticated using (user_id=(select auth.uid()) or exists(select 1 from public.community_members mine where mine.community_id=community_members.community_id and mine.user_id=(select auth.uid()) and mine.member_role in ('moderator','owner')) or (select public.is_platform_staff()));
create policy "user joins as member" on public.community_members for insert to authenticated with check (user_id=(select auth.uid()) and member_role='member');
create policy "user leaves own membership" on public.community_members for delete to authenticated using (user_id=(select auth.uid()) and member_role='member');

-- Direct post reads are owner-only. Public feeds must use a safe projection RPC that hides anonymous author IDs.
create policy "post owner reads own posts" on public.posts for select to authenticated using (author_id=(select auth.uid()) or (select public.is_platform_staff()));
create policy "post owner creates attributed posts" on public.posts for insert to authenticated with check (author_id=(select auth.uid()) and not is_anonymous and status in ('draft','published'));
create policy "post owner edits attributed posts" on public.posts for update to authenticated using (author_id=(select auth.uid()) and not is_anonymous) with check (author_id=(select auth.uid()) and not is_anonymous);
create policy "post owner deletes own posts" on public.posts for delete to authenticated using (author_id=(select auth.uid()) or (select public.is_platform_staff()));
create policy "media owner manages media" on public.media for all to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create policy "users read own likes" on public.likes for select to authenticated using (user_id=(select auth.uid()));
create or replace function public.can_interact_with_post(target_post_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.posts p
    where p.id=target_post_id
      and p.status='published'
      and (
        p.visibility='public'
        or (p.visibility='followers' and (p.author_id=(select auth.uid()) or exists (
          select 1 from public.follows f where f.follower_id=(select auth.uid()) and f.followed_id=p.author_id
        )))
        or (p.visibility='community' and exists (
          select 1 from public.community_members member
          where member.community_id=p.community_id and member.user_id=(select auth.uid())
        ))
      )
      and not exists (
        select 1 from public.blocks block_edge
        where (block_edge.blocker_id=(select auth.uid()) and block_edge.blocked_id=p.author_id)
           or (block_edge.blocker_id=p.author_id and block_edge.blocked_id=(select auth.uid()))
      )
  )
$$;
revoke all on function public.can_interact_with_post(uuid) from public,anon;
grant execute on function public.can_interact_with_post(uuid) to authenticated;
create policy "users like visible posts" on public.likes for insert to authenticated with check (user_id=(select auth.uid()) and (select public.can_interact_with_post(post_id)));
create policy "users remove own likes" on public.likes for delete to authenticated using (user_id=(select auth.uid()));
create policy "comments visible to author or visible post" on public.comments for select to authenticated using (author_id=(select auth.uid()) or (select public.is_platform_staff()) or (select public.can_interact_with_post(post_id)));
create policy "users comment on visible posts" on public.comments for insert to authenticated with check (author_id=(select auth.uid()) and (select public.can_interact_with_post(post_id)));
create policy "users edit own comments" on public.comments for update to authenticated using (author_id=(select auth.uid())) with check (author_id=(select auth.uid()));
create policy "users delete own comments" on public.comments for delete to authenticated using (author_id=(select auth.uid()) or (select public.is_platform_staff()));
create policy "follows readable by either party" on public.follows for select to authenticated using (follower_id=(select auth.uid()) or followed_id=(select auth.uid()));
create policy "users follow as self" on public.follows for insert to authenticated with check (follower_id=(select auth.uid()));
create policy "users unfollow as self" on public.follows for delete to authenticated using (follower_id=(select auth.uid()));
create policy "bookmarks private to owner" on public.bookmarks for select to authenticated using (user_id=(select auth.uid()));
create policy "users bookmark visible posts" on public.bookmarks for insert to authenticated with check (user_id=(select auth.uid()) and (select public.can_interact_with_post(post_id)));
create policy "users delete own bookmarks" on public.bookmarks for delete to authenticated using (user_id=(select auth.uid()));
create policy "stories readable by author or staff" on public.stories for select to authenticated using (author_id=(select auth.uid()) or (expires_at>now() and (select public.is_platform_staff())));
create policy "users create own stories" on public.stories for insert to authenticated with check (author_id=(select auth.uid()) and expires_at<=now()+interval '24 hours');
create policy "users delete own stories" on public.stories for delete to authenticated using (author_id=(select auth.uid()) or (select public.is_platform_staff()));
create policy "story views private to viewer or author" on public.story_views for select to authenticated using (viewer_id=(select auth.uid()) or exists(select 1 from public.stories s where s.id=story_views.story_id and s.author_id=(select auth.uid())));
create policy "users record own story views" on public.story_views for insert to authenticated with check (viewer_id=(select auth.uid()));
create policy "polls readable to author" on public.polls for select to authenticated using (exists(select 1 from public.posts p where p.id=polls.post_id and p.author_id=(select auth.uid())) or (select public.is_platform_staff()));
create policy "poll author creates poll" on public.polls for insert to authenticated with check (exists(select 1 from public.posts p where p.id=polls.post_id and p.author_id=(select auth.uid())));
create policy "poll options readable to author" on public.poll_options for select to authenticated using (exists(select 1 from public.posts p where p.id=poll_options.poll_post_id and p.author_id=(select auth.uid())) or (select public.is_platform_staff()));
create policy "poll owner adds options" on public.poll_options for insert to authenticated with check (exists(select 1 from public.posts p where p.id=poll_options.poll_post_id and p.author_id=(select auth.uid())));
create policy "votes private to voter or poll author" on public.poll_votes for select to authenticated using (user_id=(select auth.uid()) or exists(select 1 from public.posts p where p.id=poll_votes.poll_post_id and p.author_id=(select auth.uid())) or (select public.is_platform_staff()));
create policy "users vote for self" on public.poll_votes for insert to authenticated with check (user_id=(select auth.uid()));
create policy "users remove own vote" on public.poll_votes for delete to authenticated using (user_id=(select auth.uid()));
create policy "open rooms readable" on public.rooms for select to authenticated using (status='open' or author_id=(select auth.uid()) or (select public.is_platform_staff()));
create policy "room owner creates listing" on public.rooms for insert to authenticated with check (author_id=(select auth.uid()));
create policy "room owner edits listing" on public.rooms for update to authenticated using (author_id=(select auth.uid())) with check (author_id=(select auth.uid()));
create policy "room owner deletes listing" on public.rooms for delete to authenticated using (author_id=(select auth.uid()) or (select public.is_platform_staff()));
create policy "notifications private to recipient" on public.notifications for select to authenticated using (recipient_id=(select auth.uid()));
create policy "recipient marks notification read" on public.notifications for update to authenticated using (recipient_id=(select auth.uid())) with check (recipient_id=(select auth.uid()));
create policy "reports readable by reporter or staff" on public.reports for select to authenticated using (reporter_id=(select auth.uid()) or (select public.is_platform_staff()));
create policy "users file own reports" on public.reports for insert to authenticated with check (reporter_id=(select auth.uid()));
create policy "staff manages reports" on public.reports for update to authenticated using ((select public.is_platform_staff())) with check ((select public.is_platform_staff()));
create policy "blocks private to blocker" on public.blocks for select to authenticated using (blocker_id=(select auth.uid()));
create policy "users block as self" on public.blocks for insert to authenticated with check (blocker_id=(select auth.uid()));
create policy "users unblock as self" on public.blocks for delete to authenticated using (blocker_id=(select auth.uid()));
create policy "audit readable by staff" on public.moderation_actions for select to authenticated using ((select public.is_platform_staff()));
create policy "staff creates audit records" on public.moderation_actions for insert to authenticated with check ((select public.is_platform_staff()) and moderator_id=(select auth.uid()));

create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger settings_updated_at before update on public.user_settings for each row execute function public.set_updated_at();
create trigger communities_updated_at before update on public.communities for each row execute function public.set_updated_at();
create trigger posts_updated_at before update on public.posts for each row execute function public.set_updated_at();
create trigger comments_updated_at before update on public.comments for each row execute function public.set_updated_at();
create trigger rooms_updated_at before update on public.rooms for each row execute function public.set_updated_at();

create or replace function public.delete_expired_stories()
returns bigint language plpgsql security definer set search_path = '' as $$
declare deleted_count bigint;
begin
  delete from public.stories where expires_at<=now();
  get diagnostics deleted_count=row_count;
  return deleted_count;
end;
$$;
revoke all on function public.delete_expired_stories() from public,anon,authenticated;
grant execute on function public.delete_expired_stories() to service_role;

