import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import Clarity from "@microsoft/clarity";
import { initGA } from "./utils/analytics.js";
import "./index.css";
import App from "./App.jsx";

const clarityId = import.meta.env.VITE_CLARITY_PROJECT_ID;

if (import.meta.env.PROD) {
  initGA();
  if (clarityId) {
    Clarity.init(clarityId);
  }
}

const container = document.getElementById("root");
const app = (
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);

if (container && container.hasChildNodes()) {
  hydrateRoot(container, app);
} else if (container) {
  createRoot(container).render(app);
}
