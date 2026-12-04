import { useState, type FormEvent } from 'react';
import {
  Award,
  Check,
  HelpCircle,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { QuizPergunta, QuizResposta } from '../../types/database';
import { supabase } from '../../lib/supabase';

interface AdminQuizTabProps {
  eventoId: string;
  perguntas: QuizPergunta[];
  respostas: QuizResposta[];
  onRefresh: () => Promise<void>;
}

const PRESET_QUIZ_QUESTIONS = [
  {
    pergunta: 'Onde foi o primeiro beijo de Vitória & Luis?',
    opcoes: ['No cinema', 'Em um jantar à luz de velas', 'Na praia ao pôr do sol', 'Em uma festa de amigos'],
    indice_correta: 3,
    ordem: 1,
  },
  {
    pergunta: 'Quem demora mais para se arrumar antes de sair?',
    opcoes: ['Vitória, com certeza', 'Luis, escolhendo a roupa', 'Os dois empatam', 'Quem chegar primeiro no carro'],
    indice_correta: 0,
    ordem: 2,
  },
  {
    pergunta: 'Qual o destino dos sonhos para a lua de mel do casal?',
    opcoes: ['Itália & Grécia', 'Maldivas', 'Paris', 'Patagônia'],
    indice_correta: 0,
    ordem: 3,
  },
  {
    pergunta: 'Quem disse "Eu te amo" primeiro?',
    opcoes: ['Vitória', 'Luis', 'Disseram ao mesmo tempo', 'Foi por mensagem'],
    indice_correta: 1,
    ordem: 4,
  },
  {
    pergunta: 'Qual é o programa favorito deles em um domingo chuvoso?',
    opcoes: ['Maratonar série com pipoca', 'Cozinhar juntos', 'Jogar videogame/jogos', 'Dormir até tarde'],
    indice_correta: 0,
    ordem: 5,
  },
  {
    pergunta: 'Quem é o mais competitivo nos jogos de tabuleiro?',
    opcoes: ['Vitória', 'Luis', 'Nenhum dos dois', 'Depende do jogo'],
    indice_correta: 1,
    ordem: 6,
  },
  {
    pergunta: 'Qual comida o casal nunca recusa em um encontro?',
    opcoes: ['Sushi', 'Pizza artesanal', 'Churrasco', 'Massa italiana'],
    indice_correta: 1,
    ordem: 7,
  },
  {
    pergunta: 'Quem chorou primeiro na hora do pedido de casamento?',
    opcoes: ['Vitória', 'Luis', 'Os dois choraram juntos', 'Ninguém chorou'],
    indice_correta: 2,
    ordem: 8,
  },
];

export function AdminQuizTab({
  eventoId,
  perguntas,
  respostas,
  onRefresh,
}: AdminQuizTabProps) {
  const [editing, setEditing] = useState<QuizPergunta | null>(null);
  const [pergunta, setPergunta] = useState('');
  const [opcoes, setOpcoes] = useState(['', '', '', '']);
  const [indiceCorreta, setIndiceCorreta] = useState(0);
  const [ordem, setOrdem] = useState(perguntas.length + 1);

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  function resetForm() {
    setEditing(null);
    setPergunta('');
    setOpcoes(['', '', '', '']);
    setIndiceCorreta(0);
    setOrdem(perguntas.length + 1);
  }

  function startEdit(q: QuizPergunta) {
    setEditing(q);
    setPergunta(q.pergunta);
    const padded = [0, 1, 2, 3].map((i) => q.opcoes?.[i] || '');
    setOpcoes(padded);
    setIndiceCorreta(q.indice_correta ?? 0);
    setOrdem(q.ordem || 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    const cleanQ = pergunta.trim();
    const cleanOptions = opcoes.map((o) => o.trim()).filter(Boolean);
    if (!cleanQ || cleanOptions.length < 2) {
      setStatusMsg('Informe a pergunta e pelo menos 2 opções.');
      return;
    }

    setBusy(true);
    setStatusMsg('');
    try {
      const payload = {
        pergunta: cleanQ,
        opcoes: cleanOptions,
        indice_correta: Math.min(indiceCorreta, cleanOptions.length - 1),
        ordem: Number(ordem) || 1,
      };
      if (editing) {
        const { error } = await supabase
          .from('quiz_perguntas')
          .update(payload)
          .eq('id', editing.id);
        if (error) throw new Error(error.message);
        setStatusMsg('Pergunta atualizada!');
      } else {
        const { error } = await supabase
          .from('quiz_perguntas')
          .insert({ ...payload, evento_id: eventoId });
        if (error) throw new Error(error.message);
        setStatusMsg('Pergunta adicionada ao Quiz!');
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao salvar pergunta.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleLoadPresets() {
    setBusy(true);
    setStatusMsg('');
    try {
      const existing = new Set(
        perguntas.map((p) => p.pergunta.trim().toLowerCase())
      );
      const toInsert = PRESET_QUIZ_QUESTIONS.filter(
        (q) => !existing.has(q.pergunta.toLowerCase())
      ).map((q) => ({ ...q, evento_id: eventoId }));
      if (toInsert.length === 0) {
        setStatusMsg('As 8 perguntas prontas já estão cadastradas!');
        return;
      }
      const { error } = await supabase.from('quiz_perguntas').insert(toInsert);
      if (error) throw new Error(error.message);
      await onRefresh();
      setStatusMsg(`${toInsert.length} perguntas carregadas! Edite as respostas certas para refletir a história do casal.`);
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao carregar perguntas prontas.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(q: QuizPergunta) {
    if (!window.confirm(`Excluir pergunta "${q.pergunta}"?`)) return;
    setBusy(true);
    try {
      await supabase.from('quiz_perguntas').delete().eq('id', q.id);
      if (editing?.id === q.id) resetForm();
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-hairline bg-card p-6 shadow-editorial sm:flex-row sm:items-center">
        <div>
          <p className="micro-label">QUIZ DO CASAL (/quiz)</p>
          <h2 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
            Quanto você conhece os noivos? ({perguntas.length})
          </h2>
          <p className="mt-1 text-xs text-warmgray">
            Cada acerto vale +25 pontos somados automaticamente ao Ranking Geral dos
            Agentes.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleLoadPresets}
          className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:bg-olive-hover disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" />
          Carregar 8 perguntas prontas de casal
        </button>
      </div>

      {statusMsg && (
        <div className="flex items-center justify-between rounded-2xl border border-olive/30 bg-olive-soft px-4 py-3 text-xs font-medium text-olive">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg('')}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Formulário criar/editar pergunta */}
        <form
          onSubmit={handleSave}
          className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial lg:col-span-2"
        >
          <div className="flex items-center justify-between">
            <p className="micro-label">
              {editing ? 'EDITAR PERGUNTA' : 'NOVA PERGUNTA'}
            </p>
            {editing && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-warmgray hover:text-ink"
              >
                Cancelar edição
              </button>
            )}
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label className="micro-label block">Pergunta</label>
              <input
                type="text"
                required
                value={pergunta}
                onChange={(e) => setPergunta(e.target.value)}
                placeholder="Ex.: Onde foi o primeiro beijo de Vitória & Luis?"
                className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="micro-label block">
                Alternativas (marque a bolinha da resposta correta)
              </label>
              <div className="mt-2 space-y-2">
                {opcoes.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="correct_idx"
                      checked={indiceCorreta === idx}
                      onChange={() => setIndiceCorreta(idx)}
                      className="h-4 w-4 accent-olive"
                    />
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => {
                        const copy = [...opcoes];
                        copy[idx] = e.target.value;
                        setOpcoes(copy);
                      }}
                      placeholder={`Opção ${idx + 1}`}
                      className="flex-1 rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-white hover:bg-olive-hover disabled:opacity-55"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : editing ? (
                <Check className="h-4 w-4" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {editing ? 'Salvar Pergunta' : 'Adicionar Pergunta'}
            </button>
          </div>
        </form>

        {/* Placar do Quiz */}
        <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
          <div className="flex items-center justify-between">
            <p className="micro-label">PARTICIPANTES DO QUIZ</p>
            <Award className="h-4 w-4 text-olive" />
          </div>
          <h3 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
            Respostas ({respostas.length})
          </h3>

          {respostas.length === 0 ? (
            <p className="mt-5 text-sm text-warmgray">
              Nenhum convidado respondeu o Quiz ainda.
            </p>
          ) : (
            <ul className="mt-4 max-h-80 divide-y divide-hairline overflow-y-auto">
              {[...respostas]
                .sort((a, b) => (b.pontos_ganhos || 0) - (a.pontos_ganhos || 0))
                .map((r) => (
                  <li
                    key={r.id}
                    className="flex items-center justify-between py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-ink">{r.nome_convidado}</p>
                      <p className="text-warmgray">{r.acertos} acertos</p>
                    </div>
                    <span className="rounded-full bg-olive-soft px-2.5 py-0.5 font-semibold text-olive">
                      +{r.pontos_ganhos} pts
                    </span>
                  </li>
                ))}
            </ul>
          )}
        </div>
      </div>

      {/* Lista de perguntas */}
      <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
        <h3 className="font-editorial text-2xl font-medium italic text-ink">
          Perguntas Cadastradas
        </h3>

        {perguntas.length === 0 ? (
          <p className="py-8 text-center text-sm text-warmgray">
            Nenhuma pergunta cadastrada ainda. Clique no botão acima para carregar as
            8 perguntas prontas!
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-hairline">
            {perguntas.map((q, idx) => (
              <li
                key={q.id}
                className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-start"
              >
                <div>
                  <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <HelpCircle className="h-4 w-4 shrink-0 text-olive" />
                    {idx + 1}. {q.pergunta}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(q.opcoes ?? []).map((opt, optIdx) => (
                      <span
                        key={optIdx}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] ${
                          optIdx === q.indice_correta
                            ? 'border-olive bg-olive-soft font-semibold text-olive'
                            : 'border-hairline bg-paper text-warmgray'
                        }`}
                      >
                        {optIdx === q.indice_correta ? '✓ ' : ''}
                        {opt}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => startEdit(q)}
                    className="rounded-lg p-1.5 text-warmgray hover:bg-paper hover:text-ink"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(q)}
                    className="rounded-lg p-1.5 text-warmgray hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
