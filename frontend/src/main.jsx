import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import { installNumberWheel } from "./utils/numberWheel";
import { Routes, Route, BrowserRouter } from "react-router-dom";

import Layout from "./pages/Layout";
import CharactersMain from "./pages/Characters/CharactersMain";
import Settings from "./pages/Settings";
import MainCampaigns from "./pages/Campaigns/MainCampaigns";
import CataloguesMain from "./pages/Catalogues/CataloguesMain"
import About from "./pages/About";
import Guide from "./pages/Guide";
import Support from "./pages/Support";



function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<CharactersMain />}></Route>
          <Route path="/CharactersMain" element={<CharactersMain />}></Route>
          <Route path="/Settings" element={<Settings />}></Route>
          <Route path="/MainCampaigns" element={<MainCampaigns />}></Route>
          <Route path="/CataloguesMain" element={<CataloguesMain />}></Route>
          <Route path="/About" element={<About />}></Route>
          <Route path="/Guide" element={<Guide />}></Route>
          <Route path="/Support" element={<Support />}></Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

installNumberWheel(); // the mouse wheel steps any focused number field
ReactDOM.createRoot(document.getElementById("root")).render(<App />);