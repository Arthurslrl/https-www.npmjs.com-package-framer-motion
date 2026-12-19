import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/index.css";
import { App } from "./App";
import { StoreProvider } from "./lib/store";
import { AssistantProvider } from "./lib/assistant/useAssistant";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <StoreProvider>
      <AssistantProvider>
        <App />
      </AssistantProvider>
    </StoreProvider>
  </StrictMode>,
);
