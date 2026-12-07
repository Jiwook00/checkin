import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import "./index.css";
import App from "./App.tsx";
import ErrorBoundary from "./components/ErrorBoundary.tsx";
import { RECORD_ROUTE } from "./lib/record-route";

const DevRoutes = import.meta.env.DEV
  ? lazy(() => import("./dev/DevRoutes"))
  : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ErrorBoundary>
        <Routes>
          {/* 기록 화면은 로그인과 App의 데이터가 필요해 App이 그린다 */}
          {import.meta.env.DEV && (
            <Route path={RECORD_ROUTE} element={<App />} />
          )}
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
