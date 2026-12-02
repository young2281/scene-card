-- "저장한 덱인지"를 출처(source_deck_id)와 따로 기록 (12/2 결정: 옵션 A)
-- 왜: source_deck_id는 원본이 지워지면 null이 됨(copy_source_set_null)
--     출처 하나로 "저장한 덱"을 구분하면, 원본이 지워진 복사본이 "내가 만든 덱"처럼 보이고 공개로도 바꿀 수 있게 됨
-- 역할 나누기
--   is_saved       = 저장한 덱인지 (한 번 true면 계속 true)
--   source_deck_id = 어느 덱에서 왔는지 (원본이 살아 있는 동안만: 중복 저장 막기 · 저장 수 세기에 씀)

alter table public.decks add column if not exists is_saved boolean not null default false;

-- 이미 있는 복사본은 true로
update public.decks set is_saved = true where source_deck_id is not null;
