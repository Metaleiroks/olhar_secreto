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
          <Route path="/telao" element={<TelaoPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
