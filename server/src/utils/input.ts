// input 형식이 올바른지 확인하고, 올바르지 않으면 HttpError(400)를 던짐

import HttpError from "./httpError";

export function objectBody(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new HttpError(400, "JSON 객체를 입력하세요.");
  return value as Record<string, unknown>;
}
export function textField(
  value: unknown,
  field: string,
  required = false,
  max = 2000,
): string {
  if (value === undefined || value === null) {
    if (required) throw new HttpError(400, `'${field}' is required`);
    return "";
  }
  if (
    typeof value !== "string" ||
    value.trim().length > max ||
    (required && !value.trim())
  ) {
    throw new HttpError(400, `'${field}' 값이 올바르지 않습니다.`);
  }
  return value.trim();
}

export function numericId(value: string): number {
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value)))
    throw new HttpError(400, "ID는 양의 정수여야 합니다.");
  return Number(value);
}

// JSON 본문으로 오는 id 검사 (예: 카드 저장 body의 deckId: 3)
// numericId는 주소의 :id용이라 문자열("3")만 받음 → JSON 숫자(3)는 이걸로
// 1.5 · -1 · "3" · 너무 큰 수를 400으로 막아서, 이상한 값이 DB까지 가지 않게 함
export function positiveInt(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0)
    throw new HttpError(400, `'${field}'는 양의 정수여야 합니다.`);
  return value;
}

export function uuid(value: string): string {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    )
  )
    throw new HttpError(400, "사용자 ID가 올바르지 않습니다.");
  return value;
}

export function videoId(value: unknown): string {
  if (typeof value !== "string" || !/^[\w-]{6,20}$/.test(value))
    throw new HttpError(400, "'videoId' 값이 올바르지 않습니다.");
  return value;
}

export function seconds(value: unknown, field: string): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0 ||
    value >= 100000
  )
    throw new HttpError(400, `'${field}' 값이 올바르지 않습니다.`);
  return value;
}

export function booleanField(
  value: unknown,
  field: string,
  fallback = false,
): boolean {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "boolean")
    throw new HttpError(400, `'${field}'는 true/false여야 합니다.`);
  return value;
}

export function rating(value: unknown): 1 | 2 | 3 {
  if (value !== 1 && value !== 2 && value !== 3)
    throw new HttpError(400, "invalid_rating");
  return value;
}

export function intInRange(
  value: unknown,
  field: string,
  min: number,
  max: number,
): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  )
    throw new HttpError(
      400,
      `'${field}'는 ${min}~${max} 사이 정수여야 합니다.`,
    );
  return value;
}

// 이미지 파일 검사 (덱 표지 업로드)
// value = routes의 express.raw가 만든 Buffer. Content-Type이 이미지가 아니면 Buffer가 아니라 {}가 들어옴
// Content-Type 헤더는 클라이언트가 아무렇게나 적을 수 있어서, 파일 앞부분(시그니처 바이트)으로 진짜 형식을 확인
// 맞으면 실제 형식(MIME 타입)을 돌려줌 → Storage에 올릴 때 contentType으로 씀. 아니면 415
export type ImageType = "image/jpeg" | "image/png" | "image/webp";

export function imageFile(value: unknown): ImageType {
  if (!Buffer.isBuffer(value) || value.length === 0)
    throw new HttpError(415, "jpeg, png, webp 이미지만 올릴 수 있습니다.");
  const type = sniffImage(value);
  if (!type) throw new HttpError(415, "jpeg, png, webp 이미지만 올릴 수 있습니다.");
  return type;
}

// 파일 맨 앞 몇 바이트 = 형식마다 정해진 표시 (jpeg: FF D8 FF / png: 89 50 4E 47 … / webp: "RIFF" … "WEBP")
function sniffImage(buf: Buffer): ImageType | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)
    return "image/jpeg";
  if (
    buf.length >= 8 &&
    buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  )
    return "image/png";
  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  )
    return "image/webp";
  return null;
}
