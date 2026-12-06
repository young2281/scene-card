-- 덱 주제 7개 → 5개로 묶기 (12/4 결정)
--   일상·여행 = daily (travel을 합침)
--   인터뷰·팟캐스트 = talk (interview · podcast를 합침, 새 값)
--   영화·드라마 = movie · 회의·비즈니스 = business · 뉴스·교양 = news (그대로)
-- 서버 decks.service.ts의 CATEGORIES도 같은 5개로 바꿈. 이 파일을 먼저 실행해야 옛 값 덱을 고칠 때 400이 안 남
update public.decks set category = 'daily' where category = 'travel';
update public.decks set category = 'talk'  where category in ('interview', 'podcast');
