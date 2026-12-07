import { Route, Routes } from "react-router";
import Layout from "./Layout";
import About from "../pages/About";
import Projects from "../pages/Projects";
import ProjectDetail from "../pages/ProjectDetail";
import TechnicalCenter from "../pages/TechnicalCenter";
import Contact from "../pages/Contact";
import BecomeClient from "../pages/BecomeClient";
import Privacy from "../pages/Privacy";
import NotFound from "../pages/NotFound";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<About />} />
        <Route path="/projetos" element={<Projects />} />
        <Route path="/projetos/:slug" element={<ProjectDetail />} />
        <Route path="/central-tecnica" element={<TechnicalCenter />} />
        <Route path="/contato" element={<Contact />} />
        <Route path="/seja-cliente" element={<BecomeClient />} />
        <Route path="/politica-de-privacidade" element={<Privacy />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
