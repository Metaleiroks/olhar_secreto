import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { HomePage } from './pages/HomePage';
import { SpyCardPage } from './pages/SpyCardPage';

const AlbumPage = lazy(() =>
  import('./pages/AlbumPage').then((m) => ({ default: m.AlbumPage }))
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);
const TelaoPage = lazy(() =>
  import('./pages/TelaoPage').then((m) => ({ default: m.TelaoPage }))
);
const CardapioPage = lazy(() =>
  import('./pages/CardapioPage').then((m) => ({ default: m.CardapioPage }))
);
const GuiaPage = lazy(() =>
  import('./pages/GuiaPage').then((m) => ({ default: m.GuiaPage }))
);
const GravataPage = lazy(() =>
  import('./pages/GravataPage').then((m) => ({ default: m.GravataPage }))
);
const MusicaPage = lazy(() =>
  import('./pages/MusicaPage').then((m) => ({ default: m.MusicaPage }))
);
const RecadosPage = lazy(() =>
  import('./pages/RecadosPage').then((m) => ({ default: m.RecadosPage }))
);

function PageLoader() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-olive" />
      <p className="font-editorial mt-3 text-xl italic text-warmgray">
        Carregando...
      </p>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/m/:codigo" element={<SpyCardPage />} />
          <Route path="/album" element={<AlbumPage />} />
          <Route path="/cardapio" element={<CardapioPage />} />
          <Route path="/guia" element={<GuiaPage />} />
          <Route path="/gravata" element={<GravataPage />} />
          <Route path="/musica" element={<MusicaPage />} />
          <Route path="/recados" element={<RecadosPage />} />
          <Route path="/telao" element={<TelaoPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
