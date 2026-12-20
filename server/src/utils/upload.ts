// utils/upload.ts — Storage에 이미지를 올릴 때 쓰는 옵션 (12/16)
// 덱 표지(decks.service) · 프로필 사진(profiles.service)이 같이 씀
//
// 캐시 1년: 올릴 때마다 새 이름(새 주소)으로 저장해서 같은 주소의 내용이 바뀌는 일이 없음
//   → 사진을 바꾸면 화면이 새 주소를 받으니 옛 캐시는 그냥 안 쓰임 (따로 무효화할 필요 없음)
//   이전: cacheControl을 안 줘서 Supabase 기본값 3600초(1시간) → 재방문 때마다 같은 사진을 다시 받음 (Lighthouse "효율적인 캐시")
// 주의: 이미 올라간 파일은 올릴 때 정한 값(1시간) 그대로. 새로 올리는 파일부터 1년
export const IMAGE_CACHE_SECONDS = 60 * 60 * 24 * 365; // 1년

export function imageUploadOptions(contentType: string) {
  return {
    contentType, // jpeg · png · webp (utils/input imageFile이 검사한 값)
    cacheControl: String(IMAGE_CACHE_SECONDS), // Supabase가 문자열(초)로 받음 → Cache-Control: max-age=31536000
  };
}
