import { useRef, useState, type FormEvent } from 'react';
import imageCompression from 'browser-image-compression';
import {
  Check,
  Copy,
  ExternalLink,
  ImagePlus,
  KeyRound,
  Loader2,
  Save,
  ShieldCheck,
  Trash2,
  UserPlus,
  Wand2,
  X,
} from 'lucide-react';
import type {
  Assistente,
  ConfiguracaoCasamento,
  Evento,
  PerfilAssessoria,
  PermissionModuleKey,
  PermissoesEquipe,
} from '../../types/database';
import {
  buildEventUrl,
  generateRandomUniquePin,
  slugifyEventName,
} from '../../lib/eventoScope';
import {
  deleteMediaFromBucket,
  supabase,
  uploadMediaToBucket,
} from '../../lib/supabase';

interface AdminAssistantsTabProps {
  ownerId: string;
  perfil: PerfilAssessoria | null;
  config: ConfiguracaoCasamento;
  eventos: Evento[];
  assistentes: Assistente[];
  onPerfilSaved: (updated: PerfilAssessoria) => void;
  onConfigSaved: (updated: ConfiguracaoCasamento) => void;
  onRefresh: () => Promise<void>;
}

const ALL_MODULES: { key: PermissionModuleKey; label: string }[] = [
  { key: 'visao_geral', label: 'Visão Geral' },
  { key: 'convidados', label: 'Convidados & Mesas' },
  { key: 'cartoes', label: 'Cartões & Impressão' },
  { key: 'missoes', label: 'Banco de Missões' },
  { key: 'moderacao', label: 'Moderação do Álbum' },
  { key: 'cardapio', label: 'Cardápio' },
  { key: 'guia', label: 'Guia & Cronograma' },
  { key: 'fun', label: 'Gravata Pix & DJ' },
  { key: 'quiz', label: 'Quiz & Cofre' },
  { key: 'crm', label: 'Funil & Orçamentos' },
  { key: 'financeiro', label: 'Fornecedores & Financeiro' },
  { key: 'contrato', label: 'Contrato & Tarefas' },
  { key: 'equipe_dia', label: 'Equipe do Dia' },
  { key: 'modelos', label: 'Modelos de Evento' },
  { key: 'recepcao', label: 'Painel Recepção' },
  { key: 'dj', label: 'Painel DJ' },
];

export function AdminAssistantsTab({
  ownerId,
  perfil,
  config,
  eventos,
  assistentes,
  onPerfilSaved,
  onConfigSaved,
  onRefresh,
}: AdminAssistantsTabProps) {
  const logoInputRef = useRef<HTMLInputElement>(null);

  // Marca própria da assessoria em perfis_assessoria (isolado por user_id)
  const [nomeAssessoria, setNomeAssessoria] = useState(
    perfil?.nome_assessoria || config.nome_assessoria || 'Minha Assessoria'
  );
  const [slugOrcamento, setSlugOrcamento] = useState(
    perfil?.slug_orcamento || slugifyEventName(ownerId.slice(0, 8))
  );
  const [logoUrl, setLogoUrl] = useState(perfil?.logo_url || '');
  const [pinAssessoria, setPinAssessoria] = useState(
    config.pin_assessoria || '9999'
  );
  const [pinCerimonialista, setPinCerimonialista] = useState(
    config.pin_cerimonialista || ''
  );
  const [pinRecepcao, setPinRecepcao] = useState(config.pin_recepcao || '');
  const [pinDj, setPinDj] = useState(config.pin_dj || '');
  const [permissoesEquipe, setPermissoesEquipe] = useState<PermissoesEquipe>({
    cerimonialista: config.permissoes_equipe?.cerimonialista ?? [
      'convidados',
      'cartoes',
      'moderacao',
      'recepcao',
    ],
    recepcao: config.permissoes_equipe?.recepcao ?? ['recepcao'],
    dj: config.permissoes_equipe?.dj ?? ['dj'],
  });

  // Cadastro de Assistente Individual
  const [assNome, setAssNome] = useState('');
  const [assCargo, setAssCargo] = useState('Assistente de Eventos');
  const [assPin, setAssPin] = useState('');
  const [assPerms, setAssPerms] = useState<PermissionModuleKey[]>([
    'convidados',
    'recepcao',
    'guia',
  ]);

  const [busy, setBusy] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState(
    () => eventos[0]?.slug || 'vitoria-e-luis'
  );
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState('');

  async function handleUploadLogo(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: 0.3,
        maxWidthOrHeight: 800,
        useWebWorker: true,
      });
      const ext = compressed.type === 'image/png' ? 'png' : 'jpg';
      const newUrl = await uploadMediaToBucket(
        compressed,
        `ASSESSORIA_${ownerId.slice(0, 8)}`,
        ext
      );
      if (logoUrl) {
        await deleteMediaFromBucket(logoUrl);
      }
      setLogoUrl(newUrl);
      const { data, error } = await supabase
        .from('perfis_assessoria')
        .upsert(
          {
            user_id: ownerId,
            nome_assessoria: nomeAssessoria.trim() || 'Minha Assessoria',
            logo_url: newUrl,
            slug_orcamento: slugifyEventName(slugOrcamento || ownerId.slice(0, 8)),
          },
          { onConflict: 'user_id' }
        )
        .select()
        .single();
      if (error) throw error;
      onPerfilSaved(data as PerfilAssessoria);
      setStatusMsg('Logo da assessoria atualizada!');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Erro ao enviar logo.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveLogo() {
    if (!logoUrl) return;
    setBusy(true);
    try {
      await deleteMediaFromBucket(logoUrl);
      const { data } = await supabase
        .from('perfis_assessoria')
        .upsert(
          {
            user_id: ownerId,
            nome_assessoria: nomeAssessoria.trim() || 'Minha Assessoria',
            logo_url: '',
            slug_orcamento: slugifyEventName(slugOrcamento || ownerId.slice(0, 8)),
          },
          { onConflict: 'user_id' }
        )
        .select()
        .single();
      setLogoUrl('');
      if (data) onPerfilSaved(data as PerfilAssessoria);
    } finally {
      setBusy(false);
    }
  }

  function toggleTeamPermission(
    roleKey: keyof PermissoesEquipe,
    mod: PermissionModuleKey
  ) {
    setPermissoesEquipe((prev) => {
      const current = prev[roleKey] ?? [];
      const next = current.includes(mod)
        ? current.filter((k) => k !== mod)
        : [...current, mod];
      return { ...prev, [roleKey]: next };
    });
  }

  async function handleSaveGeneralConfig(e: FormEvent) {
    e.preventDefault();
    if (pinAssessoria.trim().length < 4) {
      setStatusMsg('O PIN Master da Assessoria precisa ter ao menos 4 caracteres.');
      return;
    }
    setBusy(true);
    setStatusMsg('');
    try {
      const cleanSlug = slugifyEventName(slugOrcamento || ownerId.slice(0, 8));
      const { data: perfilData, error: perfilErr } = await supabase
        .from('perfis_assessoria')
        .upsert(
          {
            user_id: ownerId,
            nome_assessoria: nomeAssessoria.trim() || 'Minha Assessoria',
            logo_url: logoUrl.trim(),
            slug_orcamento: cleanSlug,
          },
          { onConflict: 'user_id' }
        )
        .select()
        .single();
      if (perfilErr) throw perfilErr;
      onPerfilSaved(perfilData as PerfilAssessoria);

      const { data, error } = await supabase
        .from('configuracoes_casamento')
        .update({
          pin_assessoria: pinAssessoria.trim(),
          pin_cerimonialista: pinCerimonialista.trim() || null,
          pin_recepcao: pinRecepcao.trim() || null,
          pin_dj: pinDj.trim() || null,
          permissoes_equipe: permissoesEquipe,
        })
        .eq('id', config.id || 1)
        .select()
        .single();
      if (error) throw error;
      onConfigSaved(data as ConfiguracaoCasamento);
      setStatusMsg('Perfil da Assessoria (perfis_assessoria) e permissões salvos!');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Erro ao salvar.');
    } finally {
      setBusy(false);
    }
  }

  function buildUsedPinSet(): Set<string> {
    const used = new Set<string>();
    if (pinAssessoria.trim()) used.add(pinAssessoria.trim());
    for (const ev of eventos) {
      if (ev.pin_noivos?.trim()) used.add(ev.pin_noivos.trim());
      if (ev.pin_recepcao?.trim()) used.add(ev.pin_recepcao.trim());
      if (ev.pin_dj?.trim()) used.add(ev.pin_dj.trim());
    }
    for (const a of assistentes) {
      if (a.pin?.trim()) used.add(a.pin.trim());
    }
    return used;
  }

  async function handleCreateAssistant(e: FormEvent) {
    e.preventDefault();
    const cleanPin = assPin.trim();
    if (!assNome.trim() || cleanPin.length < 4) {
      setStatusMsg('Informe o nome e um PIN com pelo menos 4 dígitos.');
      return;
    }

    setBusy(true);
    try {
      // Valida unicidade global de PIN contra todos os eventos e assistentes no Supabase
      const [evPinsRes, assPinsRes] = await Promise.all([
        supabase.from('eventos').select('pin_noivos, pin_recepcao, pin_dj'),
        supabase.from('assistentes').select('pin'),
      ]);
      const globalPins = buildUsedPinSet();
      for (const row of evPinsRes.data ?? []) {
        if (row.pin_noivos) globalPins.add(String(row.pin_noivos).trim());
        if (row.pin_recepcao) globalPins.add(String(row.pin_recepcao).trim());
        if (row.pin_dj) globalPins.add(String(row.pin_dj).trim());
      }
      for (const row of assPinsRes.data ?? []) {
        if (row.pin) globalPins.add(String(row.pin).trim());
      }

      if (globalPins.has(cleanPin)) {
        setStatusMsg(
          `O PIN "${cleanPin}" já está em uso. Gere um PIN único.`
        );
        return;
      }

      const { error } = await supabase.from('assistentes').insert({
        nome: assNome.trim(),
        cargo: assCargo.trim() || 'Assistente',
        pin: cleanPin,
        permissoes: assPerms,
        ativo: true,
        owner_id: ownerId,
      });
      if (error) throw error;
      setAssNome('');
      setAssPin('');
      await onRefresh();
      setStatusMsg('Assistente cadastrado com PIN próprio!');
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erro ao criar assistente.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleAssistantPerm(
    ass: Assistente,
    mod: PermissionModuleKey
  ) {
    const current = Array.isArray(ass.permissoes) ? ass.permissoes : [];
    const next = current.includes(mod)
      ? current.filter((m) => m !== mod)
      : [...current, mod];
    setBusy(true);
    try {
      await supabase
        .from('assistentes')
        .update({ permissoes: next })
        .eq('id', ass.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleAssistantActive(ass: Assistente) {
    setBusy(true);
    try {
      await supabase
        .from('assistentes')
        .update({ ativo: !ass.ativo })
        .eq('id', ass.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteAssistant(ass: Assistente) {
    if (!window.confirm(`Remover assistente "${ass.nome}"?`)) return;
    setBusy(true);
    try {
      await supabase.from('assistentes').delete().eq('id', ass.id);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function copyLink(path: string) {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${path}`);
      setCopiedPath(path);
      window.setTimeout(() => setCopiedPath(null), 2500);
    } catch {
      // noop
    }
  }

  return (
    <div className="space-y-6">
      {statusMsg && (
        <div className="flex items-center justify-between rounded-2xl border border-olive/30 bg-olive-soft px-4 py-3 text-xs font-medium text-olive">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg('')}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Identidade Visual do Login & PINs Gerais */}
      <form
        onSubmit={handleSaveGeneralConfig}
        className="space-y-6 rounded-3xl border border-hairline bg-card p-6 shadow-editorial"
      >
        <div className="flex items-center justify-between border-b border-hairline pb-4">
          <div>
            <p className="micro-label">LOGIN PERSONALIZADO &amp; EQUIPE</p>
            <h2 className="font-editorial mt-1 flex items-center gap-2 text-2xl font-medium italic text-ink">
              <ShieldCheck className="h-5 w-5 text-olive" />
              Assessoria, Logo &amp; PINs de Acesso
            </h2>
          </div>
        </div>

        {/* Nome da assessoria, Slug de Orçamento e Logo */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="micro-label block">Nome da Assessoria / Cerimonial</label>
            <input
              type="text"
              value={nomeAssessoria}
              onChange={(e) => setNomeAssessoria(e.target.value)}
              placeholder="Ex.: Atelier Vitória Eventos"
              className="mt-1.5 w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="micro-label block">Slug do Link de Orçamento</label>
            <div className="mt-1.5 flex items-center overflow-hidden rounded-xl border border-hairline bg-paper/60">
              <span className="border-r border-hairline bg-paper px-2.5 py-2.5 text-[11px] text-warmgray">
                /orcamento/
              </span>
              <input
                type="text"
                value={slugOrcamento}
                onChange={(e) => setSlugOrcamento(slugifyEventName(e.target.value))}
                placeholder="atelier-vitoria"
                className="w-full bg-transparent px-2.5 py-2.5 text-sm text-ink focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="micro-label block">Logo na Tela de Login / Contratos</label>
            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleUploadLogo(e.target.files?.[0])}
            />
            <div className="mt-1.5 flex items-center gap-3">
              {logoUrl && (
                <div className="relative h-11 w-20 overflow-hidden rounded-xl border border-hairline bg-white p-1">
                  <img
                    src={logoUrl}
                    alt="Logo"
                    className="h-full w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={handleRemoveLogo}
                    className="absolute right-0.5 top-0.5 rounded-full bg-ink/75 p-0.5 text-white"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-hairline bg-paper px-3.5 py-2 text-xs font-medium text-ink hover:border-olive/50"
              >
                <ImagePlus className="h-4 w-4 text-olive" />
                {logoUrl ? 'Trocar Logo' : 'Enviar Logo'}
              </button>
            </div>
          </div>
        </div>

        {/* PINs gerais */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div>
            <label className="micro-label block">PIN Master Assessoria</label>
            <input
              type="text"
              maxLength={12}
              value={pinAssessoria}
              onChange={(e) => setPinAssessoria(e.target.value)}
              className="mt-1 w-full rounded-xl border border-olive/40 bg-olive-soft/30 px-3 py-2 text-sm font-bold tracking-widest text-ink"
            />
          </div>
          <div>
            <label className="micro-label block">PIN Cerimonial Padrão</label>
            <input
              type="text"
              maxLength={12}
              value={pinCerimonialista}
              onChange={(e) => setPinCerimonialista(e.target.value)}
              className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm font-semibold tracking-widest"
            />
          </div>
          <div>
            <label className="micro-label block">PIN Recepção Padrão</label>
            <input
              type="text"
              maxLength={12}
              value={pinRecepcao}
              onChange={(e) => setPinRecepcao(e.target.value)}
              className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm font-semibold tracking-widest"
            />
          </div>
          <div>
            <label className="micro-label block">PIN DJ Padrão</label>
            <input
              type="text"
              maxLength={12}
              value={pinDj}
              onChange={(e) => setPinDj(e.target.value)}
              className="mt-1 w-full rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-sm font-semibold tracking-widest"
            />
          </div>
        </div>

        {/* Links rápidos por evento */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="micro-label">LINKS RÁPIDOS POR EVENTO</span>
            {eventos.length > 0 && (
              <select
                value={selectedSlug}
                onChange={(e) => setSelectedSlug(e.target.value)}
                className="rounded-xl border border-hairline bg-paper px-2.5 py-1 text-xs font-medium text-ink"
              >
                {eventos.map((ev) => (
                  <option key={ev.id} value={ev.slug}>
                    {ev.nomes_noivos} (/e/{ev.slug})
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {[
              { path: buildEventUrl(selectedSlug, '/recepcao'), label: `Recepção (/e/${selectedSlug}/recepcao)` },
              { path: buildEventUrl(selectedSlug, '/dj'), label: `Painel DJ (/e/${selectedSlug}/dj)` },
              { path: '/orcamento', label: 'Orçamento Global (/orcamento)' },
              { path: buildEventUrl(selectedSlug, '/rsvp'), label: `RSVP (/e/${selectedSlug}/rsvp)` },
              { path: buildEventUrl(selectedSlug, '/mesas'), label: `Mesas (/e/${selectedSlug}/mesas)` },
              { path: buildEventUrl(selectedSlug, '/resumo'), label: `Resumo (/e/${selectedSlug}/resumo)` },
            ].map((lnk) => (
            <div
              key={lnk.path}
              className="flex items-center justify-between gap-2 rounded-xl border border-hairline bg-paper/60 px-3 py-2 text-xs"
            >
              <span className="truncate font-medium text-ink">{lnk.label}</span>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => copyLink(lnk.path)}
                  className="rounded-lg border border-hairline bg-white px-2 py-1 text-[11px] font-medium"
                >
                  {copiedPath === lnk.path ? (
                    <Check className="h-3 w-3 text-olive" />
                  ) : (
                    <Copy className="h-3 w-3 text-olive" />
                  )}
                </button>
                <a
                  href={lnk.path}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg bg-olive-soft p-1 text-olive"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ))}
          </div>
        </div>

        {/* Permissões por função */}
        <div className="space-y-3 border-t border-hairline pt-4">
          <p className="micro-label">PERMISSÕES POR FUNÇÃO PADRÃO</p>
          {(
            [
              { key: 'cerimonialista', label: 'Cerimonialista' },
              { key: 'recepcao', label: 'Recepção' },
              { key: 'dj', label: 'DJ' },
            ] as const
          ).map((group) => {
            const list = permissoesEquipe[group.key] ?? [];
            return (
              <div
                key={group.key}
                className="rounded-2xl border border-hairline bg-paper/45 p-3.5"
              >
                <p className="text-xs font-semibold text-ink">{group.label}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ALL_MODULES.map((mod) => {
                    const checked = list.includes(mod.key);
                    return (
                      <label
                        key={mod.key}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${
                          checked
                            ? 'border-olive bg-olive-soft font-semibold text-olive'
                            : 'border-hairline bg-white text-warmgray'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTeamPermission(group.key, mod.key)}
                          className="h-3 w-3 accent-olive"
                        />
                        {mod.label}
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-2xl bg-olive px-5 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-white hover:bg-olive-hover"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Salvar Configurações de Acesso
          </button>
        </div>
      </form>

      {/* Cadastro de Assistentes Individuais */}
      <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial">
        <div className="flex items-center justify-between">
          <div>
            <p className="micro-label">ASSISTENTES INDIVIDUAIS (assistentes)</p>
            <h3 className="font-editorial mt-1 flex items-center gap-2 text-2xl font-medium italic text-ink">
              <KeyRound className="h-5 w-5 text-olive" />
              PIN Próprio por Assistente ({assistentes.length})
            </h3>
          </div>
        </div>

        <form onSubmit={handleCreateAssistant} className="mt-4 space-y-4 border-b border-hairline pb-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={assNome}
              onChange={(e) => setAssNome(e.target.value)}
              placeholder="Nome (ex.: Camila)"
              className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              value={assCargo}
              onChange={(e) => setAssCargo(e.target.value)}
              placeholder="Cargo (ex.: Produtora Júnior)"
              className="rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                required
                maxLength={12}
                value={assPin}
                onChange={(e) => setAssPin(e.target.value)}
                placeholder="PIN exclusivo (min 4 dígitos)"
                className="w-full rounded-xl border border-hairline bg-paper/60 px-3.5 py-2.5 text-sm tracking-widest"
              />
              <button
                type="button"
                title="Gerar PIN único"
                onClick={() => setAssPin(generateRandomUniquePin(buildUsedPinSet(), 4))}
                className="inline-flex shrink-0 items-center justify-center rounded-xl border border-hairline bg-olive-soft px-3 text-olive hover:bg-olive hover:text-white"
              >
                <Wand2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div>
            <p className="micro-label mb-2">Abas visíveis para este assistente:</p>
            <div className="flex flex-wrap gap-1.5">
              {ALL_MODULES.map((mod) => {
                const checked = assPerms.includes(mod.key);
                return (
                  <label
                    key={mod.key}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${
                      checked
                        ? 'border-olive bg-olive-soft font-semibold text-olive'
                        : 'border-hairline bg-paper text-warmgray'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setAssPerms((prev) =>
                          prev.includes(mod.key)
                            ? prev.filter((k) => k !== mod.key)
                            : [...prev, mod.key]
                        )
                      }
                      className="h-3 w-3 accent-olive"
                    />
                    {mod.label}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-2xl bg-ink px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-olive"
            >
              <UserPlus className="h-4 w-4" />
              Criar Assistente
            </button>
          </div>
        </form>

        {assistentes.length === 0 ? (
          <p className="py-6 text-center text-sm text-warmgray">
            Nenhum assistente individual cadastrado ainda.
          </p>
        ) : (
          <ul className="divide-y divide-hairline">
            {assistentes.map((ass) => (
              <li key={ass.id} className="space-y-2.5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span
                      className={`text-sm font-semibold ${
                        ass.ativo ? 'text-ink' : 'text-warmgray line-through'
                      }`}
                    >
                      {ass.nome}
                    </span>
                    <span className="ml-2 text-xs text-warmgray">
                      · {ass.cargo} · PIN:{' '}
                      <strong className="font-mono text-olive">{ass.pin}</strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleAssistantActive(ass)}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                        ass.ativo
                          ? 'bg-olive-soft text-olive'
                          : 'border border-hairline bg-paper text-warmgray'
                      }`}
                    >
                      {ass.ativo ? 'Ativo' : 'Desativado'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteAssistant(ass)}
                      className="rounded-lg p-1.5 text-warmgray hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {ALL_MODULES.map((mod) => {
                    const checked = (ass.permissoes ?? []).includes(mod.key);
                    return (
                      <button
                        key={mod.key}
                        type="button"
                        onClick={() => handleToggleAssistantPerm(ass, mod.key)}
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition ${
                          checked
                            ? 'border-olive bg-olive-soft text-olive'
                            : 'border-hairline bg-paper/60 text-warmgray'
                        }`}
                      >
                        {checked ? '✓ ' : '+ '}
                        {mod.label}
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
