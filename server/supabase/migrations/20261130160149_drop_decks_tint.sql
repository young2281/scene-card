-- tint(덱 표지 기본 색) 기능 취소 → 칸 삭제
-- 주의: decks.tint 에 저장된 값은 함께 사라짐 (되돌릴 수 없음)
alter table decks drop column if exists tint;
