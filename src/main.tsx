import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";

// Static hosts like GitHub Pages can't set isolation headers; a service worker adds them (reload once).
if (import.meta.env.PROD && !self.crossOriginIsolated && "serviceWorker" in navigator) {
  navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}coi-sw.js`)
    .then(() => {
      if (!navigator.serviceWorker.controller && !sessionStorage.getItem("coi-reloaded")) {
        sessionStorage.setItem("coi-reloaded", "1");
        navigator.serviceWorker.ready.then(() => location.reload());
      }
    })
    .catch(() => {});
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
