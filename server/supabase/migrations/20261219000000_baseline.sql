-- 20261219000000_baseline.sql — 운영 DB public 스키마 기준점 (12/19)
-- 만든 방법: npx supabase db dump --remote --schema public (구조만, 데이터 없음)
-- 왜: 기본 테이블(decks · cards · profiles)이 EnglishCard 시절 만들어져 생성 기록이 없었음 → 옛 마이그레이션 20개를 이 파일 하나로 합침
-- 옛 파일: supabase/_to_delete/old-migrations/ · auth 트리거 · 버킷은 다음 파일(…000100)에




SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE OR REPLACE FUNCTION "public"."count_card_save"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if new.source_card_id is not null then
    update public.cards set save_count = save_count + 1 where id = new.source_card_id;
    insert into public.card_save_events (card_id) values (new.source_card_id);
  end if;
  return new;
end $$;


ALTER FUNCTION "public"."count_card_save"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."count_deck_save"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if new.source_deck_id is not null then
    update public.decks set save_count = save_count + 1 where id = new.source_deck_id;
    insert into public.deck_save_events (deck_id) values (new.source_deck_id);
  end if;
  return new;
end $$;


ALTER FUNCTION "public"."count_deck_save"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."explore_scenes"("p_seed" "text", "p_at" timestamp with time zone, "p_viewer" "uuid" DEFAULT NULL::"uuid", "p_category" "text" DEFAULT NULL::"text", "p_offset" integer DEFAULT 0, "p_limit" integer DEFAULT 12, "p_k" double precision DEFAULT 1) RETURNS TABLE("card_id" bigint, "deck_id" bigint, "video_id" "text", "original" "text", "start_seconds" numeric, "end_seconds" numeric, "deck_title" "text", "owner_name" "text", "owner_avatar" "text")
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public'
    AS $$
  with links as ( -- 1단계 후보: 공개 원본 덱의 카드 (저장한 복사본 · 내 덱 제외)
    select dc.card_id, dc.deck_id, d.save_count as deck_saves,
           greatest(dc.added_at, d.published_at) as shown_at -- "공개 덱에 들어간 때" = 둘 중 늦은 쪽
    from deck_cards dc
    join decks d on d.id = dc.deck_id
    where d.is_public and not d.is_saved
      and greatest(dc.added_at, d.published_at) <= p_at
      and (p_category is null or d.category = p_category)
      and (p_viewer is null or d.owner_id <> p_viewer)
  ),
  one_each as ( -- 한 카드는 한 번만, 여러 공개 덱에 있으면 저장 많은 덱으로
    select distinct on (l.card_id) l.* from links l
    order by l.card_id, l.deck_saves desc, l.deck_id
  ),
  weekly as ( -- 최근 7일 카드 저장 수
    select e.card_id, count(*) as n
    from card_save_events e
    where e.created_at > p_at - interval '7 days' and e.created_at <= p_at
    group by e.card_id
  ),
  weighted as ( -- 2단계 무게 = (1 + 주간×3 + 전체) ÷ (1 + 공개된 지 며칠)
    select o.card_id, o.deck_id,
      (1 + coalesce(w.n, 0) * 3 + c.save_count)::float8
        / (1 + greatest(extract(epoch from (p_at - o.shown_at)), 0) / 86400.0) as base,
      -- 난수 0~1 = hash(카드 id + seed). 같은 seed면 항상 같은 값
      ((('x' || substr(md5(o.card_id::text || ':' || p_seed), 1, 8))::bit(32)::bigint) + 0.5)
        / 4294967296.0 as u
    from one_each o
    join cards c on c.id = o.card_id
    left join weekly w on w.card_id = o.card_id
  ),
  ranked as ( -- 3단계 다양성: 덱 안 순번 (덱 안 순서도 난수로 → 매번 다른 카드가 대표)
    select wt.*, row_number() over (partition by wt.deck_id order by wt.u desc) - 1 as nth
    from weighted wt
  )
  -- 4단계 무작위 뽑기: 키 = ln(난수) ÷ 무게^k → 큰 순 (u^(1/무게)와 순서가 같고, 무게가 아주 작아도 0으로 뭉개지지 않음)
  select c.id, r.deck_id, c.video_id, c.original, c.start_seconds, c.end_seconds,
         d.title, p.name, p.avatar
  from ranked r
  join cards c on c.id = r.card_id
  join decks d on d.id = r.deck_id
  left join profiles p on p.id = d.owner_id
  order by ln(r.u) / power(r.base * power(0.5, r.nth), p_k) desc, c.id -- c.id: 혹시 같아도 순서 고정
  offset greatest(p_offset, 0) limit least(greatest(p_limit, 1), 48)
$$;


ALTER FUNCTION "public"."explore_scenes"("p_seed" "text", "p_at" timestamp with time zone, "p_viewer" "uuid", "p_category" "text", "p_offset" integer, "p_limit" integer, "p_k" double precision) OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."cards" (
    "id" bigint NOT NULL,
    "owner_id" "uuid" NOT NULL,
    "source_card_id" bigint,
    "video_id" "text" NOT NULL,
    "original" "text" NOT NULL,
    "translation" "text" DEFAULT ''::"text" NOT NULL,
    "memo" "text" DEFAULT ''::"text" NOT NULL,
    "start_seconds" numeric DEFAULT 0 NOT NULL,
    "end_seconds" numeric NOT NULL,
    "easy_streak" integer DEFAULT 0 NOT NULL,
    "last_reviewed_at" timestamp with time zone,
    "next_review_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "interval_days" integer DEFAULT 0 NOT NULL,
    "last_rating" smallint,
    "save_count" integer DEFAULT 0 NOT NULL,
    CONSTRAINT "cards_last_rating_check" CHECK (("last_rating" = ANY (ARRAY[1, 2, 3])))
);


ALTER TABLE "public"."cards" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."scenecard_create_card"("p_owner_id" "uuid", "p_video_id" "text", "p_original" "text", "p_translation" "text", "p_memo" "text", "p_start_seconds" numeric, "p_end_seconds" numeric, "p_deck_id" bigint DEFAULT NULL::bigint, "p_phrases" "jsonb" DEFAULT '[]'::"jsonb") RETURNS SETOF "public"."cards"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
declare
  v_card public.cards;
  v_pos  public.deck_cards.position%type;
begin
  -- ① 덱에 넣을 거면 "내 덱인지" 확인 + 그 덱 줄을 잠금(for update) — 동시에 넣어도 position이 안 겹치게
  if p_deck_id is not null then
    perform 1 from public.decks
      where id = p_deck_id and owner_id = p_owner_id
      for update;
    if not found then raise exception 'DECK_NOT_FOUND'; end if;
  end if;

  -- ② 카드 저장
  insert into public.cards (owner_id, video_id, original, translation, memo, start_seconds, end_seconds)
  values (p_owner_id, p_video_id, p_original, p_translation, p_memo, p_start_seconds, p_end_seconds)
  returning * into v_card;

  -- ③ 덱 맨 뒤에 연결 + 덱 updated_at 갱신 (card_count는 트리거가 +1)
  if p_deck_id is not null then
    select coalesce(max(position), 0) + 1 into v_pos
      from public.deck_cards where deck_id = p_deck_id;
    insert into public.deck_cards (deck_id, card_id, position)
      values (p_deck_id, v_card.id, v_pos);
    update public.decks set updated_at = now() where id = p_deck_id;
  end if;

  -- ④ 12/7: 칠한 표현 저장 (없으면 아무것도 안 함). 여기서 실패해도 ②③까지 전부 취소
  insert into public.card_phrases (owner_id, card_id, text, occurrence)
  select p_owner_id, v_card.id, x.text, x.occurrence
  from jsonb_to_recordset(coalesce(p_phrases, '[]'::jsonb)) as x(text text, occurrence integer);

  return next v_card;
end $$;


ALTER FUNCTION "public"."scenecard_create_card"("p_owner_id" "uuid", "p_video_id" "text", "p_original" "text", "p_translation" "text", "p_memo" "text", "p_start_seconds" numeric, "p_end_seconds" numeric, "p_deck_id" bigint, "p_phrases" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."scenecard_deactivate_account"("p_user_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
declare target public.profiles;
begin
  lock table public.profiles in share row exclusive mode;
  select * into target from public.profiles where id = p_user_id;
  if not found then raise exception 'USER_NOT_FOUND'; end if;
  if target.is_active and target.user_type = 'admin'
     and (select count(*) from public.profiles where user_type = 'admin' and is_active) <= 1 then
    raise exception 'LAST_ADMIN';
  end if;
  update public.profiles set is_active = false, updated_at = now() where id = p_user_id;
end $$;


ALTER FUNCTION "public"."scenecard_deactivate_account"("p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."scenecard_delete_account"("p_user_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare target public.profiles;
begin
  lock table public.profiles in share row exclusive mode;
  select * into target from public.profiles where id = p_user_id;
  if not found then raise exception 'USER_NOT_FOUND'; end if;
  if target.user_type = 'admin'
     and (select count(*) from public.profiles where user_type = 'admin' and is_active) <= 1 then
    raise exception 'LAST_ADMIN';
  end if;
  delete from auth.users where id = p_user_id;
end $$;


ALTER FUNCTION "public"."scenecard_delete_account"("p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."scenecard_handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
begin
  insert into public.profiles (id, email, name, avatar, provider)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(nullif(btrim(new.raw_user_meta_data->>'name'), ''),
                  nullif(btrim(new.raw_user_meta_data->>'full_name'), ''),
                  '사용자'), 80),
    coalesce(new.raw_user_meta_data->>'avatar_url', ''),
    coalesce(new.raw_app_meta_data->>'provider', 'email')
  )
  on conflict (id) do nothing;
  return new;
end $$;


ALTER FUNCTION "public"."scenecard_handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."scenecard_review_card"("p_owner_id" "uuid", "p_card_id" bigint, "p_rating" integer, "p_easy_streak" integer, "p_interval_days" integer, "p_reviewed_at" timestamp with time zone, "p_next_review_at" timestamp with time zone) RETURNS SETOF "public"."cards"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
declare
  v_today  date := (p_reviewed_at at time zone 'Asia/Seoul')::date; -- 한국 날짜
  v_last   date;
  v_streak int;
begin
  -- ① 카드 복습 상태
  return query
    update public.cards
       set easy_streak      = p_easy_streak,
           interval_days    = p_interval_days,
           last_rating      = p_rating,
           last_reviewed_at = p_reviewed_at,
           next_review_at   = p_next_review_at
     where id = p_card_id and owner_id = p_owner_id
    returning *;
  if not found then raise exception 'CARD_NOT_FOUND'; end if;

  -- ② 복습 기록 한 줄
  insert into public.review_logs (card_id, owner_id, rating, reviewed_at)
  values (p_card_id, p_owner_id, p_rating, p_reviewed_at);

  -- ③ 누적값 (12/2 추가). for update: 동시에 두 장을 평가해도 연속일 계산이 겹치지 않게 내 프로필 줄을 잠금
  select last_study_day, streak_days into v_last, v_streak
    from public.profiles where id = p_owner_id for update;

  v_streak := case
    when v_last = v_today     then v_streak      -- 오늘 이미 복습함 → 그대로
    when v_last = v_today - 1 then v_streak + 1  -- 어제 복습함 → 이어짐
    else 1                                        -- 끊겼거나 처음 → 1일부터
  end;

  update public.profiles
     set star_count       = star_count + (case when p_rating = 3 then 1 else 0 end),
         streak_days      = v_streak,
         best_streak_days = greatest(best_streak_days, v_streak),
         last_study_day   = v_today
   where id = p_owner_id;
end $$;


ALTER FUNCTION "public"."scenecard_review_card"("p_owner_id" "uuid", "p_card_id" bigint, "p_rating" integer, "p_easy_streak" integer, "p_interval_days" integer, "p_reviewed_at" timestamp with time zone, "p_next_review_at" timestamp with time zone) OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "days_easy" integer DEFAULT 7 NOT NULL,
    "days_mid" integer DEFAULT 3 NOT NULL,
    "days_hard" integer DEFAULT 1 NOT NULL,
    "daily_limit" integer DEFAULT 30 NOT NULL,
    "email" "text" DEFAULT ''::"text" NOT NULL,
    "name" "text" DEFAULT '사용자'::"text" NOT NULL,
    "avatar" "text" DEFAULT ''::"text" NOT NULL,
    "provider" "text" DEFAULT 'email'::"text" NOT NULL,
    "user_type" "text" DEFAULT 'user'::"text" NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "star_count" integer DEFAULT 0 NOT NULL,
    "streak_days" integer DEFAULT 0 NOT NULL,
    "best_streak_days" integer DEFAULT 0 NOT NULL,
    "last_study_day" "date",
    CONSTRAINT "profiles_days_range" CHECK (((("days_easy" >= 1) AND ("days_easy" <= 60)) AND (("days_mid" >= 1) AND ("days_mid" <= 60)) AND (("days_hard" >= 1) AND ("days_hard" <= 60)))),
    CONSTRAINT "profiles_limit_range" CHECK ((("daily_limit" >= 1) AND ("daily_limit" <= 200))),
    CONSTRAINT "profiles_user_type_check" CHECK (("user_type" = ANY (ARRAY['user'::"text", 'admin'::"text"])))
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."scenecard_set_user_type"("p_user_id" "uuid", "p_user_type" "text") RETURNS SETOF "public"."profiles"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
declare target public.profiles;
begin
  lock table public.profiles in share row exclusive mode;  -- 여기서부터 끝까지 한 번에 한 요청만
  if p_user_type not in ('user', 'admin') then
    raise exception 'INVALID_USER_TYPE' using errcode = '23514';
  end if;
  select * into target from public.profiles where id = p_user_id;
  if not found then raise exception 'USER_NOT_FOUND'; end if;
  if not target.is_active then raise exception 'INACTIVE_USER'; end if;
  if target.user_type = 'admin' and p_user_type = 'user'
     and (select count(*) from public.profiles where user_type = 'admin' and is_active) <= 1 then
    raise exception 'LAST_ADMIN';
  end if;
  return query
    update public.profiles set user_type = p_user_type, updated_at = now()  -- DB 함수 안이라 여기서 갱신
    where id = p_user_id returning *;
end $$;


ALTER FUNCTION "public"."scenecard_set_user_type"("p_user_id" "uuid", "p_user_type" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."scenecard_sync_deck_card_count"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
begin
  -- new = 새로 들어온 행, old = 빠진 행. UPDATE로 deck_id가 바뀌면 두 덱 모두 다시 셈
  if tg_op in ('INSERT', 'UPDATE') then
    update public.decks
      set card_count = (select count(*) from public.deck_cards where deck_id = new.deck_id)
      where id = new.deck_id;
  end if;
  if tg_op in ('DELETE', 'UPDATE') then
    update public.decks
      set card_count = (select count(*) from public.deck_cards where deck_id = old.deck_id)
      where id = old.deck_id; -- 덱 자체가 지워지는 중이면 해당 행이 없어서 그냥 지나감
  end if;
  return null; -- after 트리거라 반환값은 안 쓰임
end $$;


ALTER FUNCTION "public"."scenecard_sync_deck_card_count"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_deck_published_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
begin
  if new.is_public and (tg_op = 'INSERT' or not old.is_public) then
    new.published_at := now();
  end if;
  return new;
end $$;


ALTER FUNCTION "public"."set_deck_published_at"() OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."card_phrases" (
    "id" bigint NOT NULL,
    "owner_id" "uuid" NOT NULL,
    "card_id" bigint NOT NULL,
    "text" "text" NOT NULL,
    "occurrence" integer DEFAULT 0 NOT NULL,
    "meaning" "text" DEFAULT ''::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "card_phrases_occurrence_check" CHECK (("occurrence" >= 0)),
    CONSTRAINT "card_phrases_text_check" CHECK ((("char_length"("text") >= 1) AND ("char_length"("text") <= 200)))
);


ALTER TABLE "public"."card_phrases" OWNER TO "postgres";


ALTER TABLE "public"."card_phrases" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."card_phrases_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."card_save_events" (
    "id" bigint NOT NULL,
    "card_id" bigint NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."card_save_events" OWNER TO "postgres";


ALTER TABLE "public"."card_save_events" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."card_save_events_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



ALTER TABLE "public"."cards" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."cards_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."deck_cards" (
    "deck_id" bigint NOT NULL,
    "card_id" bigint NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    "added_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."deck_cards" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."deck_save_events" (
    "id" bigint NOT NULL,
    "deck_id" bigint NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."deck_save_events" OWNER TO "postgres";


ALTER TABLE "public"."deck_save_events" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."deck_save_events_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."decks" (
    "id" bigint NOT NULL,
    "owner_id" "uuid" NOT NULL,
    "source_deck_id" bigint,
    "title" "text" NOT NULL,
    "description" "text" DEFAULT ''::"text" NOT NULL,
    "is_public" boolean DEFAULT false NOT NULL,
    "category" "text" DEFAULT ''::"text" NOT NULL,
    "card_count" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "cover_url" "text",
    "is_saved" boolean DEFAULT false NOT NULL,
    "save_count" integer DEFAULT 0 NOT NULL,
    "published_at" timestamp with time zone
);


ALTER TABLE "public"."decks" OWNER TO "postgres";


ALTER TABLE "public"."decks" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."decks_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."review_logs" (
    "id" bigint NOT NULL,
    "card_id" bigint,
    "rating" smallint NOT NULL,
    "reviewed_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "owner_id" "uuid" NOT NULL,
    CONSTRAINT "review_logs_rating_chk" CHECK (("rating" = ANY (ARRAY[1, 2, 3]))),
    CONSTRAINT "review_logs_rating_range" CHECK ((("rating" >= 1) AND ("rating" <= 3)))
);


ALTER TABLE "public"."review_logs" OWNER TO "postgres";


ALTER TABLE "public"."review_logs" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."review_logs_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."translations" (
    "id" bigint NOT NULL,
    "source_text" "text" NOT NULL,
    "target_lang" "text" DEFAULT 'ko'::"text" NOT NULL,
    "translated" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "engine" "text" DEFAULT 'google'::"text" NOT NULL,
    CONSTRAINT "translations_engine_check" CHECK (("engine" = ANY (ARRAY['google'::"text", 'ai'::"text"])))
);


ALTER TABLE "public"."translations" OWNER TO "postgres";


ALTER TABLE "public"."translations" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."translations_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



ALTER TABLE ONLY "public"."card_phrases"
    ADD CONSTRAINT "card_phrases_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."card_save_events"
    ADD CONSTRAINT "card_save_events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."cards"
    ADD CONSTRAINT "cards_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."deck_cards"
    ADD CONSTRAINT "deck_cards_pkey" PRIMARY KEY ("deck_id", "card_id");



ALTER TABLE ONLY "public"."deck_save_events"
    ADD CONSTRAINT "deck_save_events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."decks"
    ADD CONSTRAINT "decks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."review_logs"
    ADD CONSTRAINT "review_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."translations"
    ADD CONSTRAINT "translations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."translations"
    ADD CONSTRAINT "translations_source_text_target_lang_engine_key" UNIQUE ("source_text", "target_lang", "engine");



CREATE INDEX "card_phrases_owner_time_idx" ON "public"."card_phrases" USING "btree" ("owner_id", "created_at" DESC);



CREATE UNIQUE INDEX "card_phrases_unique_idx" ON "public"."card_phrases" USING "btree" ("card_id", "lower"("text"), "occurrence");



CREATE INDEX "card_save_events_card_created_idx" ON "public"."card_save_events" USING "btree" ("card_id", "created_at");



CREATE INDEX "card_save_events_card_time_idx" ON "public"."card_save_events" USING "btree" ("card_id", "created_at");



CREATE INDEX "cards_owner_source_idx" ON "public"."cards" USING "btree" ("owner_id", "source_card_id");



CREATE INDEX "cards_save_count_idx" ON "public"."cards" USING "btree" ("save_count" DESC);



CREATE INDEX "deck_cards_card_idx" ON "public"."deck_cards" USING "btree" ("card_id");



CREATE INDEX "deck_cards_deck_idx" ON "public"."deck_cards" USING "btree" ("deck_id");



CREATE INDEX "deck_save_events_deck_created_idx" ON "public"."deck_save_events" USING "btree" ("deck_id", "created_at");



CREATE INDEX "decks_public_category_idx" ON "public"."decks" USING "btree" ("is_public", "is_saved", "category");



CREATE INDEX "review_logs_owner_reviewed_idx" ON "public"."review_logs" USING "btree" ("owner_id", "reviewed_at");



CREATE OR REPLACE TRIGGER "cards_count_save" AFTER INSERT ON "public"."cards" FOR EACH ROW EXECUTE FUNCTION "public"."count_card_save"();



CREATE OR REPLACE TRIGGER "decks_count_save" AFTER INSERT ON "public"."decks" FOR EACH ROW EXECUTE FUNCTION "public"."count_deck_save"();



CREATE OR REPLACE TRIGGER "decks_published_at" BEFORE INSERT OR UPDATE OF "is_public" ON "public"."decks" FOR EACH ROW EXECUTE FUNCTION "public"."set_deck_published_at"();



CREATE OR REPLACE TRIGGER "scenecard_deck_cards_count" AFTER INSERT OR DELETE OR UPDATE ON "public"."deck_cards" FOR EACH ROW EXECUTE FUNCTION "public"."scenecard_sync_deck_card_count"();



ALTER TABLE ONLY "public"."card_phrases"
    ADD CONSTRAINT "card_phrases_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."card_phrases"
    ADD CONSTRAINT "card_phrases_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."card_save_events"
    ADD CONSTRAINT "card_save_events_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."cards"
    ADD CONSTRAINT "cards_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."cards"
    ADD CONSTRAINT "cards_source_card_id_fkey" FOREIGN KEY ("source_card_id") REFERENCES "public"."cards"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."deck_cards"
    ADD CONSTRAINT "deck_cards_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."deck_cards"
    ADD CONSTRAINT "deck_cards_deck_id_fkey" FOREIGN KEY ("deck_id") REFERENCES "public"."decks"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."deck_save_events"
    ADD CONSTRAINT "deck_save_events_deck_id_fkey" FOREIGN KEY ("deck_id") REFERENCES "public"."decks"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."decks"
    ADD CONSTRAINT "decks_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."decks"
    ADD CONSTRAINT "decks_source_deck_id_fkey" FOREIGN KEY ("source_deck_id") REFERENCES "public"."decks"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."review_logs"
    ADD CONSTRAINT "review_logs_card_id_fkey" FOREIGN KEY ("card_id") REFERENCES "public"."cards"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."review_logs"
    ADD CONSTRAINT "review_logs_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE "public"."card_phrases" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."card_save_events" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."cards" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."deck_cards" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."deck_save_events" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."decks" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."review_logs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."translations" ENABLE ROW LEVEL SECURITY;


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



GRANT ALL ON FUNCTION "public"."count_card_save"() TO "anon";
GRANT ALL ON FUNCTION "public"."count_card_save"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."count_card_save"() TO "service_role";



GRANT ALL ON FUNCTION "public"."count_deck_save"() TO "anon";
GRANT ALL ON FUNCTION "public"."count_deck_save"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."count_deck_save"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."explore_scenes"("p_seed" "text", "p_at" timestamp with time zone, "p_viewer" "uuid", "p_category" "text", "p_offset" integer, "p_limit" integer, "p_k" double precision) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."explore_scenes"("p_seed" "text", "p_at" timestamp with time zone, "p_viewer" "uuid", "p_category" "text", "p_offset" integer, "p_limit" integer, "p_k" double precision) TO "service_role";



GRANT ALL ON TABLE "public"."cards" TO "anon";
GRANT ALL ON TABLE "public"."cards" TO "authenticated";
GRANT ALL ON TABLE "public"."cards" TO "service_role";



REVOKE ALL ON FUNCTION "public"."scenecard_create_card"("p_owner_id" "uuid", "p_video_id" "text", "p_original" "text", "p_translation" "text", "p_memo" "text", "p_start_seconds" numeric, "p_end_seconds" numeric, "p_deck_id" bigint, "p_phrases" "jsonb") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."scenecard_create_card"("p_owner_id" "uuid", "p_video_id" "text", "p_original" "text", "p_translation" "text", "p_memo" "text", "p_start_seconds" numeric, "p_end_seconds" numeric, "p_deck_id" bigint, "p_phrases" "jsonb") TO "service_role";



REVOKE ALL ON FUNCTION "public"."scenecard_deactivate_account"("p_user_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."scenecard_deactivate_account"("p_user_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."scenecard_delete_account"("p_user_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."scenecard_delete_account"("p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."scenecard_handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."scenecard_handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."scenecard_handle_new_user"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."scenecard_review_card"("p_owner_id" "uuid", "p_card_id" bigint, "p_rating" integer, "p_easy_streak" integer, "p_interval_days" integer, "p_reviewed_at" timestamp with time zone, "p_next_review_at" timestamp with time zone) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."scenecard_review_card"("p_owner_id" "uuid", "p_card_id" bigint, "p_rating" integer, "p_easy_streak" integer, "p_interval_days" integer, "p_reviewed_at" timestamp with time zone, "p_next_review_at" timestamp with time zone) TO "service_role";



GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



REVOKE ALL ON FUNCTION "public"."scenecard_set_user_type"("p_user_id" "uuid", "p_user_type" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."scenecard_set_user_type"("p_user_id" "uuid", "p_user_type" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."scenecard_sync_deck_card_count"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."scenecard_sync_deck_card_count"() TO "service_role";



GRANT ALL ON FUNCTION "public"."set_deck_published_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."set_deck_published_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_deck_published_at"() TO "service_role";



GRANT ALL ON TABLE "public"."card_phrases" TO "anon";
GRANT ALL ON TABLE "public"."card_phrases" TO "authenticated";
GRANT ALL ON TABLE "public"."card_phrases" TO "service_role";



GRANT ALL ON SEQUENCE "public"."card_phrases_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."card_phrases_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."card_phrases_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."card_save_events" TO "anon";
GRANT ALL ON TABLE "public"."card_save_events" TO "authenticated";
GRANT ALL ON TABLE "public"."card_save_events" TO "service_role";



GRANT ALL ON SEQUENCE "public"."card_save_events_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."card_save_events_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."card_save_events_id_seq" TO "service_role";



GRANT ALL ON SEQUENCE "public"."cards_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."cards_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."cards_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."deck_cards" TO "anon";
GRANT ALL ON TABLE "public"."deck_cards" TO "authenticated";
GRANT ALL ON TABLE "public"."deck_cards" TO "service_role";



GRANT ALL ON TABLE "public"."deck_save_events" TO "anon";
GRANT ALL ON TABLE "public"."deck_save_events" TO "authenticated";
GRANT ALL ON TABLE "public"."deck_save_events" TO "service_role";



GRANT ALL ON SEQUENCE "public"."deck_save_events_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."deck_save_events_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."deck_save_events_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."decks" TO "anon";
GRANT ALL ON TABLE "public"."decks" TO "authenticated";
GRANT ALL ON TABLE "public"."decks" TO "service_role";



GRANT ALL ON SEQUENCE "public"."decks_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."decks_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."decks_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."review_logs" TO "anon";
GRANT ALL ON TABLE "public"."review_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."review_logs" TO "service_role";



GRANT ALL ON SEQUENCE "public"."review_logs_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."review_logs_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."review_logs_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."translations" TO "anon";
GRANT ALL ON TABLE "public"."translations" TO "authenticated";
GRANT ALL ON TABLE "public"."translations" TO "service_role";



GRANT ALL ON SEQUENCE "public"."translations_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."translations_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."translations_id_seq" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";







