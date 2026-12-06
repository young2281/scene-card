// main.tsx — 시작점. App을 렌더함
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./app/App";
import { wakeServer } from "./lib/apiClient";

wakeServer(); // 잠든 서버를 먼저 깨움

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
