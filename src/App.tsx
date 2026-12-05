import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { LandingPage } from './pages/LandingPage';
import { HomePage } from './pages/HomePage';
import { SpyCardPage } from './pages/SpyCardPage';

const NoivosLoginPage = lazy(() =>
  import('./pages/NoivosLoginPage').then((m) => ({ default: m.NoivosLoginPage }))
);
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
const RecepcaoPage = lazy(() =>
  import('./pages/RecepcaoPage').then((m) => ({ default: m.RecepcaoPage }))
);
const MesasPage = lazy(() =>
  import('./pages/MesasPage').then((m) => ({ default: m.MesasPage }))
);
const DjPage = lazy(() =>
  import('./pages/DjPage').then((m) => ({ default: m.DjPage }))
);
const QuizPage = lazy(() =>
  import('./pages/QuizPage').then((m) => ({ default: m.QuizPage }))
);
const ResumoPage = lazy(() =>
  import('./pages/ResumoPage').then((m) => ({ default: m.ResumoPage }))
);
const OrcamentoPage = lazy(() =>
  import('./pages/OrcamentoPage').then((m) => ({ default: m.OrcamentoPage }))
);
const RsvpPage = lazy(() =>
  import('./pages/RsvpPage').then((m) => ({ default: m.RsvpPage }))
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
          {/* Rota Raiz Comercial + Portais de Entrada */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/noivos" element={<NoivosLoginPage />} />

          {/* Acesso direto por código do cartão */}
          <Route path="/m/:codigo" element={<SpyCardPage />} />

          {/* Portais de eventos 100% isolados por slug (/e/:slug/*) */}
          <Route path="/e/:slug" element={<HomePage />} />
          <Route path="/e/:slug/m/:codigo" element={<SpyCardPage />} />
          <Route path="/e/:slug/album" element={<AlbumPage />} />
          <Route path="/e/:slug/cardapio" element={<CardapioPage />} />
          <Route path="/e/:slug/guia" element={<GuiaPage />} />
          <Route path="/e/:slug/gravata" element={<GravataPage />} />
          <Route path="/e/:slug/musica" element={<MusicaPage />} />
          <Route path="/e/:slug/recados" element={<RecadosPage />} />
          <Route path="/e/:slug/quiz" element={<QuizPage />} />
          <Route path="/e/:slug/mesas" element={<MesasPage />} />
          <Route path="/e/:slug/rsvp" element={<RsvpPage />} />
          <Route path="/e/:slug/recepcao" element={<RecepcaoPage />} />
          <Route path="/e/:slug/dj" element={<DjPage />} />
          <Route path="/e/:slug/telao" element={<TelaoPage />} />
          <Route path="/e/:slug/resumo" element={<ResumoPage />} />

          {/* Orçamentos por Assessoria e Painel Admin SaaS */}
          <Route path="/orcamento" element={<OrcamentoPage />} />
          <Route path="/orcamento/:slugAssessoria" element={<OrcamentoPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
