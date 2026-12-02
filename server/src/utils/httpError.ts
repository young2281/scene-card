// HttpError: 다른곳에서 던질 수 있는 HTTP 상태 코드와 메시지를 가진 Error 클래스

export default class HttpError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.statusCode = statusCode;
  }
}
