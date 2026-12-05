import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Heart, Loader2, Sparkles, UtensilsCrossed } from 'lucide-react';
import type { CardapioItem, ConfiguracaoCasamento, Evento } from '../types/database';
import { DEFAULT_CONFIG, supabase } from '../lib/supabase';
import { checkEventAvailability, resolveEventoAndConfig } from '../lib/eventoScope';
import { useEventTheme } from '../lib/eventThemes';
import { GuestBottomNav } from '../components/GuestBottomNav';
import { EventUnavailableScreen } from '../components/EventUnavailableScreen';

export const CARDAPIO_CATEGORIES = [
  'Entradas',
  'Pratos Principais',
  'Sobremesas',
  'Mesa de Doces',
  'Drinks & Bebidas',
] as const;

export const CARDAPIO_TAGS = [
  'Sem Glúten',
  'Sem Lactose',
  'Vegano',
  'Contém Nozes',
  'Alcoólico',
  'Sem Álcool',
] as const;

const LIKES_STORAGE_KEY = 'missao_casamento_likes_cardapio';

function readLocalLikes(): Set<string> {
  try {
    const raw = localStorage.getItem(LIKES_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

export function CardapioPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  useEventTheme(evento?.tema_cor);
  const [config, setConfig] = useState<ConfiguracaoCasamento>(DEFAULT_CONFIG);
  const [items, setItems] = useState<CardapioItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('Tudo');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [likedIds, setLikedIds] = useState<Set<string>>(readLocalLikes);
  const [pendingLikeId, setPendingLikeId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const { evento: ev, config: cfg } = await resolveEventoAndConfig(slug);
      setEvento(ev);
      setConfig(cfg);

      let query = supabase
        .from('cardapio_itens')
        .select('*')
        .eq('ativo', true)
        .order('criado_em', { ascending: true });
      if (ev?.id) {
        query = query.eq('evento_id', ev.id);
      }

      const res = await query;
      setItems((res.data ?? []) as CardapioItem[]);
    } catch (err) {
      console.error('Erro ao carregar cardápio:', err);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function toggleTagFilter(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function handleToggleLike(item: CardapioItem) {
    if (pendingLikeId === item.id) return;
    setPendingLikeId(item.id);

    const alreadyLiked = likedIds.has(item.id);
    const delta = alreadyLiked ? -1 : 1;
    const nextCount = Math.max(0, (item.curtidas || 0) + delta);

    const nextLiked = new Set(likedIds);
    if (alreadyLiked) nextLiked.delete(item.id);
    else nextLiked.add(item.id);

    // Atualização otimista
    setLikedIds(nextLiked);
    localStorage.setItem(LIKES_STORAGE_KEY, JSON.stringify(Array.from(nextLiked)));
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, curtidas: nextCount } : i))
    );

    try {
      const { error } = await supabase
        .from('cardapio_itens')
        .update({ curtidas: nextCount })
        .eq('id', item.id);
      if (error) throw error;
    } catch (err) {
      console.error('Erro ao curtir item:', err);
    } finally {
      setPendingLikeId(null);
    }
  }

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeCategory !== 'Tudo' && item.categoria !== activeCategory) {
        return false;
      }
      if (selectedTags.length > 0) {
        const itemTags = Array.isArray(item.tags) ? item.tags : [];
        return selectedTags.every((t) => itemTags.includes(t));
      }
      return true;
    });
  }, [items, activeCategory, selectedTags]);

  const groupedByCategory = useMemo(() => {
    const map = new Map<string, CardapioItem[]>();
    for (const cat of CARDAPIO_CATEGORIES) {
      map.set(cat, []);
    }
    for (const item of filteredItems) {
      const cat = item.categoria || 'Entradas';
      const list = map.get(cat) ?? [];
      list.push(item);
      map.set(cat, list);
    }
    return Array.from(map.entries()).filter(([, list]) => list.length > 0);
  }, [filteredItems]);

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center px-6 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-olive" />
        <p className="font-editorial mt-3 text-xl italic text-warmgray">
          Preparando o menu da noite...
        </p>
        <GuestBottomNav slug={evento?.slug ?? slug} modulos={evento?.modulos_ativos} />
      </div>
    );
  }

  const availability = checkEventAvailability(evento, {
    moduleKey: 'cardapio',
    slugProvided: Boolean(slug),
  });
  if (!availability.allowed) {
    return <EventUnavailableScreen evento={evento} availability={availability} />;
  }

  return (
    <div className="min-h-[100dvh] pb-28">
      <div className="mx-auto max-w-3xl px-5 pt-7">
        {/* Cabeçalho editorial */}
        <header className="text-center">
          <p className="micro-label">
            MENU DA CELEBRAÇÃO · {config.nomes_noivos.toUpperCase()}
          </p>
          <h1 className="font-editorial mt-2 text-4xl font-medium italic text-ink sm:text-5xl">
            Cardápio Digital
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-warmgray">
            Explore os sabores preparados para esta noite e curta os seus favoritos.
          </p>
        </header>

        {/* Abas de Categoria */}
        <div className="mt-6 flex gap-2 overflow-x-auto pb-1">
          {['Tudo', ...CARDAPIO_CATEGORIES].map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-medium transition ${
                  active
                    ? 'bg-olive text-white shadow-sm'
                    : 'border border-hairline bg-card text-warmgray hover:text-ink'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Filtros rápidos por restrição alimentar / bebida */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-warmgray">
            Filtros:
          </span>
          {CARDAPIO_TAGS.map((tag) => {
            const active = selectedTags.includes(tag);
            return (
              <button
                key={tag}
                type="button"
                onClick={() => toggleTagFilter(tag)}
                className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                  active
                    ? 'bg-ink text-white'
                    : 'border border-hairline bg-card/80 text-warmgray hover:border-olive/40 hover:text-ink'
                }`}
              >
                {tag}
              </button>
            );
          })}
          {selectedTags.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedTags([])}
              className="ml-1 text-[11px] font-medium text-olive underline"
            >
              Limpar
            </button>
          )}
        </div>

        {/* Lista de itens */}
        {items.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial">
            <UtensilsCrossed className="mx-auto h-7 w-7 text-olive" strokeWidth={1.6} />
            <p className="font-editorial mt-3 text-2xl italic text-ink">
              Cardápio em preparação
            </p>
            <p className="mt-1.5 text-sm text-warmgray">
              Os pratos e bebidas da festa aparecerão aqui em breve.
            </p>
          </div>
        ) : groupedByCategory.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-hairline bg-card p-8 text-center shadow-editorial">
            <Sparkles className="mx-auto h-6 w-6 text-olive" />
            <p className="font-editorial mt-2 text-2xl italic text-ink">
              Nenhum item com esses filtros
            </p>
            <p className="mt-1 text-sm text-warmgray">
              Tente remover algum filtro alimentar para ver mais opções.
            </p>
          </div>
        ) : (
          <div className="mt-7 space-y-8">
            {groupedByCategory.map(([category, catItems]) => (
              <section key={category}>
                <div className="mb-3 flex items-center gap-3">
                  <h2 className="font-editorial text-2xl font-medium italic text-ink">
                    {category}
                  </h2>
                  <div className="h-px flex-1 bg-hairline" />
                  <span className="text-xs text-warmgray">{catItems.length}</span>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {catItems.map((item) => {
                    const isLiked = likedIds.has(item.id);
                    const tags = Array.isArray(item.tags) ? item.tags : [];

                    return (
                      <motion.article
                        key={item.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex flex-col justify-between overflow-hidden rounded-2xl border border-hairline bg-card shadow-editorial"
                      >
                        {item.url_foto && (
                          <div className="aspect-[16/10] w-full overflow-hidden bg-paper">
                            <img
                              src={item.url_foto}
                              alt={item.titulo}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          </div>
                        )}

                        <div className="flex flex-1 flex-col justify-between p-4">
                          <div>
                            <div className="flex items-start justify-between gap-3">
                              <h3 className="font-editorial text-xl font-medium leading-snug text-ink">
                                {item.titulo}
                              </h3>

                              <button
                                type="button"
                                onClick={() => handleToggleLike(item)}
                                aria-label={`Curtir ${item.titulo}`}
                                className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                                  isLiked
                                    ? 'border-olive/40 bg-olive-soft text-olive'
                                    : 'border-hairline bg-paper/70 text-warmgray hover:border-olive/40 hover:text-olive'
                                }`}
                              >
                                <Heart
                                  className={`h-3.5 w-3.5 ${
                                    isLiked ? 'fill-olive text-olive' : ''
                                  }`}
                                />
                                <span className="tabular-nums">{item.curtidas || 0}</span>
                              </button>
                            </div>

                            {item.descricao && (
                              <p className="mt-1.5 text-xs leading-relaxed text-warmgray">
                                {item.descricao}
                              </p>
                            )}
                          </div>

                          {tags.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-full border border-hairline bg-paper px-2.5 py-0.5 text-[10px] font-medium text-warmgray"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </motion.article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      <GuestBottomNav slug={evento?.slug ?? slug} modulos={evento?.modulos_ativos} />
    </div>
  );
}
