// tests/upload.test.ts — Storage 이미지 업로드 옵션 (12/16)
// 대상: src/utils/upload.ts (순수 함수 → Supabase 없이 바로 돌림)
// 확인: 덱 표지 · 프로필 사진을 올릴 때 캐시 1년(31536000초)이 붙는지, 이미지 형식은 그대로 넘어가는지
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { IMAGE_CACHE_SECONDS, imageUploadOptions } from "../src/utils/upload";

describe("imageUploadOptions: 업로드 옵션", () => {
  it("캐시는 1년 (초 단위 문자열)", () => {
    expect(IMAGE_CACHE_SECONDS).toBe(31_536_000);
    expect(imageUploadOptions("image/png").cacheControl).toBe("31536000");
  });

  it("이미지 형식(contentType)은 받은 그대로", () => {
    expect(imageUploadOptions("image/webp").contentType).toBe("image/webp");
  });
});

// 실제로 두 업로드가 이 옵션을 쓰는지 (누가 다시 { contentType: type }만 넘기면 캐시가 1시간으로 돌아감)
describe("업로드하는 서비스가 imageUploadOptions를 씀", () => {
  const source = (file: string) => readFileSync(join(__dirname, "../src/services", file), "utf8");

  it.each(["decks.service.ts", "profiles.service.ts"])("%s", (file) => {
    const code = source(file);
    expect(code).toContain(".upload(path, body as Buffer, imageUploadOptions(type))");
    expect(code).not.toMatch(/\.upload\([^)]*\{ contentType: type \}\)/);
  });
});
