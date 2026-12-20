// app/indexHtml.test.ts — 첫 화면 로딩 설정이 되돌아가지 않게 지키는 테스트 (12/16)
// index.html · index.css는 화면 코드가 아니라 렌더링 테스트로 못 잡아서, 파일 내용을 직접 읽어 확인
//   1) 폰트는 index.html <link>로 (index.css @import면 CSS → 폰트 CSS → 폰트 파일 3단계 줄서기)
//   2) preconnect는 4개 이하 (Lighthouse 권장) · 홈에서 안 쓰는 www.youtube.com은 없음
//   3) 썸네일은 i.ytimg.com (img.youtube.com은 서드파티 쿠키)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "../..");
const html = readFileSync(join(root, "index.html"), "utf8").replace(/<!--[\s\S]*?-->/g, ""); // 주석 속 옛 코드는 빼고 봄
const css = readFileSync(join(root, "src/index.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

describe("index.html · index.css 로딩 설정", () => {
  it("폰트는 index.css @import가 아니라 index.html <link>", () => {
    expect(css).not.toMatch(/@import\s+url\(['"]?https:\/\/fonts\.googleapis\.com/);
    expect(html).toMatch(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2\?[^"]*display=swap"/);
  });

  it("preconnect는 4개 이하 · www.youtube.com · img.youtube.com 없음", () => {
    const hrefs = [...html.matchAll(/<link rel="preconnect" href="([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs.length).toBeLessThanOrEqual(4);
    expect(hrefs).not.toContain("https://www.youtube.com");
    expect(hrefs).not.toContain("https://img.youtube.com");
    expect(hrefs).toContain("https://i.ytimg.com");
  });

  it("폰트 파일 서버 preconnect에는 crossorigin (폰트는 crossorigin 요청이라 없으면 연결을 다시 맺음)", () => {
    expect(html).toMatch(/<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin/);
  });
});
