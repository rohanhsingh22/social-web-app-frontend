import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AppProviders } from "@/components/providers/app-providers";
import { HomeOverlays } from "@/features/home/home-overlays";
import { AppRoutes } from "@/router";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AppProviders>
        <AppRoutes />
        <HomeOverlays />
      </AppProviders>
    </BrowserRouter>
  </StrictMode>,
);
