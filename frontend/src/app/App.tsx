import { Navigate, Route, Routes } from "react-router";
import Layout from "./Layout";
import About from "../pages/About";
import Projects from "../pages/Projects";
import TechnicalCenter from "../pages/TechnicalCenter";
import BecomeClient from "../pages/BecomeClient";
import Privacy from "../pages/Privacy";
import NotFound from "../pages/NotFound";

/**
 * Route table of the SPA (RF-01): every public page inside the global layout,
 * with the legacy /contato path redirected to the lead form.
 */
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<About />} />
        <Route path="/projetos" element={<Projects />} />
        <Route path="/projetos/:slug" element={<Projects />} />
        <Route path="/central-tecnica" element={<TechnicalCenter />} />
        <Route
          path="/contato"
          element={<Navigate to="/seja-cliente" replace />}
        />
        <Route path="/seja-cliente" element={<BecomeClient />} />
        <Route path="/politica-de-privacidade" element={<Privacy />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
