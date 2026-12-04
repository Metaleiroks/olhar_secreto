import { useState } from 'react';
import { HeartHandshake, Trash2, Volume2 } from 'lucide-react';
import type {
  AdminRole,
  CofreMemoria,
  QuizPergunta,
  QuizResposta,
} from '../../types/database';
import { deleteMediaFromBucket, supabase } from '../../lib/supabase';
import { formatDateTimePt } from '../../lib/ranking';
import { AdminQuizTab } from './AdminQuizTab';

interface AdminQuizCofreTabProps {
  role: AdminRole;
  eventoId: string;
  perguntas: QuizPergunta[];
  respostas: QuizResposta[];
  memorias: CofreMemoria[];
  onRefresh: () => Promise<void>;
}

export function AdminQuizCofreTab({
  role,
  eventoId,
  perguntas,
  respostas,
  memorias,
  onRefresh,
}: AdminQuizCofreTabProps) {
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleDeleteMemoria(m: CofreMemoria) {
    if (!window.confirm(`Excluir memória de "${m.nome_convidado}"?`)) return;
    setBusyId(m.id);
    try {
      await supabase.from('cofre_memorias').delete().eq('id', m.id);
      if (m.url_audio) {
        await deleteMediaFromBucket(m.url_audio);
      }
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-8">
      <AdminQuizTab
        eventoId={eventoId}
        perguntas={perguntas}
        respostas={respostas}
        onRefresh={onRefresh}
      />

      {/* Cofre de Memórias (cartas e áudios) — Visível para Noivos e equipe com acesso autorizado */}
      <section className="space-y-4">
        <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
          <p className="micro-label">COFRE DE MEMÓRIAS (/recados)</p>
          <h2 className="font-editorial mt-1 flex items-center gap-2 text-2xl font-medium italic text-ink">
            <HeartHandshake className="h-5 w-5 text-olive" />
            Cartas &amp; Áudios dos Convidados ({memorias.length})
          </h2>
          {role !== 'noivos' && (
            <p className="mt-1 text-xs text-warmgray">
              Acesso liberado pela equipe aos recados enviados pelos convidados.
            </p>
          )}
        </div>

        {memorias.length === 0 ? (
          <div className="rounded-3xl border border-hairline bg-card p-8 text-center text-sm text-warmgray shadow-editorial">
            Nenhuma carta ou áudio enviado em /recados ainda.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {memorias.map((m) => (
              <article
                key={m.id}
                className="flex flex-col justify-between rounded-3xl border border-hairline bg-card p-5 shadow-editorial"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        {m.nome_convidado}
                      </p>
                      <p className="text-[11px] text-warmgray">
                        {formatDateTimePt(m.criado_em)}
                      </p>
                    </div>
                    {role === 'noivos' && (
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => handleDeleteMemoria(m)}
                        className="rounded-lg p-1.5 text-warmgray hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {m.mensagem && (
                    <p className="font-editorial mt-3 rounded-2xl border border-hairline bg-paper/55 p-4 text-lg italic leading-relaxed text-ink">
                      “{m.mensagem}”
                    </p>
                  )}
                </div>

                {m.url_audio && (
                  <div className="mt-4 rounded-2xl border border-hairline bg-paper/70 p-3">
                    <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-olive">
                      <Volume2 className="h-3.5 w-3.5" />
                      Mensagem de voz
                    </p>
                    <audio controls src={m.url_audio} className="w-full" />
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
