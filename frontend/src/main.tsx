import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider, } from "react-router-dom";
import ErrorBoundary from "./components/common/ErrorBoundary";

import { router }
  from "./app/router";

import { AppProviders }
  from "./providers/AppProviders";

import "./index.css";

ReactDOM.createRoot(
  document.getElementById("root")!
).render(
  <React.StrictMode>
    <ErrorBoundary>
    <AppProviders>
        <RouterProvider
          router={router}
        />
      </AppProviders>
    </ErrorBoundary>
    
  </React.StrictMode>
);