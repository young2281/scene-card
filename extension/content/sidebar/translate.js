// content/sidebar/translate.js — 문장 해석 가져오기 (list의 해석 펼치기 · editor의 해석 칸이 같이 씀)
// MSG.TRANSLATE → background → 서버(캐시 or Google). 같은 문장은 사이드바 안에서 한 번만 물어봄
// createTranslator() → { translate(text), cached(text) }

function createTranslator() {
  const cache = new Map(); // 문장 → 해석 | Promise(가져오는 중)

  // 해석 가져오기 (Promise). 실패하면 이유를 담은 Error
  function translate(text) {
    const key = text.trim();
    if (!key) return Promise.resolve("");
    if (cache.has(key)) return Promise.resolve(cache.get(key));
    const p = send({ type: MSG.TRANSLATE, payload: { text: key } }).then((res) => {
      if (!res.ok) {
        cache.delete(key); // 실패는 기억 안 함 → 다음에 다시
        throw new Error(res.error === "login_required" ? "확장 로그인이 필요해요" : res.error);
      }
      cache.set(key, res.data.translated);
      return res.data.translated;
    });
    cache.set(key, p); // 가져오는 중에 또 부르면 같은 Promise (요청 1번)
    return p;
  }

  // 이미 받아 둔 해석 (없거나 가져오는 중이면 undefined)
  function cached(text) {
    const v = cache.get(text.trim());
    return typeof v === "string" ? v : undefined;
  }

  return { translate, cached };
}
