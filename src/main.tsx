import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import "./index.css";
import App from "./App.tsx";
import ErrorBoundary from "./components/ErrorBoundary.tsx";
import { ROUTER_BASENAME } from "./lib/demo/mode";
import { LEGACY_RECORD_ROUTE } from "./lib/record-route";
import { handleChunkLoadFailure } from "./lib/screens";

// 새 배포로 옛 화면 조각이 사라졌을 때 새로고침해 새 주소를 받는다 (#280)
window.addEventListener("vite:preloadError", (event) => {
  if (handleChunkLoadFailure(sessionStorage, () => location.reload()))
    event.preventDefault();
});

const DevRoutes = import.meta.env.DEV
  ? lazy(() => import("./dev/DevRoutes"))
  : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter basename={ROUTER_BASENAME}>
      <ErrorBoundary>
        <Routes>
          <Route path={LEGACY_RECORD_ROUTE} element={<App />} />
          {import.meta.env.DEV && DevRoutes && (
            <Route
              path="/dev/*"
              element={
                <Suspense fallback={null}>
                  <DevRoutes />
                </Suspense>
              }
            />
          )}
          <Route path="/*" element={<App />} />
        </Routes>
      </ErrorBoundary>
    </BrowserRouter>
  </StrictMode>,
);
