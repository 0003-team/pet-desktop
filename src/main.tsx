import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { ControlHub } from "./ControlHub";
import "./index.css";

const isHub = window.location.hash === "#hub";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {isHub ? <ControlHub /> : <App />}
  </StrictMode>
);
