import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { ArrowLeft, Check, Camera, Images } from 'lucide-react';
import type { Missao, RankingAgente } from '../types/database';

interface CelebrationScreenProps {
  justUploaded: boolean;
  cartaoId: number | string;
  missoesDoCartao: Missao[];
  completedMissionIds: Set<string>;
  extrasCount: number;
  ranking: RankingAgente[];
  permitirAlbumConvidados: boolean;
  albumUrl?: string;
  onBackToMissions: () => void;
  onSelectMission: (missao: Missao) => void;
}

export function CelebrationScreen({
  justUploaded,
  cartaoId,
  missoesDoCartao,
  completedMissionIds,
  extrasCount,
  ranking,
  permitirAlbumConvidados,
  albumUrl = '/album',
  onBackToMissions,
  onSelectMission,
}: CelebrationScreenProps) {
  useEffect(() => {
    if (!justUploaded) return;

    const colors = ['#B86B77', '#D99BA5', '#F7E8EB', '#D4AF37', '#2D2628'];
    confetti({
      particleCount: 70,
      spread: 75,
      origin: { y: 0.25 },
      colors,
    });

    const timer = window.setTimeout(() => {
      confetti({
        particleCount: 40,
        angle: 60,
        spread: 55,
        origin: { x: 0.15, y: 0.45 },
        colors,
      });
      confetti({
        particleCount: 40,
        angle: 120,
        spread: 55,
        origin: { x: 0.85, y: 0.45 },
        colors,
      });
    }, 280);

    return () => window.clearTimeout(timer);
  }, [justUploaded]);

  const currentIndex = ranking.findIndex(
    (item) => String(item.cartao_id) === String(cartaoId)
  );
  const currentStats = currentIndex >= 0 ? ranking[currentIndex] : null;
  const position = currentIndex >= 0 ? currentIndex + 1 : ranking.length + 1;
  const totalCenas =
    currentStats?.total_cenas ?? completedMissionIds.size + extrasCount;
  const totalPontos = currentStats?.pontos_totais ?? totalCenas * 50;

  const remainingMissions = missoesDoCartao.filter(
    (m) => !completedMissionIds.has(String(m.id))
  );

  const leaderCenas = ranking[0]?.total_cenas ?? totalCenas;
  const gapToFirst = Math.max(0, leaderCenas - totalCenas);

  let motivationalLine = 'Continue clicando os melhores momentos!';
  if (totalCenas === 0) {
    motivationalLine = 'Capture sua primeira cena para entrar no pódio!';
  } else if (position === 1 && ranking.length > 0) {
    motivationalLine = 'Você lidera o safári fotográfico agora!';
  } else if (gapToFirst === 0) {
    motivationalLine = 'Empate na ponta! Mais uma cena e o 1.º lugar é seu.';
  } else if (gapToFirst === 1) {
    motivationalLine = 'O 1.º lugar está a um passo. Acha mais uma?';
  } else {
    motivationalLine = `Faltam ${gapToFirst} cenas para alcançar a liderança.`;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto max-w-md px-5 pb-24 pt-7"
    >
      {/* Topo com círculo verde oliva + check */}
      <div className="text-center">
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', bounce: 0.45, duration: 0.6 }}
          className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-olive text-white shadow-editorial"
        >
          <Check className="h-6 w-6" strokeWidth={2.2} />
        </motion.div>

        <h1 className="font-editorial mt-4 text-3xl font-medium italic text-ink">
          {justUploaded ? 'Você subiu!' : 'Classificação ao vivo'}
        </h1>

        <p className="font-editorial mt-1 text-6xl font-normal leading-none tracking-tight text-ink">
          {position}.º
        </p>

        <p className="mt-3 text-sm font-medium text-ink">
          Você está em <span className="font-semibold">{position}.º</span> no casamento com{' '}
          <span className="font-semibold">
            {totalCenas} {totalCenas === 1 ? 'cena' : 'cenas'}
          </span>{' '}
          <span className="text-olive">({totalPontos} pts)</span>
        </p>
        <p className="font-editorial mt-0.5 text-base italic text-warmgray">
          {motivationalLine}
        </p>

        {/* Linha de progresso dinâmica (3 a 6 bolinhas) */}
        <div className="mx-auto mt-6 max-w-[280px]">
          <div className="relative flex items-center justify-between">
            <div className="absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-hairline" />
            {missoesDoCartao.map((missao) => {
              const done = completedMissionIds.has(String(missao.id));
              return (
                <div
                  key={String(missao.id)}
                  className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full border transition ${
                    done
                      ? 'border-olive bg-olive text-white'
                      : 'border-hairline bg-card text-transparent'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                </div>
              );
            })}
          </div>
          <p className="mt-2.5 text-xs text-warmgray">
            {completedMissionIds.size} de {missoesDoCartao.length} capturadas
            {extrasCount > 0 ? ` · +${extrasCount} ${extrasCount === 1 ? 'extra' : 'extras'}` : ''}
          </p>
        </div>
      </div>

      {/* Card: Ainda faltam capturar */}
      <div className="mt-7 rounded-2xl border border-hairline bg-card p-5 shadow-editorial">
        <p className="micro-label">AINDA FALTAM CAPTURAR</p>
        {remainingMissions.length === 0 ? (
          <p className="mt-2.5 text-sm font-medium text-olive">
            Todas as {missoesDoCartao.length} missões principais concluídas! Você pode continuar enviando flagras extras.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {remainingMissions.map((missao) => (
              <li key={String(missao.id)}>
                <button
                  type="button"
                  onClick={() => onSelectMission(missao)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left text-sm text-ink transition hover:bg-paper"
                >
                  <span className="flex items-center gap-2.5">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-olive" />
                    <span>{missao.titulo}</span>
                  </span>
                  <Camera className="h-3.5 w-3.5 shrink-0 text-olive" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Card: TOP 10 AGENTES */}
      <div className="mt-4 rounded-2xl border border-hairline bg-card p-5 shadow-editorial">
        <div className="flex items-center justify-between border-b border-hairline pb-3">
          <span className="micro-label">TOP 10 AGENTES</span>
          <span className="micro-label">PONTOS</span>
        </div>

        {ranking.length === 0 ? (
          <p className="py-5 text-center text-sm text-warmgray">
            Nenhuma foto enviada ainda. Seja o primeiro agente a pontuar!
          </p>
        ) : (
          <ul className="divide-y divide-hairline/70">
            {ranking.slice(0, 10).map((agent, idx) => {
              const isMe = String(agent.cartao_id) === String(cartaoId);
              return (
                <li
                  key={String(agent.cartao_id)}
                  className={`flex items-center justify-between py-3 ${
                    isMe ? '-mx-2 rounded-xl bg-olive-soft/70 px-2 font-semibold' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-5 text-xs font-medium tabular-nums text-warmgray">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <span className="block truncate text-sm text-ink">
                        {agent.nome_convidado}
                      </span>
                      <span className="block text-[10px] text-warmgray">
                        {agent.total_cenas} {agent.total_cenas === 1 ? 'cena' : 'cenas'}
                        {agent.pontos_quiz > 0 ? ` · +${agent.pontos_quiz} quiz` : ''}
                      </span>
                    </div>
                    {isMe && (
                      <span className="shrink-0 rounded-full bg-olive px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                        Você
                      </span>
                    )}
                  </div>
                  <span className="ml-3 text-sm font-semibold tabular-nums text-olive">
                    {agent.pontos_totais} pts
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Rodapé com ações */}
      <div className="mt-6 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onBackToMissions}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-olive-hover"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar às minhas missões
        </button>

        {permitirAlbumConvidados && (
          <Link
            to={albumUrl}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-hairline bg-card px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-ink transition hover:border-olive/40"
          >
            <Images className="h-4 w-4 text-olive" />
            Ver Álbum Coletivo
          </Link>
        )}
      </div>
    </motion.div>
  );
}
