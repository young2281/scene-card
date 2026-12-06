// app/App.tsx — Providers 안에 라우터를 넣기만 (화면 내용 X)
import { RouterProvider } from "react-router";
import { Providers } from "./providers";
import { router } from "./router";
import { GlobalLoading } from "./GlobalLoading";

export default function App() {
  return (
    <Providers>
      <RouterProvider router={router} />
      <GlobalLoading />
    </Providers>
  );
}