import { useRef, useState, type FormEvent } from 'react';
import imageCompression from 'browser-image-compression';
import {
  Check,
  Heart,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { CardapioItem } from '../../types/database';
import {
  deleteMediaFromBucket,
  supabase,
  uploadMediaToBucket,
} from '../../lib/supabase';
import { CARDAPIO_CATEGORIES, CARDAPIO_TAGS } from '../../pages/CardapioPage';

interface AdminCardapioTabProps {
  eventoId: string;
  items: CardapioItem[];
  onRefresh: () => Promise<void>;
}

const PRESET_MENU_ITEMS = [
  {
    categoria: 'Entradas',
    titulo: 'Bruschetta de Brie com Mel Trufado',
    descricao: 'Pão artesanal tostado, queijo brie derretido, mel trufado e tomilho.',
    tags: [],
  },
  {
    categoria: 'Entradas',
    titulo: 'Ceviche Clássico de Peixe Branco',
    descricao: 'Cubos frescos marinados no limão, cebola roxa, coentro e milho crocante.',
    tags: ['Sem Glúten', 'Sem Lactose'],
  },
  {
    categoria: 'Pratos Principais',
    titulo: 'Filé Mignon ao Molho de Vinho Tinto',
    descricao: 'Acompanhado de risoto cremoso de queijo grana padano e ervas finas.',
    tags: ['Sem Glúten'],
  },
  {
    categoria: 'Pratos Principais',
    titulo: 'Nhoque de Batata Baroa ao Pesto',
    descricao: 'Massa artesanal leve ao pesto de manjericão fresco e tomate confit.',
    tags: ['Vegano', 'Sem Lactose'],
  },
  {
    categoria: 'Sobremesas',
    titulo: 'Cheesecake de Frutas Vermelhas',
    descricao: 'Base crocante amanteigada com calda artesanal de morango e amora.',
    tags: [],
  },
  {
    categoria: 'Mesa de Doces',
    titulo: 'Camafeu de Nozes e Bem-Casados',
    descricao: 'Clássicos tradicionais preparados especialmente para o casamento.',
    tags: ['Contém Nozes'],
  },
  {
    categoria: 'Drinks & Bebidas',
    titulo: 'Gin Tônica Botânico da Vitória',
    descricao: 'Gin artesanal, água tônica, zimbro, alecrim fresco e lâmina de limão siciliano.',
    tags: ['Alcoólico', 'Sem Glúten', 'Sem Lactose'],
  },
  {
    categoria: 'Drinks & Bebidas',
    titulo: 'Soda Italiana de Maracujá & Hortelã',
    descricao: 'Refrescante, cítrica e levemente adocicada com água com gás.',
    tags: ['Sem Álcool', 'Vegano', 'Sem Glúten', 'Sem Lactose'],
  },
];

export function AdminCardapioTab({
  eventoId,
  items,
  onRefresh,
}: AdminCardapioTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [editingItem, setEditingItem] = useState<CardapioItem | null>(null);
  const [titulo, setTitulo] = useState('');
  const [categoria, setCategoria] = useState<string>(CARDAPIO_CATEGORIES[0]);
  const [descricao, setDescricao] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [urlFoto, setUrlFoto] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');

  const [filterCat, setFilterCat] = useState<string>('Todas');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  function resetForm() {
    setEditingItem(null);
    setTitulo('');
    setCategoria(CARDAPIO_CATEGORIES[0]);
    setDescricao('');
    setTags([]);
    setUrlFoto('');
    setSelectedFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
  }

  function startEdit(item: CardapioItem) {
    setEditingItem(item);
    setTitulo(item.titulo);
    setCategoria(item.categoria);
    setDescricao(item.descricao || '');
    setTags(Array.isArray(item.tags) ? item.tags : []);
    setUrlFoto(item.url_foto || '');
    setSelectedFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function toggleTag(tag: string) {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    const cleanTitle = titulo.trim();
    if (!cleanTitle) return;

    setBusy(true);
    setStatusMsg('');
    try {
      let finalPhotoUrl = urlFoto;
      if (selectedFile) {
        const compressed = await imageCompression(selectedFile, {
          maxSizeMB: 0.4,
          maxWidthOrHeight: 1200,
          useWebWorker: true,
        });
        const ext = compressed.type === 'image/png' ? 'png' : 'jpg';
        finalPhotoUrl = await uploadMediaToBucket(compressed, 'CARDAPIO', ext);
        if (editingItem?.url_foto && editingItem.url_foto !== finalPhotoUrl) {
          await deleteMediaFromBucket(editingItem.url_foto);
        }
      }

      const payload = {
        titulo: cleanTitle,
        categoria,
        descricao: descricao.trim(),
        tags,
        url_foto: finalPhotoUrl,
      };

      if (editingItem) {
        const { error } = await supabase
          .from('cardapio_itens')
          .update(payload)
          .eq('id', editingItem.id);
        if (error) throw new Error(error.message);
        setStatusMsg('Item do cardápio atualizado!');
      } else {
        const { error } = await supabase
          .from('cardapio_itens')
          .insert({ ...payload, ativo: true, curtidas: 0, evento_id: eventoId });
        if (error) throw new Error(error.message);
        setStatusMsg('Novo item adicionado ao cardápio!');
      }

      resetForm();
      await onRefresh();
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao salvar item do cardápio.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(item: CardapioItem) {
    setBusy(true);
    try {
      const { error } = await supabase
        .from('cardapio_itens')
        .update({ ativo: !item.ativo })
        .eq('id', item.id);
      if (error) throw new Error(error.message);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(item: CardapioItem) {
    if (!window.confirm(`Excluir "${item.titulo}" do cardápio?`)) return;
    setBusy(true);
    try {
      const { error } = await supabase
        .from('cardapio_itens')
        .delete()
        .eq('id', item.id);
      if (error) throw new Error(error.message);
      if (item.url_foto) {
        await deleteMediaFromBucket(item.url_foto);
      }
      if (editingItem?.id === item.id) resetForm();
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleLoadPresetMenu() {
    setBusy(true);
    setStatusMsg('');
    try {
      const existing = new Set(items.map((i) => i.titulo.trim().toLowerCase()));
      const toInsert = PRESET_MENU_ITEMS.filter(
        (p) => !existing.has(p.titulo.toLowerCase())
      ).map((p) => ({
        ...p,
        url_foto: '',
        ativo: true,
        curtidas: 0,
        evento_id: eventoId,
      }));
      if (toInsert.length === 0) {
        setStatusMsg('Os pratos de exemplo já estão cadastrados.');
        return;
      }
      const { error } = await supabase.from('cardapio_itens').insert(toInsert);
      if (error) throw new Error(error.message);
      await onRefresh();
      setStatusMsg(`${toInsert.length} sugestões carregadas no cardápio!`);
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao carregar sugestões.'
      );
    } finally {
      setBusy(false);
    }
  }

  const displayedItems =
    filterCat === 'Todas'
      ? items
      : items.filter((i) => i.categoria === filterCat);

  return (
    <div className="space-y-6">
      {/* Cabeçalho + Carregar exemplo */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-hairline bg-card p-6 shadow-editorial sm:flex-row sm:items-center">
        <div>
          <p className="micro-label">CARDÁPIO DIGITAL (/cardapio)</p>
          <h2 className="font-editorial mt-1 text-2xl font-medium italic text-ink">
            Pratos, Doces &amp; Drinks ({items.length})
          </h2>
          <p className="mt-1 text-xs text-warmgray">
            Gerencie pratos por categoria, fotos e selos de restrição alimentar.
          </p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleLoadPresetMenu}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl border border-olive/35 bg-olive-soft px-4 py-2.5 text-xs font-semibold text-olive transition hover:bg-olive hover:text-white disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4" />
          Carregar sugestão de cardápio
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

      {/* Formulário Criar / Editar */}
      <form
        onSubmit={handleSave}
        className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial"
      >
        <div className="flex items-center justify-between">
          <p className="micro-label">
            {editingItem ? 'EDITAR ITEM DO CARDÁPIO' : 'ADICIONAR NOVO ITEM'}
          </p>
          {editingItem && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-warmgray hover:text-ink"
            >
              Cancelar edição
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="micro-label block">Nome do prato ou drink</label>
            <input
              type="text"
              required
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex.: Risoto de Cogumelos Selvagens"
              className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="micro-label block">Categoria</label>
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            >
              {CARDAPIO_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="micro-label block">Descrição (opcional)</label>
            <textarea
              rows={2}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ingredientes, harmonização ou detalhes..."
              className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm text-ink focus:border-olive focus:bg-white focus:outline-none"
            />
          </div>

          {/* Selos e tags */}
          <div className="sm:col-span-2">
            <label className="micro-label block">Selos &amp; Restrições</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {CARDAPIO_TAGS.map((tag) => {
                const active = tags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'bg-olive text-white'
                        : 'border border-hairline bg-paper/60 text-warmgray hover:text-ink'
                    }`}
                  >
                    {active && <Check className="h-3 w-3" />}
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Upload de foto opcional */}
          <div className="sm:col-span-2">
            <label className="micro-label block">Foto opcional</label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (previewUrl) URL.revokeObjectURL(previewUrl);
                setSelectedFile(file);
                setPreviewUrl(URL.createObjectURL(file));
              }}
            />

            <div className="mt-2 flex flex-wrap items-center gap-3">
              {(previewUrl || urlFoto) && (
                <div className="relative h-16 w-24 overflow-hidden rounded-xl border border-hairline">
                  <img
                    src={previewUrl || urlFoto}
                    alt="Prévia"
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);
                      setPreviewUrl('');
                      setUrlFoto('');
                    }}
                    className="absolute right-1 top-1 rounded-full bg-ink/75 p-0.5 text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-hairline bg-paper/70 px-4 py-2.5 text-xs font-medium text-ink transition hover:border-olive/50"
              >
                <ImagePlus className="h-4 w-4 text-olive" />
                {previewUrl || urlFoto ? 'Trocar foto' : 'Enviar foto do prato'}
              </button>
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            disabled={busy || !titulo.trim()}
            className="inline-flex items-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-white transition hover:bg-olive-hover disabled:opacity-55"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : editingItem ? (
              <Check className="h-4 w-4" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            {editingItem ? 'Salvar Alterações' : 'Adicionar ao Cardápio'}
          </button>
        </div>
      </form>

      {/* Lista com filtro */}
      <div className="rounded-3xl border border-hairline bg-card p-5 shadow-editorial">
        <div className="flex flex-wrap gap-1.5 border-b border-hairline pb-4">
          {['Todas', ...CARDAPIO_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(cat)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                filterCat === cat
                  ? 'bg-olive text-white'
                  : 'border border-hairline bg-paper/60 text-warmgray hover:text-ink'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {displayedItems.length === 0 ? (
          <p className="py-8 text-center text-sm text-warmgray">
            Nenhum item cadastrado nesta categoria.
          </p>
        ) : (
          <ul className="divide-y divide-hairline">
            {displayedItems.map((item) => (
              <li
                key={item.id}
                className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  {item.url_foto ? (
                    <img
                      src={item.url_foto}
                      alt={item.titulo}
                      className="h-14 w-16 shrink-0 rounded-xl border border-hairline object-cover"
                    />
                  ) : null}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-paper px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-warmgray">
                        {item.categoria}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-olive">
                        <Heart className="h-3 w-3 fill-olive" />
                        {item.curtidas || 0}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-sm font-semibold ${
                        item.ativo ? 'text-ink' : 'text-warmgray line-through'
                      }`}
                    >
                      {item.titulo}
                    </p>
                    {item.descricao && (
                      <p className="mt-0.5 text-xs text-warmgray">
                        {item.descricao}
                      </p>
                    )}
                    {Array.isArray(item.tags) && item.tags.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {item.tags.map((t) => (
                          <span
                            key={t}
                            className="rounded-full border border-hairline bg-paper/70 px-2 py-0.5 text-[10px] text-warmgray"
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(item)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                      item.ativo
                        ? 'bg-olive-soft text-olive'
                        : 'border border-hairline bg-paper text-warmgray'
                    }`}
                  >
                    {item.ativo ? 'Visível' : 'Oculto'}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className="rounded-lg p-1.5 text-warmgray hover:bg-paper hover:text-ink"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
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
