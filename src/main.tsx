import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import '@fontsource-variable/fredoka';
import '@fontsource-variable/nunito';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import 'react-loading-skeleton/dist/skeleton.css';
import './index.css';
import App from './App.tsx';
import { CartProvider } from './context/CartContext';
import { ComparisonProvider } from './context/ComparisonContext';
import ComparisonTray from './components/comparison/ComparisonTray';
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { GoogleOAuthProvider } from "@react-oauth/google";
import "@fontsource-variable/fredoka";
import "@fontsource-variable/nunito";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "./index.css";
import App from "./App.tsx";
import { CartProvider } from "./context/CartContext";
import { ComparisonProvider } from "./context/ComparisonContext";
import ComparisonTray from "./components/comparison/ComparisonTray";
import "./styles/brand-select.css";

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <GoogleOAuthProvider clientId={googleClientId}>
        <ComparisonProvider>
          <CartProvider>
            <App />
          </CartProvider>
          <ComparisonTray />
        </ComparisonProvider>
      </GoogleOAuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
