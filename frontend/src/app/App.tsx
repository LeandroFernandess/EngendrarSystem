import { Navigate, Route, Routes } from "react-router";
import Layout from "./Layout";
import About from "../pages/About";
import Projects from "../pages/Projects";
import TechnicalCenter from "../pages/TechnicalCenter";
import BecomeClient from "../pages/BecomeClient";
import Privacy from "../pages/Privacy";
import NotFound from "../pages/NotFound";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<About />} />
        <Route path="/projetos" element={<Projects />} />
        {/* /projetos/:slug renders the same listing with the modal open (RF-04). */}
        <Route path="/projetos/:slug" element={<Projects />} />
        <Route path="/central-tecnica" element={<TechnicalCenter />} />
        {/* Contato left the navigation: old links go to the lead form. */}
        <Route path="/contato" element={<Navigate to="/seja-cliente" replace />} />
        <Route path="/seja-cliente" element={<BecomeClient />} />
        <Route path="/politica-de-privacidade" element={<Privacy />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
