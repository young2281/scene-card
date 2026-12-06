import express, { type Express } from "express";
import cors from "cors";
import notFound from "./middleware/notFound.middleware";
import errorHandler from "./middleware/error.middleware";
import createAuthRouter from "./routes/auth.routes";
import profilesRouter from "./routes/profiles.routes";
import decksRouter from "./routes/decks.routes";
import cardsRouter from "./routes/cards.routes";
import phrasesRouter from "./routes/phrases.routes";
import translateRouter from "./routes/translate.routes";
import exploreRouter from "./routes/explore.routes";

// app에 origins로 들어가서

export default function createApp(): Express {
  const app = express();
  const origins = (
    process.env.CLIENT_URL ?? "http://localhost:5173, http://127.0.0.1:5173"
  )
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: origins,
      allowedHeaders: ["Content-Type", "Authorization"],
      credentials: false,
    }),
  );

  app.use(express.json({ limit: "100kb" }));
  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  // 라우터 연결: notFound보다 위에 (아래에 두면 모든 요청이 404로 끝남)
  app.use("/api/auth", createAuthRouter()); // 로그인 방법 (공개). 함수라서 () 호출
  app.use("/api/profiles", profilesRouter); // 내 프로필 · 관리자 (전부 로그인 필요)
  app.use("/api/decks", decksRouter); // 공유 덱(로그인 X) + 내 덱(로그인 O) 섞임 → 라우트마다 isAuthenticated
  app.use("/api/cards", cardsRouter); // 내 카드 · 복습 (전부 로그인 필요)
  app.use("/api/phrases", phrasesRouter); // 단어장 · 표현 뜻 (전부 로그인 필요, 12/7)
  app.use("/api/translate", translateRouter); // 자막 한 줄 해석 (로그인 필요, 12/2)
  app.use("/api/explore", exploreRouter); // 장면 둘러보기 (로그인 선택, 12/6)
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
