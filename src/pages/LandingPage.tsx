import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Crown,
  Gift,
  Heart,
  Images,
  KeyRound,
  Layers,
  Music,
  QrCode,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UtensilsCrossed,
} from 'lucide-react';
import { useEventTheme } from '../lib/eventThemes';
import { GuestQrScannerModal } from '../components/GuestQrScannerModal';

const TONE_CARDS = [
  {
    badge: 'ESSENCIAIS',
    badgeCls: 'bg-olive text-white',
    desc: 'Os momentos que nenhum casamento quer perder. A base certa para eternizar os clássicos.',
    examples: 'Um brinde · As alianças · A primeira dança...',
    count: '+40 desafios prontos',
  },
  {
    badge: 'DIVERTIDOS',
    badgeCls: 'bg-[#D99B4E] text-white',
    desc: 'Para rir e quebrar o gelo entre as mesas. Levantam a energia e trazem o lado espontâneo da festa.',
    examples: 'Imite a pose dos noivos · A pista lotada...',
    count: '+40 desafios prontos',
  },
  {
    badge: 'MOMENTOS LINDOS',
    badgeCls: 'bg-[#5A9379] text-white',
    desc: 'A emoção real do dia: olhares, abraços e detalhes delicados que alimentam o álbum-lembrança.',
    examples: 'O abraço dos pais · O olhar emocionado...',
    count: '+40 desafios prontos',
  },
  {
    badge: 'OUSADOS',
    badgeCls: 'bg-[#8E567E] text-white',
    desc: 'Para casais descontraídos e festas animadas até o amanhecer. O toque picante que acende a noite.',
    examples: 'Roube um beijo · O último de pé na pista...',
    count: '+40 desafios prontos',
  },
];

const HUB_FEATURES = [
  {
    icon: Award,
    title: 'Ranking ao Vivo & Telão 16:9',
    desc: 'A cada foto enviada os convidados sobem no pódio e o telão exibe tudo automaticamente.',
  },
  {
    icon: Images,
    title: 'Álbum Polaroid & Stories',
    desc: 'Todas as fotos organizadas por missão com visualização em tela cheia e download em ZIP.',
  },
  {
    icon: UtensilsCrossed,
    title: 'Cardápio Digital & Restrições',
    desc: 'Menu interativo com filtros Sem Glúten, Vegano, Sem Lactose e curtidas nos pratos.',
  },
  {
    icon: UserCheck,
    title: 'RSVP Online & Recepção',
    desc: 'Convite via WhatsApp, mapa de mesas e check-in instantâneo com 1 toque na portaria.',
  },
  {
    icon: Music,
    title: 'Painel Exclusivo do DJ',
    desc: 'Convidados sugerem e votam nas músicas; o DJ gerencia a fila e exporta a lista em TXT/CSV.',
  },
  {
    icon: Gift,
    title: 'Operação Gravata Pix & Cofre',
    desc: 'Cotas divertidas com chave Pix, meta em tempo real e cofre com cartas e áudios de 30s.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Meus convidados precisam baixar algum aplicativo?',
    a: 'Não. Eles apenas apontam a câmera para o QR Code do cartão ou escaneiam direto aqui no site e enviam fotos e vídeos pelo próprio navegador — sem app e sem cadastro.',
  },
  {
    q: 'Como funciona o isolamento para assessorias e cerimonialistas?',
    a: 'Cada cerimonialista cria sua conta exclusiva com E-mail e Senha, gerencia seu próprio CRM Kanban, assistentes, marca própria e múltiplos casais — sem cruzar dados entre clientes.',
  },
  {
    q: 'Os noivos veem o contrato ou outros eventos da assessoria?',
    a: 'Nunca. Ao entrar em /noivos com o PIN exclusivo deles, o casal acessa apenas o próprio casamento, somente nos módulos contratados, sem aba de Contrato ou dados do escritório.',
  },
  {
    q: 'Como são impressos os cartões físicos e displays de mesa?',
    a: 'Dentro do painel há 5 designs editoriais prontos (Floral Romântico, Rosa Botânico, Clássico Minimalista, Coração Bordô e Kraft Editorial) para imprimir em folha A4 ou baixar em PNG 300 DPI para Cricut.',
  },
  {
    q: 'As fotos continuam funcionando se o Wi-Fi do salão oscilar?',
    a: 'Sim! O envio possui fila offline inteligente no celular do convidado — assim que o sinal voltar, as fotos são enviadas automaticamente para o álbum.',
  },
];

export function LandingPage() {
  useEventTheme('rosa');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  return (
    <div className="min-h-[100dvh] bg-paper text-ink">
      <GuestQrScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
      />

      {/* Navbar Limpa Fixa */}
      <header className="sticky top-0 z-40 border-b border-hairline/80 bg-card/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-olive-soft text-olive">
              <Heart className="h-4 w-4 fill-olive/20" />
            </span>
            <span className="font-editorial text-xl font-semibold tracking-tight text-ink sm:text-2xl">
              Missão <span className="italic text-olive">Casamento</span>
            </span>
          </Link>

          <nav className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-paper px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-olive hover:text-olive sm:px-4"
            >
              <QrCode className="h-3.5 w-3.5 text-olive" />
              <span className="hidden sm:inline">Sou Convidado</span>
              <span className="sm:hidden">Convidado</span>
            </button>

            <Link
              to="/noivos"
              className="inline-flex items-center gap-1.5 rounded-full border border-olive/35 bg-olive-soft px-3 py-1.5 text-xs font-semibold text-olive transition hover:bg-olive hover:text-white sm:px-4"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Sou Noivo(a)</span>
            </Link>

            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-olive sm:px-4"
            >
              <Crown className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Área da Cerimonialista</span>
              <span className="md:hidden">Assessoria</span>
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero Editorial */}
      <section className="relative overflow-hidden border-b border-hairline bg-gradient-to-b from-[#FAF0F2] via-[#FDF9FA] to-paper px-5 pb-16 pt-12 sm:pb-20 sm:pt-16">
        <div className="mx-auto max-w-4xl text-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-olive/25 bg-card px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-olive shadow-sm">
              <Sparkles className="h-3.5 w-3.5" />
              PLATAFORMA MULTI-EVENTO PARA CASAMENTOS &amp; ASSESSORIAS
            </span>

            <h1 className="font-editorial mx-auto mt-6 max-w-3xl text-4xl font-medium leading-[1.08] text-ink sm:text-6xl">
              O grande dia acontece uma vez só,{' '}
              <span className="italic text-olive">
                e você só pode estar em um lugar.
              </span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-warmgray sm:text-base">
              Seus convidados já estão vendo tudo. Dê a eles o{' '}
              <strong className="font-semibold text-ink">
                Jogo do Convidado Espião
              </strong>{' '}
              com QR Code e entregue um Hub completo com Álbum em Tempo Real, Cardápio
              Digital, RSVP, Recepção e Painel do DJ.
            </p>
          </motion.div>

          {/* 3 Portais Claros de Entrada */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="mx-auto mt-9 grid max-w-3xl grid-cols-1 gap-3.5 sm:grid-cols-3"
          >
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="group flex flex-col items-center justify-between rounded-3xl border border-olive/40 bg-olive p-5 text-white shadow-editorial transition hover:-translate-y-0.5 hover:bg-olive-hover"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15">
                <Camera className="h-5 w-5" />
              </div>
              <div className="mt-3">
                <p className="text-sm font-bold">Sou Convidado</p>
                <p className="mt-1 text-[11px] leading-snug text-white/85">
                  Ler QR Code do cartão pela câmera ou digitar código
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.16em]">
                Abrir Scanner <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>

            <Link
              to="/noivos"
              className="group flex flex-col items-center justify-between rounded-3xl border border-hairline bg-card p-5 text-ink shadow-editorial transition hover:-translate-y-0.5 hover:border-olive/50"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-olive-soft text-olive">
                <Heart className="h-5 w-5" />
              </div>
              <div className="mt-3">
                <p className="text-sm font-bold">Sou Noivo(a)</p>
                <p className="mt-1 text-[11px] leading-snug text-warmgray">
                  Acessar o portal exclusivo do meu casamento com PIN
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-olive">
                Entrar com PIN <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>

            <Link
              to="/admin"
              className="group flex flex-col items-center justify-between rounded-3xl border border-hairline bg-card p-5 text-ink shadow-editorial transition hover:-translate-y-0.5 hover:border-ink/40"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-paper text-ink">
                <ShieldCheck className="h-5 w-5 text-olive" />
              </div>
              <div className="mt-3">
                <p className="text-sm font-bold">Sou Cerimonialista</p>
                <p className="mt-1 text-[11px] leading-snug text-warmgray">
                  Gerenciar múltiplos eventos, CRM Kanban e clientes
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink">
                Área da Assessoria <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          </motion.div>

          {/* Showcase visual em leque dos 5 estilos de papelaria */}
          <div className="mx-auto mt-12 flex max-w-3xl items-end justify-center gap-2 overflow-hidden pt-4 sm:gap-3">
            {[
              { title: 'Floral Romântico', bg: '#FDF9FA', border: '#C48F98', rot: '-rotate-6 translate-y-3', tag: 'Peônias & Rosé Gold' },
              { title: 'Kraft Editorial', bg: '#E8DCCB', border: '#B5634A', rot: '-rotate-3 translate-y-1', tag: 'Trigo & Terracota' },
              { title: 'Rosa Botânico', bg: '#FAF1F3', border: '#B87A84', rot: 'rotate-0 z-10 shadow-editorial-lg', tag: 'Raminhos Dusty Rose' },
              { title: 'Minimalista', bg: '#FFFFFF', border: '#B88B93', rot: 'rotate-3 translate-y-1', tag: 'Selo de Cera V L' },
              { title: 'Coração Bordô', bg: '#FDF9FA', border: '#7A2E3A', rot: 'rotate-6 translate-y-3', tag: 'Borda Escalopada' },
            ].map((card) => (
              <div
                key={card.title}
                style={{ backgroundColor: card.bg, borderColor: card.border }}
                className={`w-28 shrink-0 rounded-2xl border p-3 text-center shadow-editorial sm:w-36 sm:p-4 ${card.rot}`}
              >
                <p className="text-[7px] font-semibold uppercase tracking-[0.16em] text-warmgray">
                  AGENTE Nº 1
                </p>
                <p className="font-editorial mt-1 text-base italic text-ink sm:text-lg">
                  Missão Secreta
                </p>
                <div className="mx-auto my-2 h-px w-8 bg-hairline" />
                <p className="text-[8px] font-medium text-warmgray sm:text-[9px]">
                  {card.title}
                </p>
                <div className="mx-auto mt-2.5 flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-white sm:h-11 sm:w-11">
                  <QrCode className="h-5 w-5 text-ink" />
                </div>
                <p className="mt-1.5 text-[7px] text-warmgray">{card.tag}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-warmgray">
            5 estilos de papelaria fina de casamento · PDF A4 e PNG 300 DPI para Cricut
          </p>
        </div>
      </section>

      {/* Seção 01 / 02 / 03 — Como funciona */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
        <div className="text-center">
          <h2 className="font-editorial text-4xl font-medium text-ink sm:text-5xl">
            Como <span className="italic text-olive">funciona.</span>
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-warmgray">
            Já ouviu falar do jogo do convidado espião ou safári fotográfico? Essa é a
            versão digital com QR Code — sem papel perdido e sem depender do WhatsApp.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            {
              num: '01',
              icon: Layers,
              title: 'Você distribui os cartões',
              text: 'Um cartão único para cada convidado com os desafios dele e um QR Code exclusivo. Imprima em A4 com linhas pontilhadas ou gere PNGs para corte.',
            },
            {
              num: '02',
              icon: QrCode,
              title: 'Escaneiam e capturam',
              text: 'Eles apontam a câmera pelo celular — sem aplicativo e sem cadastro —, leem suas missões e enviam fotos e vídeos em segundos.',
            },
            {
              num: '03',
              icon: Images,
              title: 'Nasce o álbum coletivo',
              text: 'Cada cena cai automaticamente no álbum do casamento organizada por missão, aparece ao vivo no telão e soma pontos no ranking dos agentes.',
            },
          ].map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className="flex flex-col justify-between rounded-3xl border border-hairline bg-card p-6 shadow-editorial"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-editorial text-4xl font-normal text-olive">
                      {step.num}
                    </span>
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-olive-soft text-olive">
                      <Icon className="h-5 w-5" />
                    </span>
                  </div>
                  <h3 className="font-editorial mt-4 text-2xl font-medium text-ink">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-warmgray">
                    {step.text}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Seção "Você escolhe o tom." */}
      <section className="border-y border-hairline bg-card/70 px-5 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <div className="text-center">
            <p className="micro-label">O CORAÇÃO DO JOGO</p>
            <h2 className="font-editorial mt-2 text-4xl font-medium text-ink sm:text-5xl">
              Você escolhe o <span className="italic text-olive">tom.</span>
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm text-warmgray">
              Biblioteca editorial em PT-BR com categorias prontas — ative, edite ou
              crie desafios personalizados em segundos para combinar com cada casal.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TONE_CARDS.map((card) => (
              <div
                key={card.badge}
                className="flex flex-col justify-between rounded-3xl border border-hairline bg-card p-6 shadow-editorial"
              >
                <div>
                  <span
                    className={`inline-block rounded-full px-3 py-1 text-[10px] font-bold tracking-[0.14em] ${card.badgeCls}`}
                  >
                    {card.badge}
                  </span>
                  <p className="mt-4 text-sm leading-relaxed text-ink">
                    {card.desc}
                  </p>
                  <p className="mt-4 text-xs italic text-warmgray">
                    {card.examples}
                  </p>
                </div>
                <p className="mt-5 text-xs font-semibold text-olive">
                  {card.count}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Seção "Um jogo que deixa lembrança" + Hub Completo */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:py-20">
        <div className="text-center">
          <p className="micro-label">NÃO É SÓ UM ÁLBUM</p>
          <h2 className="font-editorial mt-2 text-4xl font-medium text-ink sm:text-5xl">
            Um jogo que deixa <span className="italic text-olive">lembrança.</span>
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-warmgray">
            Cada convidado participa das missões, interage com toda a experiência da festa
            e deixa recordações reais que você revive no dia seguinte.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial sm:p-8">
            <span className="micro-label text-olive">AO VIVO · DURANTE A FESTA</span>
            <h3 className="font-editorial mt-2 text-3xl font-medium text-ink">
              Cada convidado, a sua missão
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-warmgray">
              A cada cena enviada o agente soma pontos e acompanha sua posição ao vivo.
              As famílias se misturam, riem e não param de fotografar.
            </p>
            <div className="mt-5 rounded-2xl border border-hairline bg-paper/70 p-4">
              <div className="flex items-center justify-between border-b border-hairline pb-2 text-xs font-semibold">
                <span className="text-olive">RANKING AO VIVO</span>
                <span className="text-warmgray">PONTOS</span>
              </div>
              <div className="mt-2.5 space-y-2 text-xs">
                {[
                  ['01  Tia Cláudia', '325 pts'],
                  ['02  Mariana Silva', '275 pts'],
                  ['03  Tio Marcos', '250 pts'],
                ].map(([name, pts]) => (
                  <div key={name} className="flex items-center justify-between">
                    <span className="font-medium text-ink">{name}</span>
                    <span className="font-semibold text-olive">{pts}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-hairline bg-card p-6 shadow-editorial sm:p-8">
            <span className="micro-label text-olive">NO DIA SEGUINTE</span>
            <h3 className="font-editorial mt-2 text-3xl font-medium text-ink">
              Você revive com calma
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-warmgray">
              O álbum coletivo com tudo o que os convidados capturaram — organizado
              sozinho, disponível em tela cheia estilo Stories e pronto para baixar em
              ZIP com um clique.
            </p>
            <div className="mt-5 grid grid-cols-3 gap-2">
              {['As alianças', 'O brinde', 'A primeira dança'].map((label) => (
                <div
                  key={label}
                  className="rounded-xl border border-hairline bg-paper p-2.5 text-center"
                >
                  <div className="aspect-[4/5] rounded-lg bg-olive-soft/70 flex items-center justify-center">
                    <Heart className="h-5 w-5 text-olive" />
                  </div>
                  <p className="font-editorial mt-1.5 truncate text-xs italic text-ink">
                    {label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recursos completos para Assessorias e Casais */}
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {HUB_FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-hairline bg-card p-5 shadow-editorial"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-olive-soft text-olive">
                  <Icon className="h-4 w-4" />
                </div>
                <h4 className="mt-3 text-sm font-bold text-ink">{feat.title}</h4>
                <p className="mt-1 text-xs leading-relaxed text-warmgray">
                  {feat.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Seção Planos / CTA para Assessorias */}
      <section className="border-y border-hairline bg-olive-soft/35 px-5 py-16 sm:py-20">
        <div className="mx-auto max-w-4xl">
          <div className="text-center">
            <p className="micro-label">PARA ASSESSORIAS &amp; CERIMONIALISTAS</p>
            <h2 className="font-editorial mt-2 text-4xl font-medium text-ink sm:text-5xl">
              O seu painel <span className="italic text-olive">profissional.</span>
            </h2>
          </div>

          <div className="mt-8 rounded-3xl border border-olive/30 bg-card p-7 shadow-editorial-lg sm:p-10">
            <div className="grid grid-cols-1 items-center gap-8 md:grid-cols-2">
              <div>
                <p className="font-editorial text-2xl italic text-ink">
                  Assessoria Multi-Evento
                </p>
                <p className="mt-1 text-xs text-warmgray">
                  Tudo o que sua equipe precisa para entregar uma experiência inesquecível
                  para cada cliente com a sua marca.
                </p>
                <div className="mt-5 space-y-2.5">
                  <Link
                    to="/admin"
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-olive px-5 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-olive-hover"
                  >
                    <Crown className="h-4 w-4" />
                    Área da Cerimonialista
                  </Link>
                  <button
                    type="button"
                    onClick={() => setScannerOpen(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl border border-hairline bg-paper px-5 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-ink transition hover:border-olive/50"
                  >
                    <QrCode className="h-4 w-4 text-olive" />
                    Testar Acesso de Convidado
                  </button>
                </div>
              </div>

              <ul className="space-y-3 text-sm text-ink">
                {[
                  'Eventos ilimitados isolados com URL exclusiva (/e/casal)',
                  'Escolha modular por cliente + 6 paletas de cores dinâmicas',
                  'CRM Kanban de Orçamentos, Fornecedores, Financeiro e Contratos',
                  'Marca Própria (logo na tela de login) e Assistentes com PIN único',
                  'Painéis dedicados por evento: Recepção, DJ e Telão 16:9',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-xs leading-relaxed">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-olive" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Acordeão */}
      <section className="mx-auto max-w-3xl px-5 py-16 sm:py-20">
        <div className="text-center">
          <p className="micro-label">DÚVIDAS RÁPIDAS</p>
          <h2 className="font-editorial mt-2 text-4xl font-medium text-ink sm:text-5xl">
            Perguntas <span className="italic text-olive">sinceras.</span>
          </h2>
        </div>

        <div className="mt-8 divide-y divide-hairline rounded-3xl border border-hairline bg-card px-6 py-2 shadow-editorial">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div key={item.q} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 text-left"
                >
                  <span className="text-sm font-semibold text-ink sm:text-base">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-warmgray transition-transform ${
                      isOpen ? 'rotate-180 text-olive' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="mt-2.5 text-xs leading-relaxed text-warmgray sm:text-sm">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Rodapé Comercial */}
      <footer className="border-t border-hairline bg-card px-5 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-xs text-warmgray sm:flex-row">
          <div className="flex items-center gap-2">
            <Heart className="h-4 w-4 text-olive" />
            <span className="font-editorial text-lg italic text-ink">
              Missão Casamento · SaaS para Assessorias &amp; Eventos
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="hover:text-olive"
            >
              Sou Convidado
            </button>
            <Link to="/noivos" className="hover:text-olive">
              Acesso Noivos
            </Link>
            <Link to="/admin" className="hover:text-olive">
              Área da Cerimonialista
            </Link>
            <Link to="/orcamento" className="inline-flex items-center gap-1 hover:text-olive">
              <Check className="h-3 w-3 text-olive" />
              Pedir Orçamento
            </Link>
            <span className="inline-flex items-center gap-1 text-[11px]">
              <Clock className="h-3 w-3" /> PT-BR
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
