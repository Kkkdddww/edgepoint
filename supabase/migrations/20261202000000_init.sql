-- FC 온라인 상대 분석: 캐시 + 메타 집계용 테이블
-- Edge Function은 service_role로만 접근한다. 브라우저(anon)에는 아무 권한도 주지 않는다.

create table if not exists fc_nickname (
  nickname   text primary key,
  ouid       text not null,
  fetched_at timestamptz not null default now()
);

create table if not exists fc_match_list (
  ouid       text not null,
  match_type int  not null,
  match_ids  text[] not null,
  fetched_at timestamptz not null default now(),
  primary key (ouid, match_type)
);

-- match-detail 원본. 넥슨 약관상 30일 안에 갱신하거나 지운다(아래 purge 함수).
create table if not exists fc_match (
  match_id   text primary key,
  match_type int not null,
  match_date timestamptz not null,
  raw        jsonb not null,
  fetched_at timestamptz not null default now()
);
create index if not exists fc_match_date_idx on fc_match (match_type, match_date desc);

-- 경기별 참가자. 스노우볼 수집과 메타 통계(선수 픽률·승률)의 출발점.
create table if not exists fc_match_participant (
  match_id   text not null references fc_match (match_id) on delete cascade,
  ouid       text not null,
  nickname   text,
  match_type int not null,
  match_date timestamptz not null,
  result     text,
  division   int,
  primary key (match_id, ouid)
);
create index if not exists fc_participant_ouid_idx on fc_match_participant (ouid, match_date desc);

-- 정적 메타데이터 (scripts/sync-meta.ts로 채운다)
create table if not exists fc_meta_player (
  spid int primary key,
  name text not null
);
create table if not exists fc_meta_season (
  season_id  int primary key,
  class_name text not null,
  season_img text
);

alter table fc_nickname          enable row level security;
alter table fc_match_list        enable row level security;
alter table fc_match             enable row level security;
alter table fc_match_participant enable row level security;
alter table fc_meta_player       enable row level security;
alter table fc_meta_season       enable row level security;

-- 30일 지난 원본 데이터 삭제. pg_cron이 켜져 있으면 매일 돌린다:
--   select cron.schedule('fc-purge', '17 4 * * *', 'select fc_purge_stale()');
create or replace function fc_purge_stale() returns void language sql as $$
  delete from fc_match       where fetched_at < now() - interval '30 days';
  delete from fc_match_list  where fetched_at < now() - interval '1 day';
  delete from fc_nickname    where fetched_at < now() - interval '30 days';
$$;

-- 등급 구간별 분위수 표 (수집기가 하루 한 번 id='latest'로 덮어쓴다)
create table if not exists fc_percentile (
  id       text primary key,
  built_at timestamptz not null default now(),
  data     jsonb not null
);
alter table fc_percentile enable row level security;
