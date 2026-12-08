import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Global styles first, so each component's own CSS (imported in its .jsx file) can build on them.
import "./styles/tokens.css";
import "./styles/fonts.css";
import "./styles/base.css";
import "./styles/dialog.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
