import React, { Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/playfair-display'
import './styles.css'
import Menu from './Menu'

const Admin = lazy(() => import('./Admin'))
const Master = lazy(() => import('./Master'))

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Suspense fallback={<p className="page-state" role="status">Carregando…</p>}>
      <Routes>
        <Route path="/" element={<Menu />} />
        <Route path="/admin" element={<Master />} />
        <Route path="/:slug" element={<Menu />} />
        <Route path="/:slug/admin" element={<Admin />} />
        <Route path="*" element={<p className="page-state">Página indisponível. <a href="/">Voltar ao cardápio</a></p>} />
      </Routes>
    </Suspense>
  </BrowserRouter>,
)
