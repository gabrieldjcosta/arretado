import { useWindowVirtualizer } from '@tanstack/react-virtual';
import {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type RefObject,
  type TouchEvent as ReactTouchEvent,
} from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  DESTAQUES_LIGADOS_PADRAO,
  type Dispositivo as DispositivoDoModelo,
  type Intervalo,
  type Leitura,
  type Marcacao,
  type TextoDeDispositivo,
  type TipoDispositivo,
} from '../../core/modelo';
import { alterarPreferencias, obterPreferencias } from '../../core/preferencias';
import type { Repositorio } from '../../core/persistencia';
import { prepararBusca } from '../../dominios/legislacao/busca';
import { arvoreDaEstrela, estrelavel } from '../../dominios/legislacao/estrelas';
import { mostrarBotaoDaEstrela } from './botaoDaEstrela';
import {
  aplicarFiltro,
  nomeDoCriterio,
  type CriterioDoFiltro,
} from '../../dominios/legislacao/filtros';
import {
  abrirNorma,
  lerJanela,
  NormaIndisponivel,
  type ItemDaJanela,
  type NormaAberta,
} from '../../dominios/legislacao/leitor';
import { gravarPosicao, marcarLidoAte, obterLeitura } from '../../dominios/legislacao/leituras';
import type { ResultadoDaCorrecao } from '../../dominios/legislacao/correcao';
import { SO_VETADO } from '../../dominios/legislacao/redacoes';
import { criarCartoesDeLacuna, criarFraseDeTrecho } from '../../dominios/recall/servico';
import { ocultosDosGrifos } from '../../dominios/recall/sugestao';
import { Esqueleto, Falha } from '../componentes/estados';
import { BarraFina } from '../componentes/BarraFina';
import { Icone } from '../componentes/Icone';
import { FioDaRolagem } from './FioDaRolagem';
import { MarcadorDePagina } from './MarcadorDePagina';
import { useItensDoMais } from '../componentes/ItensDoMais';
import { Voltar } from '../componentes/Voltar';
import { deOndeVeio } from '../fio/volta-do-leitor';
import { useLarguraMaxima, useLarguraMinima } from '../componentes/largura';
import { teclaForaDosAtalhos } from '../componentes/teclado';
import {
  AjustesDeLeitura,
  TAMANHO_MAXIMO,
  TAMANHO_MINIMO,
  type ReguaDeFoco,
} from './AjustesDeLeitura';
import { BandejaDoFoco, SetasDoCartao, type LenteDoFoco } from './BandejaDoFoco';
import { useDados, useRepositorio } from '../dados/contexto';
import { AcoesDoDispositivo, type AlvoDasAcoes } from './AcoesDoDispositivo';
import { BuscaNaNorma, type TextosDaBusca } from './BuscaNaNorma';
import { criarCartaoDoTrecho } from './cartao-do-trecho';
import { BotaoDaEstrela } from './Estrela';
import { MaisDoLeitor } from './MaisDoLeitor';
import { EstruturaDaNorma, TrilhaDaNorma } from './EstruturaDaNorma';
import { SumarioDaNorma } from './SumarioDaNorma';
import { dispositivosComErro } from './errosVinculados';
import { ehBloco, indiceDaEstrutura, temEstrutura } from './estrutura';
import { FiltroDaNorma, type OpcaoDeBloco } from './FiltroDaNorma';
import { useReguaDeFoco } from './useReguaDeFoco';
import { pedacosDoTexto, type MarcasDoTexto, type RemissaoNoTexto } from './destacar';
import { PreviaDaRemissao, type EstadoDaPrevia } from './PreviaDaRemissao';
import { criarResolvedorDeRemissoes, type ResolvedorDeRemissoes } from './remissoes';
import { fraseDaEstrela, procedenciaDaVersao, rotuloTipo } from './rotulos';
import { LegendaDestaques } from './LegendaDestaques';
import { PendenciasDaNorma } from './PendenciasDaNorma';
import { rotuloDoTrecho } from '../../dominios/legislacao/mapa-da-norma';
import { ChamadaDoMapa } from './mapa/ChamadaDoMapa';
import { registrarArtigosFeitos } from './mapa/feitos';
import { useRoteiroDoMapa } from './mapa/useRoteiro';
import { AvisoDaCorrecao } from './CorrecaoDoTexto';
import { AcoesDaSelecao, AcoesDoGrifo, DialogoDaNota, DialogoEnviarAsFrases } from './Marcacoes';
import {
  ATRIBUTO_FORA_DO_TEXTO,
  CLASSE_DO_TEXTO,
  lerSelecao,
  ondeFicamAsAcoes,
  type SelecaoNoTexto,
} from './selecao';
import { useEstrelas } from './usarEstrelas';
import { marcasDoTexto, useMarcacoes } from './usarMarcacoes';
import {
  blocosAcima,
  estimarAltura,
  fimDaUnidade,
  janelasQueCobrem,
  linhaDoNo,
  montarLinhas,
  referenciaDe,
  referenciaDoNo,
  TEXTOS_POR_PEDIDO,
  unidadeDaLinha,
  unidadesDeLeitura,
  type LinhaDoLeitor,
} from './linhas';

/** Nós além da borda da tela cujos textos já vêm: o texto chega antes de a linha aparecer. */
const MARGEM_DE_TEXTOS = 60;
/** Linhas desenhadas além da borda da tela. */
const LINHAS_DE_MARGEM = 8;
const TAMANHO_PADRAO = 18;
const MAXIMO_DE_RECUO = 4;
/** A partir daqui (desktop com a janela cheia) a estrutura da norma fica ao lado do texto (P4). Abaixo, em tela dividida
 * ou tablet, o texto ganha a largura toda e a estrutura abre na folha do sumário (pelo "⋯" e pela bandeja). */
const LARGURA_DA_ESTRUTURA = 1200;
/** Até aqui (celular) o grupo fixo é a barra de uma linha com o "⋯"; o CSS usa o mesmo corte (700 px). */
const LARGURA_DO_CELULAR = 699;
/**
 * Quanto tempo o aviso rápido (a origem da estrela, o cartão criado) fica por extenso acima do grupo
 * fixo, depois do toque.
 */
const AVISO_RAPIDO = 4_000;

/**
 * O quanto da linha precisa aparecer abaixo da barra fixa para ela ser a "do alto da tela": a que
 * só mostra o fim (menos que isso) já foi lida. Também absorve a rolagem arredondada ao voltar.
 */
const FOLGA_DO_ALTO = 8;
/**
 * A linha de leitura da estrutura da norma: esta fração da tela abaixo da barra fixa. O olho não
 * está no alto da tela, então o bloco que acaba de entrar já é o de agora.
 */
const FRACAO_DA_LEITURA = 0.25;
/** Rolagem parada por este tempo grava a posição (gravar a cada evento escreveria sem parar). */
const ESPERA_PARA_GRAVAR = 800;
/** Quadros seguidos com a linha no lugar para dar a volta à posição por concluída. */
const QUADROS_NO_LUGAR = 3;
/** Depois disto, a tela aparece onde estiver, mesmo sem ter chegado à posição guardada. */
const LIMITE_PARA_VOLTAR = 2000;
/**
 * Por quanto tempo, depois de um toque no tamanho do texto, o dispositivo do alto fica seguro: cobre os toques
 * seguidos e a chegada do tamanho gravado, que é quando a letra muda de verdade na tela.
 */
const SEGURA_O_ALTO = 1500;
/** Quadros em que o alto da tela é reconferido depois de trocar o modo foco (as linhas se remedem). */
const QUADROS_DA_TROCA = 12;
/** As teclas que rolam a página: a pessoa rolando encerra a conferência do alto (F e Esc, não). */
const TECLAS_DE_ROLAGEM = new Set([
  'PageUp',
  'PageDown',
  'Home',
  'End',
  'ArrowUp',
  'ArrowDown',
  ' ',
]);
/** Atalho da busca na norma (11.6): não é F (modo foco) nem E (registrar erro). */
const TECLA_DA_BUSCA = '/';
/**
 * Depois de um toque no grupo fixo, a seleção que some (o toque no botão a desfaz no celular) não
 * desfaz as ações da marcação: o botão tocado ainda age sobre o trecho escolhido.
 */
const TOQUE_NAS_ACOES = 1500;
/**
 * Modo foco (11.1) na rota (`?foco=texto`; a 11.8 acrescenta o artigo por artigo): recarregar, ou
 * o celular reabrir a aba que matou no fundo, volta ao modo foco, e o "voltar" do navegador sai dele.
 */
const PARAMETRO_DO_FOCO = 'foco';
/** `?foco=artigo` (11.8): o modo foco com um artigo por vez. */
const VALOR_DO_ARTIGO = 'artigo';
/** `?mapa=1`: "ler seguindo o mapa", no artigo por artigo: o fim de cada trecho pula ao seguinte. */
const PARAMETRO_DO_MAPA = 'mapa';
/** Quanto o dedo precisa andar de lado para virar o artigo, e quanto mais de lado que de cima. */
const DESLIZE_MINIMO = 70;
/** Linhas do vizinho que aparecem esmaecidas acima e abaixo do cartão. */
const LINHAS_DO_VIZINHO = 5;

/** Estado da navegação que entrou no modo foco: sair volta uma entrada no histórico. */
interface EstadoDoFoco {
  entrouNoFoco?: boolean;
}

type Trechos = TextoDeDispositivo['trechos'];

interface Aberta {
  aberta: NormaAberta;
  /** Os textos em volta da posição (ou do começo), lidos junto com a abertura. */
  primeira: ItemDaJanela[];
  /** As janelas de `primeira`: não são pedidas de novo. */
  janelas: number[];
  /** Índice, em `aberta.nos`, do dispositivo da posição guardada; sem ela (ou sem o nó), o começo. */
  alvo: number | undefined;
  /** O "lido até" guardado, se o dispositivo existe na versão aberta. */
  lidoAteId: string | undefined;
  /** A Norma abriu na posição que a pessoa tinha deixado (e não num trecho pedido): a fita cai nele. */
  retomou?: boolean;
}

/** O filtro do leitor (11.3) aplicado: o critério, a frase da tela e os nós, guardados na hora. */
interface FiltroAplicado {
  criterio: CriterioDoFiltro;
  /** "estrelados", "Art. 5º a Art. 20": a frase "Mostrando só: …". */
  descricao: string;
  /** Os nós que casam e os que casam mais o contexto (índices em `NormaAberta.nos`). */
  casados: ReadonlySet<number>;
  visiveis: ReadonlySet<number>;
  /** Quantos dispositivos casam (a rubrica não conta: é da linha do pai). */
  quantos: number;
  /** O bloco escolhido, para o diálogo abrir nele. */
  blocoIndice?: number;
}

type Carga =
  { tipo: 'carregando' } | ({ tipo: 'pronta' } & Aberta) | { tipo: 'falha'; excecao: unknown };

/** Leitor da norma (F2, 9.6; Parte 2 §10.6): a versão vigente, em lista virtualizada (T16). */
export function Leitor() {
  const { normaId } = useParams();
  // Uma norma por vez: trocar de norma remonta a tela e zera a leitura.
  return <LeitorDaNorma key={normaId} normaId={normaId ?? ''} />;
}

function LeitorDaNorma({ normaId }: { normaId: string }) {
  const repo = useRepositorio();
  const [carga, setCarga] = useState<Carga>({ tipo: 'carregando' });
  // `?ir=<endereço>` (vínculo do acervo): abre no trecho, sobre a posição guardada. Lido só na entrada;
  // depois da correção do texto (11.7), é o dispositivo corrigido.
  const [irPara, setIrPara] = useState(() =>
    new URLSearchParams(window.location.hash.split('?')[1]).get('ir'),
  );
  // Correção do texto (11.7): a versão nova recarrega a norma (`geracao`) e o aviso fica no alto.
  const [geracao, setGeracao] = useState(0);
  const [correcao, setCorrecao] = useState<
    { resultado: ResultadoDaCorrecao; desfeita: boolean } | undefined
  >(undefined);

  useEffect(() => {
    let ativo = true;
    (async (): Promise<Aberta> => {
      const [aberta, leitura] = await Promise.all([
        abrirNorma(repo, normaId),
        // A posição é conveniência: se não puder ser lida, a norma abre no começo.
        obterLeitura(repo, normaId).catch((): Leitura | undefined => undefined),
      ]);
      // Dispositivo que esta versão não tem (versão nova, F6): começo, sem erro.
      const indiceDoTrecho =
        irPara === null ? -1 : aberta.nos.findIndex((n) => n.dispositivo.endereco === irPara);
      const alvo =
        indiceDoTrecho >= 0
          ? indiceDoTrecho
          : leitura?.posicaoId === undefined
            ? undefined
            : aberta.indiceDe.get(leitura.posicaoId);
      const lidoAteId =
        leitura?.lidoAteId !== undefined && aberta.indiceDe.has(leitura.lidoAteId)
          ? leitura.lidoAteId
          : undefined;
      // Os textos em volta da posição vêm junto: a norma abre já com texto, sem esqueleto.
      const inicio = alvo ?? 0;
      const janelas = janelasQueCobrem(
        inicio - 2 * LINHAS_DE_MARGEM,
        inicio + TEXTOS_POR_PEDIDO - 1,
        aberta.nos.length,
      );
      const lidas = await Promise.all(
        janelas.map((janela) =>
          lerJanela(repo, aberta, {
            inicio: janela * TEXTOS_POR_PEDIDO,
            quantidade: TEXTOS_POR_PEDIDO,
          }),
        ),
      );
      const retomou = indiceDoTrecho < 0 && alvo !== undefined && alvo > 0;
      return { aberta, primeira: lidas.flat(), janelas, alvo, lidoAteId, retomou };
    })().then(
      (lida) => {
        if (ativo) setCarga({ tipo: 'pronta', ...lida });
      },
      (excecao: unknown) => {
        if (ativo) setCarga({ tipo: 'falha', excecao });
      },
    );
    return () => {
      ativo = false;
    };
  }, [repo, normaId, irPara, geracao]);

  if (carga.tipo === 'pronta') {
    const recarregar = (resultado: ResultadoDaCorrecao, desfeita: boolean, endereco?: string) => {
      setCorrecao({ resultado, desfeita });
      if (resultado.estado === 'sem_mudanca') return;
      if (endereco !== undefined) setIrPara(endereco);
      setGeracao((g) => g + 1);
    };
    return (
      <LeitorAberto
        key={carga.aberta.versao.id}
        repo={repo}
        {...carga}
        aoCorrigir={(resultado, dispositivoId) => {
          const no = carga.aberta.nos[carga.aberta.indiceDe.get(dispositivoId) ?? -1];
          recarregar(resultado, false, no?.dispositivo.endereco);
        }}
        avisoDaCorrecao={
          correcao && (
            <AvisoDaCorrecao
              resultado={correcao.resultado}
              desfeita={correcao.desfeita}
              aoDesfazer={(r) => {
                recarregar(r, true);
              }}
              aoFechar={() => {
                setCorrecao(undefined);
              }}
            />
          )
        }
      />
    );
  }
  return (
    <>
      <Voltar para={deOndeVeio()}>Voltar</Voltar>
      {carga.tipo === 'carregando' ? (
        <Esqueleto />
      ) : carga.excecao instanceof NormaIndisponivel ? (
        <div role="alert" className="aviso">
          <p>
            <strong>{carga.excecao.message}</strong>
          </p>
        </div>
      ) : (
        <Falha
          oQue="Não foi possível abrir a norma."
          oQueFazer="Volte e tente de novo. Se continuar, feche as outras abas do Arretado."
        />
      )}
    </>
  );
}

/**
 * Os textos já lidos, por índice do nó, e o pedido dos que faltam. Janelas fixas e guardadas: rolar
 * de volta não relê, e a resposta que chega depois de o trecho sair da tela só enche o cache (o
 * índice manda, então nenhuma resposta atrasada desenha no lugar errado).
 */
function useTextos(
  repo: Repositorio,
  aberta: NormaAberta,
  primeira: ItemDaJanela[],
  janelas: number[],
) {
  const [textos, setTextos] = useState<ReadonlyMap<number, ItemDaJanela>>(
    () => new Map(primeira.map((item) => [item.indice, item])),
  );
  const [pedidas] = useState(() => new Set<number>(janelas));
  const [falhou, setFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const vivo = useRef(true);
  // Pedidos de janela ainda sem resposta: enquanto há algum, o que está desenhado não é o definitivo.
  const emVoo = useRef(0);

  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
    };
  }, []);

  const pedir = useCallback(
    (de: number, ate: number) => {
      for (const janela of janelasQueCobrem(de, ate, aberta.nos.length)) {
        if (pedidas.has(janela)) continue;
        pedidas.add(janela);
        emVoo.current += 1;
        lerJanela(repo, aberta, {
          inicio: janela * TEXTOS_POR_PEDIDO,
          quantidade: TEXTOS_POR_PEDIDO,
        }).then(
          (itens) => {
            emVoo.current -= 1;
            if (!vivo.current) return;
            setTextos((antes) => {
              const depois = new Map(antes);
              for (const item of itens) depois.set(item.indice, item);
              return depois;
            });
          },
          () => {
            // Volta para a fila: "Tentar de novo" pede outra vez.
            emVoo.current -= 1;
            pedidas.delete(janela);
            if (vivo.current) setFalhou(true);
          },
        );
      }
    },
    [repo, aberta, pedidas],
  );

  const tentarDeNovo = useCallback(() => {
    setFalhou(false);
    setTentativa((t) => t + 1);
  }, []);

  return { textos, pedir, emVoo, falhou, tentarDeNovo, tentativa };
}

/**
 * Onde termina o que fica preso no alto da tela: o cabeçalho da casca (`.fio-topo`, sticky) e, sem o painel ao lado
 * do texto, a trilha da norma logo abaixo dele (também sticky). O que fica abaixo disso é o alto da tela.
 */
function fimDaBarraFixa(): number {
  const barra = document.querySelector('.fio-topo');
  const fim = barra ? Math.max(0, barra.getBoundingClientRect().bottom) : 0;
  // A trilha do modo foco é só um rótulo no alto da tela e não prende a leitura.
  const trilha = document.querySelector<HTMLElement>('.leitor:not(.em-foco) .trilha-da-norma');
  return fim + (trilha?.getBoundingClientRect().height ?? 0);
}

function LeitorAberto({
  repo,
  aberta,
  primeira,
  janelas,
  alvo,
  lidoAteId,
  retomou,
  aoCorrigir,
  avisoDaCorrecao,
}: {
  repo: Repositorio;
  aoCorrigir: (resultado: ResultadoDaCorrecao, dispositivoId: string) => void;
  avisoDaCorrecao: ReactNode;
} & Aberta) {
  const { norma, nos } = aberta;
  const linhasTodas = useMemo(() => montarLinhas(nos), [nos]);
  // Filtro do leitor (11.3): o que foi aplicado e o resultado, guardado na hora de aplicar (um
  // artigo que perde a estrela com o filtro ligado continua à vista, para poder estrelar de novo).
  const [filtro, setFiltro] = useState<FiltroAplicado | undefined>(undefined);
  const linhas = useMemo(
    () => (filtro ? linhasTodas.filter((l) => filtro.visiveis.has(l.indice)) : linhasTodas),
    [linhasTodas, filtro],
  );
  const { textos, pedir, emVoo, falhou, tentarDeNovo, tentativa } = useTextos(
    repo,
    aberta,
    primeira,
    janelas,
  );
  const { dados: preferencias } = useDados(useCallback((r) => obterPreferencias(r), []));
  // Resposta imediata ao toque: o último valor pedido vale até a gravação confirmar. Dois toques
  // seguidos partem do valor pedido, não do gravado (que ainda pode ser o antigo).
  const [pedido, setPedido] = useState<number | null>(null);
  const tamanho = pedido ?? preferencias?.tamanhoFonte ?? TAMANHO_PADRAO;
  // Destaque automático (9.8): a mesma preferência de Conta › Aparência; ausente é o padrão do app,
  // ligado (D-D17). Até a preferência chegar, vale o padrão: quase todo mundo o mantém.
  const [destaquePedido, setDestaquePedido] = useState<boolean | null>(null);
  // Régua de foco: 'palavras' precisa dos destaques acesos (o mesmo detector); 'frase' pinta pela API
  // de realce do navegador e, sem ela, fica desligada.
  const [reguaPedida, setReguaPedida] = useState<ReguaDeFoco | null>(null);
  const reguaDeFoco = reguaPedida ?? preferencias?.reguaDeFoco ?? 'desligada';
  const destacar =
    reguaDeFoco === 'palavras' ||
    (destaquePedido ?? preferencias?.destacarCondicionantesEPrazos ?? DESTAQUES_LIGADOS_PADRAO);
  // Linha ativa (peça 1): a que está sob o dedo, o cursor ou o foco. Mostra o botão da estrela e,
  // com a régua de leitura ligada (fatia 4), recebe o realce.
  const reguaLigada = preferencias?.reguaDeLeitura ?? false;
  // A folha dos ajustes de leitura (tamanho, destaques, foco na frase): abre pelo "Aa" da barra, pelo "⋯" e pela bandeja.
  const [ajustesAbertos, setAjustesAbertos] = useState(false);
  // O sumário da norma numa folha: onde o painel da estrutura não está ao lado do texto (celular e modo foco).
  const [sumarioAberto, setSumarioAberto] = useState(false);
  const [linhaAtivaId, setLinhaAtivaId] = useState<string | null>(null);
  const [abertos, setAbertos] = useState<ReadonlySet<string>>(new Set());
  // O que o leitor de tela ouve (role=status): o "lido até" marcado e a troca do modo foco.
  const [anuncio, setAnuncio] = useState('');
  const [margem, setMargem] = useState(0);
  const [barraFixa, setBarraFixa] = useState(0);
  // As mesmas medidas, para quem lê a cada rolagem sem forçar o navegador a recalcular o layout.
  const margemMedida = useRef(0);
  const barraFixaMedida = useRef(0);
  // O `scrollY` do último evento de rolagem: o de antes de uma troca de layout (modo foco), que o
  // navegador pode já ter corrigido sozinho quando o efeito da troca roda.
  const rolagem = useRef(0);
  const [busca, setBusca] = useSearchParams();
  const rota = useLocation();
  const estadoDaRota: unknown = rota.state;
  const chaveDaRota = rota.key;
  const navegar = useNavigate();
  const modoFoco = busca.has(PARAMETRO_DO_FOCO);
  // Artigo por artigo (11.8): o modo foco com o cartão de um artigo no lugar da lista.
  const porArtigo = busca.get(PARAMETRO_DO_FOCO) === VALOR_DO_ARTIGO;
  const porArtigoAgora = useRef(porArtigo);

  // A linha da posição guardada. A primeira linha é o começo: abre no alto da página, com a barra.
  // Sair do artigo por artigo volta a lista à posição do artigo (`vez` refaz a volta).
  const [retorno, setRetorno] = useState<{ linha: number | undefined; vez: number }>(() => {
    const linha = alvo === undefined ? undefined : linhaDoNo(linhasTodas, alvo);
    return { linha: linha === 0 ? undefined : linha, vez: 0 };
  });
  const linhaInicial = retorno.linha;
  const linhaDaFita = alvo === undefined ? undefined : linhaDoNo(linhasTodas, alvo);
  const [voltando, setVoltando] = useState(linhaInicial !== undefined && !porArtigo);
  const voltandoAgora = useRef(voltando);

  // A lista começa abaixo da barra: o virtualizador precisa do deslocamento para achar o que
  // está na tela. Medido quando a lista entra, quando a janela muda de largura e quando a página
  // muda de altura (a barra quebra em duas linhas no celular). A barra fixa do Shell cobre o
  // alto da tela: a posição e o "ir até" descontam a altura dela.
  const lista = useRef<HTMLDivElement | null>(null);
  const medir = useCallback(() => {
    margemMedida.current = lista.current?.offsetTop ?? 0;
    barraFixaMedida.current = fimDaBarraFixa();
    setMargem(margemMedida.current);
    setBarraFixa(barraFixaMedida.current);
  }, []);
  const definirLista = useCallback(
    (elemento: HTMLDivElement | null) => {
      lista.current = elemento;
      if (elemento) medir();
    },
    [medir],
  );
  useEffect(() => {
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(medir);
    observador?.observe(document.body);
    window.addEventListener('resize', medir);
    return () => {
      observador?.disconnect();
      window.removeEventListener('resize', medir);
    };
  }, [medir]);

  const virtualizador = useWindowVirtualizer({
    count: linhas.length,
    estimateSize: (i) => estimarAltura(tipoDaLinha(nos, linhas, i), tamanho),
    overscan: LINHAS_DE_MARGEM,
    scrollMargin: margem,
    scrollPaddingStart: barraFixa,
    getItemKey: (i) => nos[linhas[i]?.indice ?? 0]?.dispositivo.id ?? i,
  });
  const { measure } = virtualizador;

  // Outro tamanho de texto muda a altura de todas as linhas, inclusive as que não estão na tela.
  useEffect(() => {
    measure();
  }, [tamanho, measure]);

  // A rolagem desta tela é do leitor: a restauração do navegador disputaria com a posição guardada.
  useEffect(() => {
    const antes = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => {
      window.history.scrollRestoration = antes;
    };
  }, []);

  // Volta à posição guardada. As linhas de cima ainda não foram medidas (só há estimativa), então
  // o destino muda à medida que elas aparecem: rola, espera o quadro seguinte e confere de novo,
  // até a linha ficar no alto por alguns quadros. Os textos em volta têm de ter chegado: o texto
  // que chega muda a altura das linhas de cima (outro tamanho de texto, por exemplo) e o destino
  // com ela; dar a volta por concluída antes disso larga a tela fora da posição. Sem posição, abre
  // no começo (a rolagem da Biblioteca viria junto).
  useEffect(() => {
    if (porArtigo) {
      // O cartão não tem a lista para voltar: a volta é de quando ela reaparecer.
      voltandoAgora.current = false;
      return;
    }
    if (linhaInicial === undefined) {
      voltandoAgora.current = false;
      window.scrollTo(0, 0);
      return;
    }
    const inicio = performance.now();
    let noLugar = 0;
    let quadro = 0;
    const conferir = () => {
      const destino = virtualizador.getOffsetForIndex(linhaInicial, 'start')?.[0];
      const desenhada = lista.current?.querySelector(`[data-index="${String(linhaInicial)}"]`);
      const comTexto = !lista.current?.querySelector('.texto-carregando') && emVoo.current === 0;
      if (
        destino !== undefined &&
        desenhada &&
        comTexto &&
        Math.abs(window.scrollY - destino) <= 1
      ) {
        noLugar += 1;
      } else {
        noLugar = 0;
        virtualizador.scrollToIndex(linhaInicial, { align: 'start' });
      }
      if (noLugar >= QUADROS_NO_LUGAR || performance.now() - inicio > LIMITE_PARA_VOLTAR) {
        voltandoAgora.current = false;
        setVoltando(false);
        return;
      }
      quadro = requestAnimationFrame(conferir);
    };
    quadro = requestAnimationFrame(conferir);
    return () => {
      cancelAnimationFrame(quadro);
    };
  }, [virtualizador, linhaInicial, retorno.vez, porArtigo, emVoo]);

  // Artigo por artigo (11.8). `artigoAtual` é um nó (índice em `nos`); o artigo mostrado é a unidade
  // que o contém (o título e o capítulo valem o primeiro artigo abaixo deles). Derivado das linhas de
  // agora, então o filtro (11.3) vale sem conta a mais: o artigo que o filtro escondeu vira o mais
  // próximo que ficou.
  const [artigoAtual, setArtigoAtual] = useState(alvo ?? 0);
  const unidades = useMemo(() => unidadesDeLeitura(linhas, nos), [linhas, nos]);
  const ordem = useMemo(
    () => unidadeDaLinha(linhas, unidades, linhaDoNo(linhas, artigoAtual) ?? 0),
    [linhas, unidades, artigoAtual],
  );
  const noMapa = porArtigo && busca.get(PARAMETRO_DO_MAPA) === '1';
  const roteiro = useRoteiroDoMapa(norma.id, porArtigo);
  const cartao = useRef<HTMLElement | null>(null);
  // O dispositivo do artigo mostrado: o "alto da tela" do cartão.
  const artigoNoAlto = useRef<string | undefined>(undefined);
  useLayoutEffect(() => {
    porArtigoAgora.current = porArtigo;
    const inicio = ordem === undefined ? undefined : unidades[ordem];
    const no = inicio === undefined ? undefined : linhas[inicio]?.indice;
    artigoNoAlto.current = no === undefined ? undefined : nos[no]?.dispositivo.id;
  });
  // Entrar tira a rolagem da página (o cartão é o que se lê); sair devolve a lista ao artigo que
  // estava no cartão, com a mesma volta da posição guardada (9.7). Vale também para o "voltar" do
  // navegador, que muda só a rota. Antes do efeito do modo foco, que respeita a volta em curso.
  const porArtigoAntes = useRef(porArtigo);
  useLayoutEffect(() => {
    const antes = porArtigoAntes.current;
    porArtigoAntes.current = porArtigo;
    if (antes && !porArtigo) {
      const inicio = ordem === undefined ? undefined : unidades[ordem];
      const linha = inicio ?? linhaDoNo(linhas, artigoAtual);
      const volta = linha === 0 ? undefined : linha;
      voltandoAgora.current = volta !== undefined;
      setVoltando(volta !== undefined);
      setRetorno((r) => ({ linha: volta, vez: r.vez + 1 }));
    } else if (!antes && porArtigo) {
      // A lista sai da página com as linhas medidas na largura de agora. A estrutura da norma (1200 px ou mais)
      //  some no modo foco, então a coluna da lista que volta tem outra largura, e o que
      // o virtualizador guardou é de outra: cada linha de cima encolhe ao ser medida de novo, e essa
      // remedida ele só compensa com a rolagem parada ou indo para baixo. Descartadas aqui, a lista
      // que volta mede as linhas como numa abertura nova, cuja primeira medida ele sempre compensa.
      measure();
      window.scrollTo(0, 0);
    }
  }, [porArtigo, ordem, unidades, linhas, artigoAtual, measure]);

  // Modo foco (11.1): a moldura do Shell some (atributo na raiz; ver estilos.css) e o leitor tira a
  // barra dele. A troca muda o que fica acima da lista e, com a estrutura ao lado (1200 px ou mais),
  // a largura da coluna: o mesmo dispositivo continua no alto da tela, na mesma altura dentro da
  // linha. A conta parte da rolagem de antes da troca (o navegador pode já tê-la ajustado ao tirar a
  // moldura), é feita antes da pintura e conferida nos quadros seguintes (as linhas se remedem).
  // Durante a volta à posição guardada (9.7), quem acerta a rolagem é a volta, que já confere a
  // cada quadro.
  // Celular (menos de 700 px): a barra de baixo é a de uma linha, com o "Mais" (estilos.css).
  const celular = useLarguraMaxima(LARGURA_DO_CELULAR);
  // Dentro da norma, o celular troca as abas das áreas pela barra do leitor: o atributo na raiz
  // (como o do modo foco; ver estilos.css) vive enquanto a norma está aberta.
  useLayoutEffect(() => {
    const raiz = document.documentElement;
    raiz.dataset.leitor = '';
    return () => {
      delete raiz.dataset.leitor;
    };
  }, []);
  // A barra de baixo do celular quebra em duas linhas numa tela estreita ou com texto grande: o CSS
  // só sabe a altura de uma, então o que ela ocupa de fato vai para `--barra-do-leitor` (estilos.css),
  // e o fim da página reserva essa altura.
  const barraDoLeitor = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const barra = barraDoLeitor.current;
    if (!celular || !barra || typeof ResizeObserver === 'undefined') return;
    const raiz = document.documentElement;
    const medirBarra = () => {
      raiz.style.setProperty('--barra-do-leitor', `${String(barra.offsetHeight)}px`);
    };
    medirBarra();
    const observador = new ResizeObserver(medirBarra);
    observador.observe(barra);
    return () => {
      observador.disconnect();
      raiz.style.removeProperty('--barra-do-leitor');
    };
  }, [celular]);
  const focoAntes = useRef(modoFoco);
  // A linha do alto (e o quanto dela já passou) de uma troca que ainda confere o alto: a troca
  // seguinte (F e Esc seguidos) parte dela, não da rolagem em curso, que ainda não se assentou. Cada
  // execução do efeito a consome, então uma conferência interrompida não deixa âncora velha.
  const ancoraDaTroca = useRef<{ index: number; dentro: number } | undefined>(undefined);
  // O controle com o foco do teclado saiu da tela na troca (a barra do leitor, a do Shell): o foco
  // vai para o botão do canto, em vez de cair no corpo da página.
  const devolverFoco = useRef(false);
  const botaoDoFoco = useRef<HTMLButtonElement | null>(null);
  const caixaDoLeitor = useRef<HTMLDivElement | null>(null);
  useReguaDeFoco(caixaDoLeitor, reguaDeFoco === 'frase');
  useLayoutEffect(() => {
    const raiz = document.documentElement;
    // `data-modo-foco` na raiz esconde a moldura do Shell (barra fixa, navegação, rodapé).
    if (modoFoco) raiz.dataset.modoFoco = porArtigo ? 'artigo' : 'texto';
    const trocou = focoAntes.current !== modoFoco;
    focoAntes.current = modoFoco;
    if (devolverFoco.current) {
      devolverFoco.current = false;
      botaoDoFoco.current?.focus({ preventScroll: true });
    }
    // Ainda nas medidas de antes da troca: o virtualizador só as refaz depois de `medir`.
    const margemAntes = margemMedida.current;
    const pendente = trocou ? ancoraDaTroca.current : undefined;
    ancoraDaTroca.current = undefined;
    const daAncora =
      pendente && virtualizador.getVirtualItems().find((v) => v.index === pendente.index);
    const alto = daAncora
      ? daAncora.start + pendente.dentro
      : rolagem.current + barraFixaMedida.current;
    const item = daAncora || virtualizador.getVirtualItemForOffset(alto + FOLGA_DO_ALTO);
    caixaDoLeitor.current?.style.removeProperty('--folga-do-foco');
    medir();
    let quadro = 0;
    const encerrar = new AbortController();
    if (trocou && !voltandoAgora.current && item !== undefined && !porArtigoAgora.current) {
      const dentro = alto - item.start;
      if (item.index === 0 && dentro <= 0) {
        // No começo da norma, o começo da página, com a barra do leitor (como a volta da 9.7).
        window.scrollTo(0, 0);
      } else {
        const destino = Math.max(
          0,
          alto - barraFixaMedida.current + margemMedida.current - margemAntes,
        );
        // Perto do fim, a moldura que saiu encurta a página e a rolagem seria cortada (o texto
        // desceria e o dispositivo do alto mudaria): a folga do modo foco repõe o que faltou.
        let folga = 0;
        const garantirRolagem = (alvo: number) => {
          const maximo = document.documentElement.scrollHeight - window.innerHeight;
          if (!modoFoco || alvo <= maximo) return;
          folga += Math.ceil(alvo - maximo);
          caixaDoLeitor.current?.style.setProperty('--folga-do-foco', `${String(folga)}px`);
        };
        garantirRolagem(destino);
        window.scrollTo(0, destino);
        // Com a estrutura ao lado (1200 px ou mais) a coluna do texto muda de largura na troca: as
        // linhas de cima só são remedidas depois da pintura e o alto sai do lugar (o virtualizador
        // não compensa quando a rolagem acabou de subir). Por isso a conferência dura alguns
        // quadros, e a rolagem da pessoa a encerra.
        let restantes = QUADROS_DA_TROCA;
        ancoraDaTroca.current = { index: item.index, dentro };
        const conferir = () => {
          if (restantes <= 0) return;
          const desenhada = lista.current?.querySelector(`[data-index="${String(item.index)}"]`);
          if (desenhada) {
            const erro = desenhada.getBoundingClientRect().top - (barraFixaMedida.current - dentro);
            if (Math.abs(erro) > 1) {
              garantirRolagem(window.scrollY + erro);
              window.scrollBy(0, erro);
            }
          }
          restantes -= 1;
          if (restantes > 0) quadro = requestAnimationFrame(conferir);
          else ancoraDaTroca.current = undefined;
        };
        quadro = requestAnimationFrame(conferir);
        const parar = (e: Event) => {
          if (e instanceof KeyboardEvent) {
            // Só a tecla que rola a página, e não a que age dentro de um campo (a busca, um seletor).
            if (!TECLAS_DE_ROLAGEM.has(e.key)) return;
            if (e.target instanceof Element && e.target.closest('input, select, textarea, dialog'))
              return;
          }
          restantes = 0;
          ancoraDaTroca.current = undefined;
          cancelAnimationFrame(quadro);
        };
        for (const gesto of ['wheel', 'touchmove', 'keydown']) {
          window.addEventListener(gesto, parar, { passive: true, signal: encerrar.signal });
        }
      }
      rolagem.current = window.scrollY;
    }
    return () => {
      cancelAnimationFrame(quadro);
      encerrar.abort();
      delete raiz.dataset.modoFoco;
    };
  }, [modoFoco, porArtigo, medir, virtualizador]);

  // Entrar empilha uma entrada no histórico (o "voltar" do celular sai do modo foco); sair desfaz
  // a entrada que o leitor empilhou ou, se o modo foco veio de fora (recarregar, endereço salvo),
  // troca a rota sem mexer no histórico. Uma troca por rota: o segundo toque antes de a rota
  // mudar (toque duplo, Esc e F seguidos num aparelho lento) não pede outra, porque sair duas
  // vezes por `navigate(-1)` sairia do leitor.
  const pedidaNaRota = useRef<string | undefined>(undefined);
  // O atalho da busca (11.6, definida mais abaixo), sem refazer o ouvinte a cada mudança dela.
  const abrirBuscaAgora = useRef<() => void>(() => undefined);
  // O Esc com trecho selecionado ou grifo escolhido (11.4) desfaz a marcação, não o modo foco.
  const cancelarMarcacaoAgora = useRef<() => boolean>(() => false);
  // Fixa o artigo do alto como o do cartão ao entrar (definida mais abaixo, com o resto do cartão).
  const prepararCartao = useRef<() => void>(() => undefined);
  const lenteDoFoco = preferencias?.lenteDoFoco ?? 'cartao';
  // F entra no cartão quando a lente é o cartão e a norma tem artigos; senão, no texto corrido.
  const entraNoCartao = lenteDoFoco === 'cartao' && unidades.length > 0;
  const alternarFoco = useCallback(() => {
    if (pedidaNaRota.current === chaveDaRota) return;
    pedidaNaRota.current = chaveDaRota;
    const ativo = document.activeElement;
    devolverFoco.current =
      ativo instanceof HTMLElement && ativo !== document.body && !ativo.closest('.lista-leitor');
    setAnuncio(modoFoco ? 'Fora do modo foco.' : 'Modo foco.');
    if (!modoFoco) {
      const estado: EstadoDoFoco = { entrouNoFoco: true };
      if (entraNoCartao) prepararCartao.current();
      setBusca(
        { [PARAMETRO_DO_FOCO]: entraNoCartao ? VALOR_DO_ARTIGO : 'texto' },
        { state: estado },
      );
    } else if ((estadoDaRota as EstadoDoFoco | null)?.entrouNoFoco) {
      void navegar(-1);
    } else {
      setBusca({}, { replace: true });
    }
  }, [modoFoco, entraNoCartao, chaveDaRota, estadoDaRota, setBusca, navegar]);

  // Navegação do artigo por artigo (11.8); as funções ficam em refs para o ouvinte de teclado não
  // ser refeito a cada artigo.
  const irAoProximo = useRef<() => void>(() => undefined);
  const irAoAnterior = useRef<() => void>(() => undefined);
  // S estrela a linha ativa (peça 1); devolve se agiu.
  const estrelarAtivaAgora = useRef<() => boolean>(() => false);
  // Atalho: F entra e sai; Esc também sai. Fora de campo de texto e de diálogo aberto (a tecla é
  // deles), sem Ctrl/Alt/Cmd (Ctrl+F é a busca do navegador) e sem repetir com a tecla presa.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || teclaForaDosAtalhos(e)) return;
      // No cartão: as setas e, como nos leitores de lista, J (próximo) e K (anterior).
      const letra = e.key.toLowerCase();
      const passo =
        e.key === 'ArrowRight' || letra === 'j'
          ? irAoProximo
          : e.key === 'ArrowLeft' || letra === 'k'
            ? irAoAnterior
            : undefined;
      if (porArtigo && passo && !e.shiftKey && document.getSelection()?.isCollapsed !== false) {
        e.preventDefault();
        passo.current();
        return;
      }
      if (e.key === TECLA_DA_BUSCA) {
        // Sem o `preventDefault`, a barra iria parar no campo da busca.
        e.preventDefault();
        abrirBuscaAgora.current();
        return;
      }
      if (e.key.toLowerCase() === 's') {
        if (estrelarAtivaAgora.current()) e.preventDefault();
        return;
      }
      if (e.key === 'Escape' && cancelarMarcacaoAgora.current()) {
        e.preventDefault();
        return;
      }
      if (e.key.toLowerCase() !== 'f' && !(modoFoco && e.key === 'Escape')) return;
      e.preventDefault();
      alternarFoco();
    };
    window.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('keydown', tecla);
    };
  }, [modoFoco, porArtigo, alternarFoco]);

  const visiveis = virtualizador.getVirtualItems();
  const primeiraVisivel = visiveis[0]?.index;
  const ultimaVisivel = visiveis.at(-1)?.index;
  useEffect(() => {
    if (porArtigo || primeiraVisivel === undefined || ultimaVisivel === undefined) return;
    if (filtro) {
      // Com filtro, as linhas vizinhas na tela podem estar longe na norma: cada uma pede o seu texto
      // (o intervalo entre a primeira e a última leria a norma toda).
      for (let k = primeiraVisivel; k <= ultimaVisivel; k++) {
        const linha = linhas[k];
        if (linha) pedir(linha.indice, linha.indiceNome ?? linha.indice);
      }
      return;
    }
    const inicio = linhas[primeiraVisivel]?.indice ?? 0;
    const ultima = linhas[ultimaVisivel];
    const fim = ultima?.indiceNome ?? ultima?.indice ?? inicio;
    pedir(inicio - MARGEM_DE_TEXTOS, fim + MARGEM_DE_TEXTOS);
  }, [porArtigo, primeiraVisivel, ultimaVisivel, linhas, filtro, pedir, tentativa]);

  // Artigo por artigo (11.8): os textos do artigo, dos vizinhos que aparecem esmaecidos e dos blocos
  // acima dele (o contexto do alto do cartão). Um pedido por unidade: com o filtro, os vizinhos
  // podem estar longe, e o intervalo entre eles leria a norma toda.
  useEffect(() => {
    if (!porArtigo || ordem === undefined) return;
    for (const o of [ordem - 1, ordem, ordem + 1]) {
      const inicio = linhas[unidades[o] ?? -1];
      const ultima = linhas[fimDaUnidade(linhas, unidades, o) - 1];
      if (inicio && ultima) pedir(inicio.indice, ultima.indiceNome ?? ultima.indice);
    }
    const primeira = linhas[unidades[ordem] ?? -1];
    if (primeira) {
      for (const bloco of blocosAcima(nos, aberta.indiceDe, primeira.indice))
        pedir(bloco, bloco + 1);
    }
  }, [porArtigo, ordem, unidades, linhas, nos, aberta.indiceDe, pedir, tentativa]);

  /** O dispositivo da linha no alto da tela, logo abaixo da barra fixa. */
  const noDoAlto = useCallback((): string | undefined => {
    // No cartão, o "alto da tela" é o artigo mostrado.
    if (porArtigoAgora.current) return artigoNoAlto.current;
    const item = virtualizador.getVirtualItemForOffset(
      window.scrollY + barraFixaMedida.current + FOLGA_DO_ALTO,
    );
    const linha = item === undefined ? undefined : linhas[item.index];
    return linha === undefined ? undefined : nos[linha.indice]?.dispositivo.id;
  }, [virtualizador, linhas, nos]);

  // A posição (o dispositivo no alto da tela) é gravada ao parar de rolar, ao sair da norma e
  // quando a página some (`pagehide`, ou a aba vai para o fundo no celular), nunca a cada
  // evento. Enquanto volta à posição guardada, a posição é ela, e não o que passa pela tela. A
  // primeira gravação da visita sempre acontece: é ela que marca a última leitura.
  const posicao = useRef(nos[linhas[linhaInicial ?? 0]?.indice ?? 0]?.dispositivo.id);
  const gravada = useRef<string | undefined>(undefined);
  const vivo = useRef(true);
  const [falhaAoGravar, setFalhaAoGravar] = useState(false);
  const agendarGravacao = useRef<() => void>(() => undefined);
  // Artigo por artigo: a posição é o artigo mostrado, gravada ao parar nele (como a rolagem parada).
  useEffect(() => {
    if (!porArtigo || artigoNoAlto.current === undefined) return;
    posicao.current = artigoNoAlto.current;
    agendarGravacao.current();
  }, [porArtigo, ordem, unidades]);

  useEffect(() => {
    vivo.current = true;
    rolagem.current = window.scrollY;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const acompanhar = () => {
      // No cartão a posição é o artigo, e muda quando ele muda (não pela rolagem da página).
      if (porArtigoAgora.current) return;
      // Saindo da norma, a lista sai da página antes desta limpeza rodar, e a rolagem cortada da
      // tela seguinte ainda chega aqui: a posição seria a primeira linha.
      if (!lista.current) return;
      rolagem.current = window.scrollY;
      if (!voltandoAgora.current) posicao.current = noDoAlto() ?? posicao.current;
    };
    const gravar = () => {
      const id = posicao.current;
      if (id === undefined || id === gravada.current) return;
      gravada.current = id;
      gravarPosicao(repo, norma.id, id).then(
        () => {
          if (vivo.current) setFalhaAoGravar(false);
        },
        () => {
          gravada.current = undefined;
          if (vivo.current) setFalhaAoGravar(true);
        },
      );
    };
    const aoRolar = () => {
      acompanhar();
      clearTimeout(espera);
      espera = setTimeout(() => {
        acompanhar();
        gravar();
      }, ESPERA_PARA_GRAVAR);
    };
    const aoEsconder = () => {
      acompanhar();
      gravar();
    };
    const aoMudarVisibilidade = () => {
      if (document.visibilityState === 'hidden') aoEsconder();
    };
    agendarGravacao.current = () => {
      clearTimeout(espera);
      espera = setTimeout(gravar, ESPERA_PARA_GRAVAR);
    };
    window.addEventListener('scroll', aoRolar, { passive: true });
    window.addEventListener('pagehide', aoEsconder);
    document.addEventListener('visibilitychange', aoMudarVisibilidade);
    return () => {
      clearTimeout(espera);
      agendarGravacao.current = () => undefined;
      window.removeEventListener('scroll', aoRolar);
      window.removeEventListener('pagehide', aoEsconder);
      document.removeEventListener('visibilitychange', aoMudarVisibilidade);
      vivo.current = false;
      // Saindo da norma: a tela já pode ser a seguinte, então vale a última posição acompanhada.
      gravar();
    };
  }, [repo, norma.id, noDoAlto]);

  // "Lido até": só muda por ação do usuário (o botão marca o dispositivo no alto da tela).
  const [lidoAte, setLidoAte] = useState(lidoAteId);
  const [falhaAoMarcar, setFalhaAoMarcar] = useState(false);
  const indiceLidoAte = lidoAte === undefined ? undefined : aberta.indiceDe.get(lidoAte);
  const referenciaLidoAte =
    indiceLidoAte === undefined ? '' : referenciaDoNo(nos, aberta.indiceDe, indiceLidoAte);

  function marcarLidoAteNo(id: string, indice: number, anunciar: boolean) {
    const antes = lidoAte;
    setLidoAte(id);
    setFalhaAoMarcar(false);
    if (anunciar) setAnuncio(`Lido até ${referenciaDoNo(nos, aberta.indiceDe, indice)}.`);
    marcarLidoAte(repo, norma.id, id).catch(() => {
      if (!vivo.current) return;
      setLidoAte(antes);
      setAnuncio('');
      setFalhaAoMarcar(true);
    });
  }
  function marcarAqui() {
    const id = noDoAlto();
    const indice = id === undefined ? undefined : aberta.indiceDe.get(id);
    if (id === undefined || indice === undefined) return;
    marcarLidoAteNo(id, indice, true);
  }

  // "Ir ao lido até" e "ir para" da busca (11.6): a linha vai ao alto da tela, logo abaixo da barra
  // fixa. Como na volta à posição (9.7), as linhas do caminho ainda não foram medidas e o destino
  // muda à medida que elas aparecem: rola e confere a cada quadro, até a linha ficar no lugar por
  // alguns quadros (ou o fim da página não deixar subir mais). Diferente da volta, os textos do
  // destino não vêm antes: só conta como no lugar quando as linhas desenhadas já têm texto (o
  // texto que chega muda a altura delas). A lista continua à vista.
  const indo = useRef(0);
  useEffect(
    () => () => {
      cancelAnimationFrame(indo.current);
    },
    [],
  );
  const irParaLinha = useCallback(
    (linha: number) => {
      cancelAnimationFrame(indo.current);
      const inicio = performance.now();
      let noLugar = 0;
      virtualizador.scrollToIndex(linha, { align: 'start' });
      const conferir = () => {
        const destino = virtualizador.getOffsetForIndex(linha, 'start')?.[0];
        const maximo = document.documentElement.scrollHeight - window.innerHeight;
        const desenhada = lista.current?.querySelector(`[data-index="${String(linha)}"]`);
        const comTexto = !lista.current?.querySelector('.texto-carregando');
        if (
          destino !== undefined &&
          desenhada &&
          comTexto &&
          Math.abs(window.scrollY - Math.min(destino, maximo)) <= 1
        ) {
          noLugar += 1;
        } else {
          noLugar = 0;
          virtualizador.scrollToIndex(linha, { align: 'start' });
        }
        if (noLugar >= QUADROS_NO_LUGAR || performance.now() - inicio > LIMITE_PARA_VOLTAR) return;
        indo.current = requestAnimationFrame(conferir);
      };
      indo.current = requestAnimationFrame(conferir);
    },
    [virtualizador],
  );

  // Filtro (11.3). Depois de trocar o filtro, a lista é outra: o leitor volta ao dispositivo que
  // estava no alto da tela (ou ao mais próximo acima dele que ficou) quando as linhas novas já
  // estão desenhadas. `irDepois` guarda o dispositivo (índice do nó) até lá.
  const irDepois = useRef<number | undefined>(undefined);
  useEffect(() => {
    const indice = irDepois.current;
    if (indice === undefined) return;
    irDepois.current = undefined;
    // No cartão não há rolagem da lista: o artigo é o que a conta das linhas de agora dá.
    if (porArtigoAgora.current) return;
    const linha = linhaDoNo(linhas, indice);
    if (linha === undefined || linha === 0) window.scrollTo(0, 0);
    else irParaLinha(linha);
  }, [linhas, irParaLinha]);
  // Outro tamanho de texto muda a altura de todas as linhas, as de cima também: sem isto, quem o ajusta no meio da
  // norma (a folha dos ajustes abre de qualquer ponto) ficava com outro trecho no alto da tela. A posição é o
  // dispositivo, nunca os pixels: o que estava no alto volta ao alto. Vale de novo quando o tamanho gravado chega,
  // que é quando a letra muda de verdade (a preferência grava antes de a tela se redesenhar).
  const noAltoNaTroca = useRef<{ indice: number; ate: number } | undefined>(undefined);
  const tamanhoGravado = preferencias?.tamanhoFonte;
  useEffect(() => {
    const seguro = noAltoNaTroca.current;
    if (!seguro || performance.now() >= seguro.ate || porArtigoAgora.current) return;
    const linha = linhaDoNo(linhas, seguro.indice);
    if (linha !== undefined && linha > 0) irParaLinha(linha);
  }, [tamanho, tamanhoGravado, linhas, irParaLinha]);
  // Rolar entre dois toques solta o alto que o toque anterior segurou: o toque seguinte segura o que está na tela.
  useEffect(() => {
    const soltar = (e: Event) => {
      const seguro = noAltoNaTroca.current;
      if (!seguro) return;
      // Vencido o prazo, o toque já não segura nada: a rolagem de agora não corta outra ida (filtro, "ir para").
      if (performance.now() >= seguro.ate) {
        noAltoNaTroca.current = undefined;
        return;
      }
      const alvo = e.target instanceof Element ? e.target : null;
      if (e instanceof KeyboardEvent) {
        if (!TECLAS_DE_ROLAGEM.has(e.key)) return;
        // No campo a tecla age nele; na folha ("Aa") ela não rola a lei; no botão o espaço aperta.
        if (alvo?.closest('input, select, textarea, dialog')) return;
        if (e.key === ' ' && alvo?.closest('button, a')) return;
      } else if (e.type === 'touchmove' && alvo?.closest('button')) {
        // O dedo que escorrega no toque de um botão não é rolagem.
        return;
      }
      noAltoNaTroca.current = undefined;
      cancelAnimationFrame(indo.current);
    };
    const encerrar = new AbortController();
    for (const gesto of ['wheel', 'touchmove', 'keydown']) {
      window.addEventListener(gesto, soltar, { passive: true, signal: encerrar.signal });
    }
    return () => {
      encerrar.abort();
    };
  }, []);
  /** O nó tem linha na lista de agora (o filtro não o escondeu; a rubrica vale a linha do pai). */
  const visivelNoFiltro = (indice: number) => {
    if (!filtro) return true;
    const linha = linhas[linhaDoNo(linhas, indice) ?? -1];
    return linha !== undefined && (linha.indice === indice || linha.indiceNome === indice);
  };
  /**
   * Leva o nó ao alto da tela. Se o filtro o escondeu, o filtro é desligado (avisando): ir até um
   * dispositivo e não achá-lo seria pior do que perder o filtro.
   */
  function irAoNo(indice: number): boolean {
    if (porArtigo) setArtigoAtual(indice);
    if (!visivelNoFiltro(indice)) {
      irDepois.current = indice;
      setFiltro(undefined);
      return true;
    }
    if (porArtigo) return false;
    const linha = linhaDoNo(linhas, indice);
    if (linha !== undefined) irParaLinha(linha);
    return false;
  }

  // A estrutura da norma (P4): ao lado do texto a partir do tablet em pé, fora do modo foco. O corpo
  // do Leitor (a lista ou o cartão) é o mesmo nos dois casos: o painel só entra antes dele.
  const estrutura = useMemo(() => indiceDaEstrutura(nos), [nos]);
  const larguraDeTablet = useLarguraMinima(LARGURA_DA_ESTRUTURA);
  const comEstrutura = larguraDeTablet && !modoFoco && temEstrutura(estrutura);
  // Sem o painel na tela (celular, modo foco), o sumário abre numa folha, pelo "⋯" e pela bandeja.
  const abrirSumario =
    temEstrutura(estrutura) && !comEstrutura
      ? () => {
          setSumarioAberto(true);
        }
      : undefined;
  // O nó da leitura, para a estrutura: o primeiro cabeçalho de bloco entre o alto da tela e a linha de
  // leitura (um quarto da tela abaixo da barra fixa; o pé da tela no fim da página) ou, sem cabeçalho,
  // o nó do alto. O olho chega ao cabeçalho antes de ele chegar ao alto, e tocar numa seção da
  // estrutura (que a leva ao alto) a deixa como a de agora, não um bloco de dentro dela.
  const noDaLeitura = useCallback((): number | undefined => {
    if (porArtigoAgora.current) {
      const id = artigoNoAlto.current;
      return id === undefined ? undefined : aberta.indiceDe.get(id);
    }
    const alto = window.scrollY + barraFixaMedida.current + FOLGA_DO_ALTO;
    const visivel = window.innerHeight - barraFixaMedida.current;
    const noPe = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    const doAlto = virtualizador.getVirtualItemForOffset(alto);
    const daLeitura = virtualizador.getVirtualItemForOffset(
      alto + (noPe ? visivel : visivel * FRACAO_DA_LEITURA),
    );
    if (doAlto === undefined || daLeitura === undefined) return undefined;
    for (let i = doAlto.index; i <= daLeitura.index; i++) {
      const indice = linhas[i]?.indice;
      const no = indice === undefined ? undefined : nos[indice];
      if (no && ehBloco(no)) return indice;
    }
    return linhas[doAlto.index]?.indice;
  }, [virtualizador, linhas, nos, aberta.indiceDe]);
  function irAoBloco(indice: number) {
    if (irAoNo(indice)) setAnuncio('Filtro desligado para mostrar este bloco.');
  }

  function irAoLidoAte() {
    if (indiceLidoAte === undefined) return;
    if (irAoNo(indiceLidoAte))
      setAnuncio('Filtro desligado para mostrar onde continuar a leitura.');
  }

  // Artigo por artigo (11.8): a frase do artigo para o leitor de tela, e a navegação.
  const nomeDaUnidade = (o: number) => {
    const linha = linhas[unidades[o] ?? 0];
    const no = linha === undefined ? undefined : nos[linha.indice];
    if (!linha || !no) return '';
    return referenciaDoNo(nos, aberta.indiceDe, linha.indice) || rotuloTipo(no.dispositivo.tipo, 1);
  };
  const fraseDaUnidade = (o: number) =>
    `${nomeDaUnidade(o)}, ${String(o + 1)} de ${String(unidades.length)}.`;
  const fraseDoArtigo = (indice: number) => {
    const o = unidadeDaLinha(linhas, unidades, linhaDoNo(linhas, indice) ?? 0);
    return o === undefined ? 'Nenhum artigo para ler aqui.' : fraseDaUnidade(o);
  };
  const definirArtigoDoAlto = () => {
    const id = noDoAlto();
    const indice = id === undefined ? undefined : aberta.indiceDe.get(id);
    if (indice !== undefined) setArtigoAtual(indice);
    return indice ?? artigoAtual;
  };
  useEffect(() => {
    prepararCartao.current = () => {
      definirArtigoDoAlto();
    };
  });
  // A troca de lente dentro do foco (a bandeja): troca a rota no lugar, sem empilhar nada, e grava
  // a lente escolhida para a próxima entrada.
  function trocarLente(nova: LenteDoFoco) {
    if (!modoFoco) return;
    alterarPreferencias(repo, { lenteDoFoco: nova }).catch(() => {
      // Sem gravar, a lente vale só para esta leitura.
    });
    if (nova === 'cartao') {
      if (porArtigo || unidades.length === 0) return;
      const indice = definirArtigoDoAlto();
      setAnuncio(`Um artigo por vez. ${fraseDoArtigo(indice)}`);
      setBusca({ [PARAMETRO_DO_FOCO]: VALOR_DO_ARTIGO }, { replace: true, state: estadoDaRota });
    } else if (porArtigo) {
      setAnuncio('Texto corrido.');
      setBusca({ [PARAMETRO_DO_FOCO]: 'texto' }, { replace: true, state: estadoDaRota });
    }
  }

  // Ler seguindo o mapa: em que trecho do roteiro está o artigo mostrado (a unidade pode começar num
  // título; vale o primeiro artigo dela) e se é o último dele.
  const posicaoNoMapa = (() => {
    if (!roteiro || ordem === undefined) return -1;
    const de = linhas[unidades[ordem] ?? -1]?.indice ?? -1;
    const ate = linhas[fimDaUnidade(linhas, unidades, ordem) - 1]?.indice ?? -1;
    return roteiro.quadrados.findIndex((q) => q.indice >= de && q.indice <= ate);
  })();
  const vezNoMapa = noMapa
    ? (roteiro?.trechos.findIndex((t) => posicaoNoMapa >= t.de && posicaoNoMapa <= t.ate) ?? -1)
    : -1;
  const fimDoTrecho = vezNoMapa >= 0 && posicaoNoMapa === roteiro?.trechos[vezNoMapa]?.ate;
  function seguirOMapaAgora() {
    setBusca(
      { [PARAMETRO_DO_FOCO]: VALOR_DO_ARTIGO, [PARAMETRO_DO_MAPA]: '1' },
      { replace: true, state: estadoDaRota },
    );
    setAnuncio('Seguindo o mapa.');
  }
  // Voltar no roteiro: dentro do trecho é o artigo de antes; no começo do trecho, o último do trecho anterior
  // (e não o artigo anterior da norma, que sai da ordem do mapa).
  function anteriorNoMapa(): number | undefined {
    const trecho = roteiro?.trechos[vezNoMapa];
    if (!roteiro || !trecho || ordem === undefined) return undefined;
    if (posicaoNoMapa > trecho.de) return ordem > 0 ? ordem - 1 : undefined;
    const antes = roteiro.trechos[vezNoMapa - 1];
    const no = antes && roteiro.quadrados[antes.ate]?.indice;
    if (no === undefined) return undefined;
    return unidadeDaLinha(linhas, unidades, linhaDoNo(linhas, no) ?? 0);
  }
  function pararDeSeguirOMapa() {
    setBusca({ [PARAMETRO_DO_FOCO]: VALOR_DO_ARTIGO }, { replace: true, state: estadoDaRota });
  }
  // No último artigo do trecho, diz para onde o Próximo vai: o roteiro pode voltar na norma.
  function avisoDoFimDoTrecho() {
    const seguinte = roteiro?.trechos[vezNoMapa + 1];
    return roteiro && seguinte
      ? `Fim do trecho. Próximo: ${rotuloDoTrecho(roteiro.quadrados, seguinte)}.`
      : 'Fim do trecho. Próximo: encerra o roteiro.';
  }
  // O fim do trecho: guarda o que foi lido e pula ao começo do seguinte (ou encerra o roteiro).
  function seguirOMapa() {
    const trecho = roteiro?.trechos[vezNoMapa];
    if (!roteiro || !trecho) return;
    registrarArtigosFeitos(
      norma.id,
      roteiro.quadrados.slice(trecho.de, trecho.ate + 1).map((q) => q.id),
    );
    const proximo = roteiro.trechos[vezNoMapa + 1];
    const no = proximo && roteiro.quadrados[proximo.de]?.indice;
    const o =
      no === undefined ? undefined : unidadeDaLinha(linhas, unidades, linhaDoNo(linhas, no) ?? 0);
    const linha = o === undefined ? undefined : linhas[unidades[o] ?? -1];
    if (!proximo || !linha) {
      setAnuncio('Fim do roteiro do mapa.');
      pararDeSeguirOMapa();
      return;
    }
    setArtigoAtual(linha.indice);
    setAnuncio(`Próximo trecho do mapa: ${rotuloDoTrecho(roteiro.quadrados, proximo)}.`);
  }

  function irParaUnidade(nova: number) {
    const linha = linhas[unidades[nova] ?? -1];
    if (!linha || ordem === undefined || nova === ordem) return;
    // No roteiro do mapa a leitura pula de trecho: o "lido até" (um ponto só) não anda sozinho.
    if (nova > ordem && !noMapa) {
      // Passar ao próximo é ter lido o que ficou para trás: o "lido até" avança sozinho, e só
      // avança (voltar, ou ir a um artigo já lido, nunca o recua).
      const saindo = linhas[unidades[ordem] ?? -1]?.indice;
      const saindoId = saindo === undefined ? undefined : nos[saindo]?.dispositivo.id;
      if (saindo !== undefined && saindoId !== undefined) {
        if (indiceLidoAte === undefined || saindo > indiceLidoAte) {
          marcarLidoAteNo(saindoId, saindo, false);
        }
      }
    }
    setArtigoAtual(linha.indice);
    setAnuncio(fraseDaUnidade(nova));
  }
  useEffect(() => {
    irAoProximo.current = () => {
      if (fimDoTrecho) seguirOMapa();
      else if (ordem !== undefined && ordem + 1 < unidades.length) irParaUnidade(ordem + 1);
    };
    irAoAnterior.current = () => {
      if (noMapa && roteiro && vezNoMapa >= 0) {
        const o = anteriorNoMapa();
        if (o !== undefined) irParaUnidade(o);
      } else if (ordem !== undefined && ordem > 0) irParaUnidade(ordem - 1);
    };
  });
  // Cada artigo novo abre no alto: o cartão e a página voltam ao começo.
  useEffect(() => {
    if (!porArtigo) return;
    if (cartao.current) cartao.current.scrollTop = 0;
    window.scrollTo(0, 0);
  }, [porArtigo, ordem]);

  // Busca dentro da norma (11.6). O leitor só tem os textos perto da tela: na primeira busca, lê
  // todos os da versão (uma vez por visita). A consulta fica guardada enquanto a norma está aberta.
  const [buscaAberta, setBuscaAberta] = useState(false);
  const [consulta, setConsulta] = useState('');
  const [textosDaBusca, setTextosDaBusca] = useState<TextosDaBusca | undefined>(undefined);
  const [achadoId, setAchadoId] = useState<string | undefined>(undefined);
  // O achado da busca num artigo longo: o cartão rola até ele.
  useEffect(() => {
    if (!porArtigo || achadoId === undefined) return;
    cartao.current?.querySelector('.achado-da-busca')?.scrollIntoView({ block: 'nearest' });
  }, [porArtigo, achadoId, ordem]);
  const lerTextosDaBusca = useCallback(() => {
    setTextosDaBusca({ estado: 'carregando' });
    prepararBusca(repo, aberta).then(
      (buscaveis) => {
        if (vivo.current) setTextosDaBusca({ estado: 'pronto', buscaveis });
      },
      () => {
        if (vivo.current) setTextosDaBusca({ estado: 'falha' });
      },
    );
  }, [repo, aberta]);
  function abrirBusca() {
    setBuscaAberta(true);
    if (textosDaBusca === undefined || textosDaBusca.estado === 'falha') lerTextosDaBusca();
  }
  useEffect(() => {
    abrirBuscaAgora.current = abrirBusca;
  });
  const enderecos = useMemo(() => {
    const mapa = new Map<string, number>();
    nos.forEach((no, i) => {
      if (!mapa.has(no.dispositivo.endereco)) mapa.set(no.dispositivo.endereco, i);
    });
    return mapa;
  }, [nos]);
  const indiceDoEndereco = useCallback((endereco: string) => enderecos.get(endereco), [enderecos]);
  const resolverRemissoes = useMemo(
    () => criarResolvedorDeRemissoes(indiceDoEndereco),
    [indiceDoEndereco],
  );
  // A referência da linha que mostra o nó (a rubrica é mostrada na linha do artigo).
  const referenciaDaBusca = useCallback(
    (indice: number) => {
      const linha = linhaDoNo(linhasTodas, indice);
      const doNo = linha === undefined ? indice : (linhasTodas[linha]?.indice ?? indice);
      return referenciaDoNo(nos, aberta.indiceDe, doNo) || 'Início da norma';
    },
    [linhasTodas, nos, aberta.indiceDe],
  );
  // Prévia de remissões (11.9). Tocar numa citação ("art. 84, XIX") abre o dispositivo citado num
  // balão (desktop) ou folha inferior (celular), sem sair do lugar. "Ir para" empilha de onde se
  // veio; "Voltar" desempilha. O "lido até" não muda (segue a rolagem, como sempre).
  const [previa, setPrevia] = useState<{ origem: number | undefined; alvo: number } | undefined>(
    undefined,
  );
  const [dadosDaPrevia, setDadosDaPrevia] = useState<EstadoDaPrevia | undefined>(undefined);
  const [pilhaDeRemissoes, setPilhaDeRemissoes] = useState<number[]>([]);
  const alvoDaPrevia = previa?.alvo;
  useEffect(() => {
    if (alvoDaPrevia === undefined) return;
    let ativo = true;
    lerJanela(repo, aberta, { inicio: alvoDaPrevia, quantidade: 2 }).then(
      ([item, seguinte]) => {
        if (!ativo) return;
        const dispositivo = item?.dispositivo;
        if (!item || !dispositivo) {
          setDadosDaPrevia({ estado: 'falha' });
          return;
        }
        const rubrica =
          seguinte?.dispositivo.tipo === 'nome' && seguinte.dispositivo.paiId === dispositivo.id
            ? textoDe(seguinte)
            : '';
        setDadosDaPrevia({
          rubrica,
          texto: item.texto ? <TrechosDoTexto trechos={item.texto.trechos} /> : null,
          aviso: AVISO_DE_STATUS[dispositivo.status],
          notas: item.texto?.notasVigencia?.map((n) => n.texto) ?? [],
        });
      },
      () => {
        if (ativo) setDadosDaPrevia({ estado: 'falha' });
      },
    );
    return () => {
      ativo = false;
    };
  }, [repo, aberta, alvoDaPrevia]);
  function irParaRemissao() {
    if (!previa) return;
    const { origem, alvo } = previa;
    setPrevia(undefined);
    if (origem !== undefined) setPilhaDeRemissoes((p) => [...p, origem]);
    const desligou = irAoNo(alvo);
    setAnuncio(
      `Aberto: ${referenciaDaBusca(alvo)}.${desligou ? ' Filtro desligado para mostrar o dispositivo.' : ''}`,
    );
  }
  const origemDoVoltar = pilhaDeRemissoes.at(-1);
  function voltarDaRemissao() {
    if (origemDoVoltar === undefined) return;
    setPilhaDeRemissoes((p) => p.slice(0, -1));
    const desligou = irAoNo(origemDoVoltar);
    setAnuncio(
      `De volta a ${referenciaDaBusca(origemDoVoltar)}.${desligou ? ' Filtro desligado para mostrar o dispositivo.' : ''}`,
    );
  }
  // O "lido até" não muda: ir a um achado é só rolar (a posição segue a rolagem, como sempre).
  function irParaAchado(indice: number) {
    const linha = linhaDoNo(linhasTodas, indice);
    setBuscaAberta(false);
    if (linha === undefined) return;
    setAchadoId(nos[linhasTodas[linha]?.indice ?? 0]?.dispositivo.id);
    const desligou = irAoNo(indice);
    setAnuncio(
      `Na busca: ${referenciaDaBusca(indice)}.${desligou ? ' Filtro desligado para mostrar o achado.' : ''}`,
    );
  }

  // Grifos e notas (11.4). Selecionar um trecho do texto vigente (o mouse, o toque longo do
  // celular, o teclado) troca o grupo fixo pelas ações da marcação: as 3 cores e "Nota". Tocar num
  // grifo o escolhe (trocar a cor, anotar, tirar); tocar no marcador da nota abre a nota. Nada
  // depende de hover. O que muda a posição de leitura: nada (a nota abre num diálogo).
  const marcacoes = useMarcacoes(repo, norma.id, aberta.versao.id, vivo);
  const [selecao, setSelecao] = useState<SelecaoNoTexto | undefined>(undefined);
  const [escolhidaId, setEscolhidaId] = useState<string | undefined>(undefined);
  const [notaAberta, setNotaAberta] = useState<
    { trecho: SelecaoNoTexto; texto: string } | { id: string } | undefined
  >(undefined);
  const [fraseAberta, setFraseAberta] = useState<
    { trecho: SelecaoNoTexto; texto: string; ocultos?: Intervalo[] } | undefined
  >(undefined);
  const tocouNasAcoes = useRef(-Infinity);
  const temSelecao = useRef(false);
  const escolhida = escolhidaId === undefined ? undefined : marcacoes.porId.get(escolhidaId);
  useEffect(() => {
    const aoMudar = () => {
      const lida = lerSelecao(document.getSelection(), lista.current);
      if (lida) {
        setSelecao((antes) =>
          antes?.dispositivoId === lida.dispositivoId &&
          antes.inicio === lida.inicio &&
          antes.fim === lida.fim &&
          antes.cortada === lida.cortada
            ? antes
            : lida,
        );
        setEscolhidaId(undefined);
        // Anunciado uma vez, quando a seleção começa (não a cada letra que a alça percorre).
        if (!temSelecao.current)
          setAnuncio('Trecho selecionado: grife numa das 3 cores, anote ou envie às frases.');
        temSelecao.current = true;
        return;
      }
      if (performance.now() - tocouNasAcoes.current < TOQUE_NAS_ACOES) return;
      temSelecao.current = false;
      setSelecao(undefined);
    };
    document.addEventListener('selectionchange', aoMudar);
    return () => {
      document.removeEventListener('selectionchange', aoMudar);
    };
  }, []);
  const limparSelecao = useCallback(() => {
    temSelecao.current = false;
    setSelecao(undefined);
    document.getSelection()?.removeAllRanges();
  }, []);
  // No toque (celular e tablet sem trilho) as ações do trecho saem da base, onde a aba de pesquisa do
  // Google as cobre, e seguem a seleção (ondeFicamAsAcoes).
  const [yDasAcoes, setYDasAcoes] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (!selecao) return;
    if (
      !window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(min-width: 75em)').matches
    )
      return;
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      const sel = document.getSelection();
      const barra = barraDoLeitor.current;
      if (!sel || sel.rangeCount === 0 || !barra) return;
      const retangulos = sel.getRangeAt(0).getClientRects();
      const ultimo = retangulos[retangulos.length - 1];
      if (!ultimo) return;
      const janela = window.visualViewport?.height ?? window.innerHeight;
      const y = ondeFicamAsAcoes(ultimo.bottom, barra.offsetHeight || 56, janela, barraFixa + 8);
      setYDasAcoes((antes) => (antes !== undefined && Math.abs(antes - y) < 1 ? antes : y));
    };
    const agendar = () => {
      if (quadro === 0) quadro = requestAnimationFrame(medir);
    };
    medir();
    document.addEventListener('selectionchange', agendar);
    window.addEventListener('scroll', agendar, { passive: true });
    window.addEventListener('resize', agendar);
    return () => {
      if (quadro) cancelAnimationFrame(quadro);
      document.removeEventListener('selectionchange', agendar);
      window.removeEventListener('scroll', agendar);
      window.removeEventListener('resize', agendar);
    };
  }, [selecao, barraFixa]);
  const referenciaDoDispositivo = (dispositivoId: string) => {
    const indice = aberta.indiceDe.get(dispositivoId);
    if (indice === undefined) return '';
    // Sem rótulo (o preâmbulo), o tipo: "Preâmbulo".
    const tipo = nos[indice]?.dispositivo.tipo;
    return referenciaDoNo(nos, aberta.indiceDe, indice) || (tipo ? rotuloTipo(tipo, 1) : '');
  };
  const trechoDe = (s: SelecaoNoTexto) => ({
    normaId: norma.id,
    versaoId: aberta.versao.id,
    dispositivoId: s.dispositivoId,
    inicio: s.inicio,
    fim: s.fim,
  });
  /** O texto gravado da seleção (para citar na nota nova): o que está na tela agora. */
  const textoDaSelecao = (s: SelecaoNoTexto) => {
    const indice = aberta.indiceDe.get(s.dispositivoId);
    const trechos = indice === undefined ? undefined : textos.get(indice)?.texto?.trechos;
    return (trechos ?? [])
      .map((t) => t.texto)
      .join('')
      .slice(s.inicio, s.fim)
      .trim();
  };
  function grifarSelecao(cor: 1 | 2 | 3) {
    const s = selecao;
    if (!s) return;
    limparSelecao();
    const onde = referenciaDoDispositivo(s.dispositivoId);
    void marcacoes.grifar(trechoDe(s), cor).then((deu) => {
      if (deu) setAnuncio(`Grifado${onde ? ` no ${onde}` : ''}, cor ${String(cor)}.`);
    });
  }
  function anotarSelecao() {
    const s = selecao;
    if (!s) return;
    setNotaAberta({ trecho: s, texto: textoDaSelecao(s) });
    limparSelecao();
  }
  function enviarSelecaoAsFrases() {
    const s = selecao;
    if (!s) return;
    setFraseAberta({ trecho: s, texto: textoDaSelecao(s) });
    limparSelecao();
  }
  /** Os grifos do dispositivo viram as lacunas: abre o envio às frases já com eles escondidos. */
  function cartaoDosGrifosDe(grifo: Marcacao) {
    const indice = aberta.indiceDe.get(grifo.dispositivoId);
    const trechos = indice === undefined ? undefined : textos.get(indice)?.texto?.trechos;
    if (!trechos) return;
    if (trechos.some((t) => t.tachado === true)) {
      setAnuncio(
        'Há trecho revogado neste dispositivo: selecione o trecho e use Enviar às frases.',
      );
      return;
    }
    const gravado = trechos.map((t) => t.texto).join('');
    const { texto, ocultos } = ocultosDosGrifos(
      gravado,
      marcacoes.porDispositivo.get(grifo.dispositivoId) ?? [],
    );
    if (ocultos.length === 0) {
      setAnuncio('Os grifos deste dispositivo não cabem no texto.');
      return;
    }
    setEscolhidaId(undefined);
    setFraseAberta({
      trecho: {
        dispositivoId: grifo.dispositivoId,
        inicio: 0,
        fim: gravado.length,
        cortada: false,
      },
      texto,
      ocultos,
    });
  }
  function anotarGrifo(grifo: Marcacao) {
    setEscolhidaId(undefined);
    setNotaAberta({
      trecho: {
        dispositivoId: grifo.dispositivoId,
        inicio: grifo.ancora.inicio,
        fim: grifo.ancora.fim,
        cortada: false,
      },
      texto: grifo.ancora.texto,
    });
  }
  useEffect(() => {
    cancelarMarcacaoAgora.current = () => {
      if (selecao === undefined && escolhidaId === undefined) return false;
      limparSelecao();
      setEscolhidaId(undefined);
      return true;
    };
  });
  // Os grifos e os marcadores de nota respondem ao toque e ao teclado, pela lista (um ouvinte só).
  function escolherNoTexto(alvo: EventTarget, porTeclado: boolean) {
    if (!(alvo instanceof Element)) return false;
    const citacao = alvo.closest<HTMLElement>('[data-remissao]');
    if (citacao?.dataset.remissao) {
      // O clique que termina uma seleção (arrastar por cima da citação) é da seleção.
      if (!porTeclado && document.getSelection()?.isCollapsed === false) return false;
      const id = citacao.closest<HTMLElement>('[data-dispositivo]')?.dataset.dispositivo;
      setSelecao(undefined);
      setEscolhidaId(undefined);
      setDadosDaPrevia(undefined);
      setPrevia({
        origem: id === undefined ? undefined : aberta.indiceDe.get(id),
        alvo: Number(citacao.dataset.remissao),
      });
      return true;
    }
    const marcador = alvo.closest<HTMLElement>('[data-nota]');
    if (marcador?.dataset.nota) {
      setNotaAberta({ id: marcador.dataset.nota });
      return true;
    }
    const grifo = alvo.closest<HTMLElement>('mark[data-marcacao]');
    // O clique que termina uma seleção (arrastar dentro do grifo) é da seleção.
    if (grifo?.dataset.marcacao && (porTeclado || document.getSelection()?.isCollapsed !== false)) {
      setSelecao(undefined);
      setEscolhidaId(grifo.dataset.marcacao);
      setAnuncio('Grifo escolhido: troque a cor, anote ou tire.');
      return true;
    }
    return false;
  }
  const notaDoDialogo =
    notaAberta && 'id' in notaAberta ? marcacoes.porId.get(notaAberta.id) : undefined;

  // Estrela (11.2): o controle fica na calha de cada linha que pode ter estrela (nunca no grupo
  // fixo: agiria sobre qual dispositivo?). Tocar põe ou tira; a origem nova aparece por extenso,
  // por um instante, acima do grupo fixo (e é anunciada), e fica no nome acessível do botão.
  const arvore = useMemo(() => arvoreDaEstrela(norma.id, nos), [norma.id, nos]);
  const estrelas = useEstrelas(repo, arvore, vivo);
  const [avisoRapido, setAvisoRapido] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (avisoRapido === undefined) return;
    const tempo = window.setTimeout(() => {
      setAvisoRapido(undefined);
    }, AVISO_RAPIDO);
    return () => {
      window.clearTimeout(tempo);
    };
  }, [avisoRapido]);
  function alternarEstrelaDe(alvoId: string) {
    void estrelas.alternar(alvoId).then((estado) => {
      if (!estado) return;
      const frase = fraseDaEstrela(referenciaDoDispositivo(alvoId), estado, (id) =>
        referenciaDoDispositivo(id),
      );
      setAvisoRapido(frase);
      setAnuncio(frase);
    });
  }

  useEffect(() => {
    estrelarAtivaAgora.current = () => {
      if (linhaAtivaId === null) return false;
      const indice = aberta.indiceDe.get(linhaAtivaId);
      const no = indice === undefined ? undefined : nos[indice];
      if (!no || !estrelavel(no.dispositivo)) return false;
      alternarEstrelaDe(linhaAtivaId);
      return true;
    };
  });

  // Filtros (11.3): a lista mostra só o que casa e o contexto. Aplicar guarda o resultado (não
  // recalcula a cada estrela, para o artigo não sumir sob o dedo); "Atualizar" refaz a conta.
  const [filtroAberto, setFiltroAberto] = useState(false);
  // Ações por dispositivo (11.5): agem no dispositivo do alto da tela, ou, sem texto nele (um
  // título, um capítulo), no primeiro com texto logo abaixo, que é o que está à vista.
  const [alvoDasAcoes, setAlvoDasAcoes] = useState<AlvoDasAcoes | undefined>(undefined);
  const noDasAcoes = alvoDasAcoes && aberta.indiceDe.get(alvoDasAcoes.dispositivoId);
  const dispositivoDasAcoes = noDasAcoes === undefined ? undefined : nos[noDasAcoes]?.dispositivo;
  const estrelaDasAcoes =
    alvoDasAcoes && dispositivoDasAcoes && estrelavel(dispositivoDasAcoes)
      ? {
          estrelado: estrelas.estados.get(alvoDasAcoes.dispositivoId)?.estrelado ?? false,
          alternar: () => {
            alternarEstrelaDe(alvoDasAcoes.dispositivoId);
          },
        }
      : undefined;
  function abrirAcoes() {
    const alvo = alvoDoAlto();
    if (alvo) setAlvoDasAcoes(alvo);
  }
  /** O dispositivo que as ações agem agora (o do alto da tela, ou o primeiro com texto logo abaixo). */
  function alvoDoAlto(): AlvoDasAcoes | undefined {
    const id = noDoAlto() ?? posicao.current;
    const indice = id === undefined ? undefined : aberta.indiceDe.get(id);
    if (indice === undefined) return undefined;
    // As linhas à vista (com o filtro, só as que ficaram), não todos os nós: o de baixo é o de baixo na tela.
    let alvo = indice;
    for (let i = linhaDoNo(linhas, indice) ?? linhas.length; i < linhas.length; i++) {
      const proximo = linhas[i]?.indice;
      if (proximo !== undefined && nos[proximo]?.dispositivo.categoria !== 'estrutural') {
        alvo = proximo;
        break;
      }
    }
    const no = nos[alvo];
    if (!no) return undefined;
    const trechos = textos.get(alvo)?.texto?.trechos;
    const texto =
      no.dispositivo.categoria === 'estrutural' || trechos === undefined
        ? undefined
        : trechos
            .filter((t) => t.tachado !== true)
            .map((t) => t.texto)
            .join('')
            .trim() || undefined;
    const referencia = referenciaDe(nos, aberta.indiceDe, alvo, norma.tituloCurto);
    const rotulo = referenciaDoNo(nos, aberta.indiceDe, alvo);
    return {
      dispositivoId: no.dispositivo.id,
      nome: rotulo || rotuloTipo(no.dispositivo.tipo, 1),
      referencia,
      texto,
      textoGravado:
        texto === undefined || trechos === undefined
          ? undefined
          : trechos.map((t) => t.texto).join(''),
    };
  }

  // O "+" da casca (D-D24): no Leitor, "Registrar erro" e "Cartão deste trecho" agem no dispositivo que está
  // no alto da tela. O alvo é medido quando o painel abre (ou a tecla E é apertada) e levado até a ação, então
  // o que o apoio diz ("Ligado ao Art. 112") é o que a ação usa, mesmo que a página role com o painel aberto.
  // O cartão sai uma vez por dispositivo nesta visita: tocar de novo no mesmo artigo não duplica.
  const cartoesCriados = useRef(new Set<string>());
  async function criarCartaoDe(alvo: AlvoDasAcoes) {
    if (cartoesCriados.current.has(alvo.dispositivoId)) return;
    cartoesCriados.current.add(alvo.dispositivoId);
    let frase: string;
    try {
      await criarCartaoDoTrecho(repo, alvo);
      frase = `Cartão criado: ${alvo.referencia}. Primeira revisão amanhã.`;
    } catch {
      cartoesCriados.current.delete(alvo.dispositivoId);
      frase = 'Não foi possível criar o cartão. Tente de novo; nada foi perdido.';
    }
    if (!vivo.current) return;
    setAvisoRapido(frase);
    setAnuncio(frase);
  }
  useItensDoMais(() => {
    const alvo = alvoDoAlto();
    if (!alvo) return [];
    const feito = cartoesCriados.current.has(alvo.dispositivoId);
    const semTexto = alvo.texto === undefined;
    return [
      {
        id: 'registrar-erro',
        nome: 'Registrar erro',
        apoio: `Ligado ao ${alvo.nome}`,
        atalho: 'E',
        aoEscolher: () => {
          setAlvoDasAcoes({ ...alvo, comecarRegistrando: true });
        },
      },
      {
        id: 'cartao-do-trecho',
        nome: 'Cartão deste trecho',
        apoio: feito
          ? `Já criado: ${alvo.nome}`
          : semTexto
            ? 'Role até um artigo'
            : `Do ${alvo.nome}`,
        indisponivel: feito || semTexto,
        aoEscolher: () => {
          void criarCartaoDe(alvo);
        },
      },
    ];
  });
  const [falhaDoFiltro, setFalhaDoFiltro] = useState<string | undefined>(undefined);
  const blocos = useMemo(() => blocosDaNorma(nos), [nos]);
  function trocarFiltro(novo: FiltroAplicado | undefined) {
    if (novo === undefined && filtro === undefined) return;
    const id = noDoAlto();
    irDepois.current = (id === undefined ? undefined : aberta.indiceDe.get(id)) ?? 0;
    setFiltro(novo);
  }
  async function aplicarCriterio(
    criterio: CriterioDoFiltro,
    descricaoDoTrecho?: string,
    blocoIndice?: number,
  ): Promise<string | undefined> {
    let comErros: ReadonlySet<string> = new Set();
    if (criterio.tipo === 'com_erros') {
      try {
        comErros = await dispositivosComErro(repo, aberta.indiceDe);
      } catch {
        return 'Não foi possível ler os erros. Tente de novo.';
      }
      if (!vivo.current) return undefined;
    }
    const resultado = aplicarFiltro(nos, aberta.indiceDe, criterio, {
      estrelas: estrelas.estados,
      marcados: new Set(marcacoes.porDispositivo.keys()),
      comErros,
    });
    let quantos = 0;
    for (const i of resultado.casados) if (nos[i]?.dispositivo.tipo !== 'nome') quantos++;
    const descricao = nomeDoCriterio(criterio, descricaoDoTrecho);
    trocarFiltro({ criterio, descricao, ...resultado, quantos, blocoIndice });
    setFalhaDoFiltro(undefined);
    setFiltroAberto(false);
    setAnuncio(
      quantos === 0
        ? `Nenhum dispositivo ${descricao}.`
        : `Mostrando só: ${descricao}, ${String(quantos)} ${quantos === 1 ? 'dispositivo' : 'dispositivos'}.`,
    );
    return undefined;
  }
  function mostrarTudo() {
    trocarFiltro(undefined);
    setFalhaDoFiltro(undefined);
    setFiltroAberto(false);
    setAnuncio('Mostrando a norma toda.');
  }
  function atualizarFiltro() {
    if (!filtro) return;
    const { criterio, descricao, blocoIndice } = filtro;
    void aplicarCriterio(
      criterio,
      criterio.tipo === 'trecho' ? descricao : undefined,
      blocoIndice,
    ).then((falha) => {
      if (falha) setFalhaDoFiltro(falha);
    });
  }

  const alternar = useCallback((id: string) => {
    setAbertos((antes) => {
      const depois = new Set(antes);
      if (!depois.delete(id)) depois.add(id);
      return depois;
    });
  }, []);

  function mudarTamanho(passo: number) {
    const novo = Math.min(TAMANHO_MAXIMO, Math.max(TAMANHO_MINIMO, tamanho + passo));
    if (novo === tamanho) return;
    // No começo da norma não há o que segurar: a página fica onde está, com a barra à vista. Em toques seguidos
    // a lista ainda está assentando do toque anterior, e o alto da tela é o dispositivo que ele segurou.
    const agora = performance.now();
    const seguro = noAltoNaTroca.current;
    if (window.scrollY <= 0) noAltoNaTroca.current = undefined;
    else if (seguro && agora < seguro.ate) seguro.ate = agora + SEGURA_O_ALTO;
    else {
      const indice = aberta.indiceDe.get(noDoAlto() ?? '');
      noAltoNaTroca.current =
        indice === undefined ? undefined : { indice, ate: agora + SEGURA_O_ALTO };
    }
    setPedido(novo);
    // Se não gravar, volta ao que está gravado.
    alterarPreferencias(repo, { tamanhoFonte: novo }).catch(() => {
      setPedido(null);
    });
  }

  function mudarRegua(nova: ReguaDeFoco) {
    setReguaPedida(nova);
    // Se não gravar, volta ao que está gravado.
    alterarPreferencias(repo, { reguaDeFoco: nova }).catch(() => {
      setReguaPedida(null);
    });
  }

  function alternarDestaques() {
    // O foco nas palavras de destaque acende os destaques por conta própria: a preferência dos destaques não muda
    // por baixo dele (antes gravava "desligado" com a tela mostrando ligado).
    if (reguaDeFoco === 'palavras') return;
    const novo = !destacar;
    setDestaquePedido(novo);
    // Se não gravar, volta ao que está gravado.
    alterarPreferencias(repo, { destacarCondicionantesEPrazos: novo }).catch(() => {
      setDestaquePedido(null);
    });
  }

  // O que a lista e o cartão desenham de uma linha: o dispositivo e a marca do "lido até". Do começo
  // da norma até o "lido até" (inclusive) a linha é lida (`data-lido`): na lista, vai sobre a faixa
  // da folha; o cartão não usa a faixa.
  function propriedadesDaLinha(linha: LinhaDoLeitor) {
    const dispositivo = nos[linha.indice]?.dispositivo;
    const id = dispositivo?.id ?? '';
    const estado = dispositivo && estrelavel(dispositivo) ? estrelas.estados.get(id) : undefined;
    return {
      className: id === achadoId ? 'linha-leitor achado-da-busca' : 'linha-leitor',
      'data-lido': indiceLidoAte !== undefined && linha.indice <= indiceLidoAte ? '' : undefined,
      'data-estrelada': estado?.estrelado ? '' : undefined,
      'data-contexto': filtro && !filtro.casados.has(linha.indice) ? '' : undefined,
      'data-linha-id': id === '' ? undefined : id,
      'data-estrela-origem': estado?.origem,
      'data-regua': reguaLigada && id !== '' && id === linhaAtivaId ? '' : undefined,
    };
  }
  function conteudoDaLinha(linha: LinhaDoLeitor) {
    const dispositivo = nos[linha.indice]?.dispositivo;
    const id = dispositivo?.id ?? '';
    const estado = dispositivo && estrelavel(dispositivo) ? estrelas.estados.get(id) : undefined;
    return (
      <>
        <Dispositivo
          aberta={aberta}
          linha={linha}
          item={textos.get(linha.indice)}
          nome={linha.indiceNome === undefined ? undefined : textos.get(linha.indiceNome)}
          expandido={abertos.has(id)}
          alternar={alternar}
          destacar={destacar}
          marcacoes={marcacoes.porDispositivo.get(id)}
          escolhidaId={escolhidaId}
          resolverRemissoes={resolverRemissoes}
          estrela={
            estado &&
            mostrarBotaoDaEstrela(estado, id === linhaAtivaId) && (
              <BotaoDaEstrela
                alvoId={id}
                alvo={referenciaDoDispositivo(id)}
                estado={estado}
                nomeDaOrigem={estado.deId ? referenciaDoDispositivo(estado.deId) : ''}
              />
            )
          }
        />
        {id === lidoAte && <p className="marca-lido-ate">Lido até aqui</p>}
      </>
    );
  }
  // O toque no texto (estrela, grifo, marcador de nota) e o teclado nos grifos: um ouvinte só, na
  // lista ou no cartão.
  function ativarLinha(e: { target: EventTarget }) {
    if (!(e.target instanceof Element)) return;
    const id = e.target.closest<HTMLElement>('.linha-leitor')?.dataset.linhaId;
    if (id) setLinhaAtivaId(id);
  }

  function aoClicarNaLista(e: ReactMouseEvent) {
    const estrela =
      e.target instanceof Element ? e.target.closest<HTMLElement>('[data-estrela-de]') : null;
    if (estrela?.dataset.estrelaDe) {
      alternarEstrelaDe(estrela.dataset.estrelaDe);
      return;
    }
    if (!escolherNoTexto(e.target, false) && escolhidaId !== undefined) {
      setEscolhidaId(undefined);
    }
  }
  function aoTeclarNaLista(e: ReactKeyboardEvent) {
    if ((e.key === 'Enter' || e.key === ' ') && escolherNoTexto(e.target, true)) {
      e.preventDefault();
    }
  }

  // Artigo por artigo (11.8). O vizinho é só uma espiada: as primeiras linhas, esmaecidas e sem
  // interação (`inert`: nem foco, nem seleção, nem leitor de tela), no tom atenuado das cores.
  const rotuloDoCartao = ordem === undefined ? '' : nomeDaUnidade(ordem);
  const contextoDoCartao = useMemo(() => {
    const primeira = ordem === undefined ? undefined : linhas[unidades[ordem] ?? -1];
    if (!primeira) return '';
    return blocosAcima(nos, aberta.indiceDe, primeira.indice)
      .map((i) => {
        const rotulo = nos[i]?.dispositivo.rotulo ?? '';
        const nome = nos[i + 1]?.dispositivo.tipo === 'nome' ? textoDe(textos.get(i + 1)) : '';
        return [rotulo, nome].filter(Boolean).join(' ');
      })
      .filter(Boolean)
      .join(' › ');
  }, [ordem, linhas, unidades, nos, aberta.indiceDe, textos]);
  // Rodapé do cartão (11.9): os dispositivos que o artigo cita, sem repetir, na ordem do texto.
  const remissoesDoCartao = useMemo(() => {
    if (ordem === undefined) return [];
    const vistos = new Set<number>();
    const lista: { alvo: number; origem: number }[] = [];
    for (const linha of linhas.slice(unidades[ordem], fimDaUnidade(linhas, unidades, ordem))) {
      const dispositivo = nos[linha.indice]?.dispositivo;
      const trechos = textos.get(linha.indice)?.texto?.trechos;
      if (!dispositivo || !trechos || dispositivo.status === 'eficacia_cessada') continue;
      if (dispositivo.status === 'revogado' || dispositivo.status === 'vetado') continue;
      for (const r of resolverRemissoes(trechos, dispositivo.endereco)) {
        if (vistos.has(r.alvo)) continue;
        vistos.add(r.alvo);
        lista.push({ alvo: r.alvo, origem: linha.indice });
      }
    }
    return lista;
  }, [ordem, linhas, unidades, nos, textos, resolverRemissoes]);
  function vizinho(o: number, lado: 'anterior' | 'seguinte') {
    const inicio = unidades[o];
    if (inicio === undefined) return null;
    const fim = Math.min(fimDaUnidade(linhas, unidades, o), inicio + LINHAS_DO_VIZINHO);
    return (
      <div className={`vizinho vizinho-${lado}`} inert>
        {linhas.slice(inicio, fim).map((linha) => (
          <div key={linha.indice} className="linha-leitor">
            <Dispositivo
              aberta={aberta}
              linha={linha}
              item={textos.get(linha.indice)}
              nome={linha.indiceNome === undefined ? undefined : textos.get(linha.indiceNome)}
              expandido={false}
              alternar={alternar}
              destacar={false}
              marcacoes={undefined}
              escolhidaId={undefined}
              estrela={undefined}
            />
          </div>
        ))}
      </div>
    );
  }
  // Deslizar de lado vira o artigo (celular), mas nunca com um trecho selecionado: o toque que
  // arrasta a alça da seleção do grifo é da seleção.
  const toqueInicial = useRef<{ x: number; y: number } | null>(null);
  function comecouODeslize(e: ReactTouchEvent) {
    const toque = e.touches[0];
    toqueInicial.current =
      toque && e.touches.length === 1 ? { x: toque.clientX, y: toque.clientY } : null;
  }
  function terminouODeslize(e: ReactTouchEvent) {
    const inicio = toqueInicial.current;
    toqueInicial.current = null;
    const toque = e.changedTouches[0];
    if (!inicio || !toque || document.getSelection()?.isCollapsed === false) return;
    const dx = toque.clientX - inicio.x;
    const dy = toque.clientY - inicio.y;
    if (Math.abs(dx) < DESLIZE_MINIMO || Math.abs(dx) < 2 * Math.abs(dy)) return;
    (dx < 0 ? irAoProximo : irAoAnterior).current();
  }

  // No modo foco, só o texto e o grupo fixo do canto ("Sair do foco" e "Lido até aqui"); a barra
  // do leitor (tamanho do texto, destaques), a legenda e a referência do "lido até" ficam fora.
  // O título continua como cabeçalho da página, só para o leitor de tela.
  return (
    <div
      ref={caixaDoLeitor}
      className={`${modoFoco ? 'leitor em-foco' : 'leitor'}${porArtigo ? ' por-artigo' : ''}`}
      data-regua-foco={reguaDeFoco === 'desligada' ? undefined : reguaDeFoco}
      // A estrutura da norma e o trilho de ferramentas se alinham pelo fim do cabeçalho preso.
      style={{ '--barra-fixa': `${String(barraFixa)}px` } as CSSProperties}
    >
      {!porArtigo && <FioDaRolagem />}
      {modoFoco ? (
        <h1 className="visualmente-oculto">{norma.tituloCurto}</h1>
      ) : (
        <>
          <BarraDoLeitor
            titulo={norma.tituloCurto}
            abrirAjustes={() => {
              setAjustesAbertos(true);
            }}
          />
        </>
      )}
      {(!modoFoco || porArtigo) && abrirSumario && (
        <TrilhaDaNorma
          nos={nos}
          estrutura={estrutura}
          noDaLeitura={noDaLeitura}
          abrirSumario={abrirSumario}
          chave={porArtigo ? ordem : undefined}
        />
      )}
      {!modoFoco && (
        <p className="procedencia">{procedenciaDaVersao(norma, aberta.versao).join(' · ')}</p>
      )}
      {!modoFoco && <ChamadaDoMapa norma={norma} nos={aberta.nos} />}
      {!modoFoco && avisoDaCorrecao}
      {!modoFoco && <PendenciasDaNorma normaId={norma.id} />}
      {!modoFoco && destacar && <LegendaDestaques curta />}
      {!modoFoco && referenciaLidoAte && (
        <p className="lido-ate">
          <span>
            Lido até <strong>{referenciaLidoAte}</strong>
          </span>
          <button type="button" className="botao-texto na-margem" onClick={irAoLidoAte}>
            Ir ao lido até
          </button>
        </p>
      )}
      {filtro && (
        <div className="filtro-ativo">
          {linhas.length > 0 ? (
            !modoFoco && (
              <p>
                <span>
                  Mostrando só: <strong>{filtro.descricao}</strong> (
                  {filtro.quantos.toLocaleString('pt-BR')}{' '}
                  {filtro.quantos === 1 ? 'dispositivo' : 'dispositivos'}), com o que está acima
                  deles.
                </span>
                {filtro.criterio.tipo !== 'trecho' && (
                  <button type="button" className="discreto" onClick={atualizarFiltro}>
                    Atualizar
                  </button>
                )}
                <button type="button" className="discreto" onClick={mostrarTudo}>
                  Mostrar tudo
                </button>
              </p>
            )
          ) : (
            <div role="status" className="aviso">
              <p>{semResultado(filtro.criterio)}</p>
              <div className="linha-acoes">
                <button type="button" onClick={mostrarTudo}>
                  Mostrar tudo
                </button>
                <button type="button" onClick={atualizarFiltro}>
                  Atualizar
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {falhaDoFiltro && (
        <p role="alert" className="aviso falha">
          {falhaDoFiltro}
        </p>
      )}
      {falhou && (
        <div role="alert" className="aviso falha">
          <p>Não foi possível carregar parte do texto.</p>
          <button type="button" onClick={tentarDeNovo}>
            Tentar de novo
          </button>
        </div>
      )}
      {estrelas.falha && (
        <p role="alert" className="aviso falha">
          {estrelas.falha} Se continuar, feche as outras abas do Arretado.
        </p>
      )}
      {marcacoes.falha && (
        <p role="alert" className="aviso falha">
          {marcacoes.falha} Se continuar, feche as outras abas do Arretado.
        </p>
      )}
      {(falhaAoGravar || falhaAoMarcar) && (
        <p role="alert" className="aviso falha">
          {falhaAoMarcar
            ? 'Não foi possível marcar o "lido até".'
            : 'Não foi possível guardar a posição da leitura.'}{' '}
          Se continuar, feche as outras abas do Arretado.
        </p>
      )}
      <div className="leitor-corpo" data-com-estrutura={comEstrutura ? '' : undefined}>
        {comEstrutura && (
          <EstruturaDaNorma
            nos={nos}
            estrutura={estrutura}
            textos={textos}
            pedir={pedir}
            lidoAte={indiceLidoAte}
            noDaLeitura={noDaLeitura}
            voltando={voltando}
            ir={irAoBloco}
          />
        )}
        {porArtigo ? (
          <div
            key="artigo"
            ref={definirLista}
            className={preferencias?.espiadaDosVizinhos ? 'area-artigo com-espiada' : 'area-artigo'}
            onClick={aoClicarNaLista}
            onKeyDown={aoTeclarNaLista}
            onPointerOver={ativarLinha}
            onFocus={ativarLinha}
            onTouchStart={comecouODeslize}
            onTouchEnd={terminouODeslize}
          >
            {ordem === undefined ? (
              <div role="status" className="aviso">
                <p>Nenhum artigo para ler por aqui.</p>
                <p className="dica">
                  {filtro
                    ? 'O filtro deixou só títulos e capítulos. Mude o filtro ou volte ao texto corrido.'
                    : 'Esta norma não tem artigos. Volte ao texto corrido.'}
                </p>
              </div>
            ) : (
              <>
                {vizinho(ordem - 1, 'anterior')}
                {/* O contorno de evidência (D-D13) mora neste envoltório, que só existe de fato no Modo
                    foco (fora dele é `display: contents`) e não é recriado ao trocar de artigo: a luz
                    acende uma vez. O cartão rola por dentro e cortaria o halo. */}
                <div className="evidencia-foco">
                  <section
                    ref={cartao}
                    className="cartao-artigo"
                    aria-label={`${rotuloDoCartao}, ${String(ordem + 1)} de ${String(unidades.length)}`}
                    tabIndex={0}
                  >
                    {contextoDoCartao && <p className="contexto-artigo">{contextoDoCartao}</p>}
                    {linhas
                      .slice(unidades[ordem], fimDaUnidade(linhas, unidades, ordem))
                      .map((linha) => (
                        <div key={linha.indice} {...propriedadesDaLinha(linha)}>
                          {conteudoDaLinha(linha)}
                        </div>
                      ))}
                    {remissoesDoCartao.length > 0 && (
                      <div className="remissoes-do-artigo">
                        <h3>Remissões deste artigo</h3>
                        <ul>
                          {remissoesDoCartao.map(({ alvo, origem }) => (
                            <li key={alvo}>
                              <button
                                type="button"
                                onClick={() => {
                                  setDadosDaPrevia(undefined);
                                  setPrevia({ origem, alvo });
                                }}
                              >
                                {referenciaDaBusca(alvo)}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </section>
                </div>
                <SetasDoCartao
                  anterior={() => {
                    irAoAnterior.current();
                  }}
                  proximo={() => {
                    irAoProximo.current();
                  }}
                  noPrimeiro={
                    noMapa && vezNoMapa >= 0 ? anteriorNoMapa() === undefined : ordem <= 0
                  }
                  noUltimo={ordem + 1 >= unidades.length && !fimDoTrecho}
                >
                  <BarraFina valor={ordem + 1} max={unidades.length} rotulo={rotuloDoCartao} />
                </SetasDoCartao>
                {roteiro && !noMapa && (
                  <p className="seguindo-mapa">
                    <span>Esta norma tem mapa.</span>
                    <button type="button" className="discreto" onClick={seguirOMapaAgora}>
                      Seguir o mapa
                    </button>
                  </p>
                )}
                {roteiro && noMapa && (
                  <p className="seguindo-mapa">
                    <span>
                      {vezNoMapa >= 0 && roteiro.trechos[vezNoMapa]
                        ? `Seguindo o mapa: ${rotuloDoTrecho(roteiro.quadrados, roteiro.trechos[vezNoMapa])}, trecho ${String(vezNoMapa + 1)} de ${String(roteiro.trechos.length)}.${fimDoTrecho ? ` ${avisoDoFimDoTrecho()}` : ''}`
                        : 'Fora do roteiro do mapa.'}
                    </span>
                    <button
                      type="button"
                      className="discreto"
                      onClick={() => {
                        pararDeSeguirOMapa();
                        // A linha sai com o botão: o foco vai ao cartão, não ao começo da página.
                        cartao.current?.focus({ preventScroll: true });
                      }}
                    >
                      Parar
                    </button>
                  </p>
                )}
                {vizinho(ordem + 1, 'seguinte')}
              </>
            )}
          </div>
        ) : (
          <div
            key="lista"
            ref={definirLista}
            className={voltando ? 'lista-leitor voltando' : 'lista-leitor'}
            aria-busy={voltando}
            style={{ height: virtualizador.getTotalSize() }}
            onClick={aoClicarNaLista}
            onKeyDown={aoTeclarNaLista}
            onPointerOver={ativarLinha}
            onFocus={ativarLinha}
          >
            {visiveis.map((virtual) => {
              const linha = linhas[virtual.index];
              if (!linha) return null;
              return (
                <div
                  key={virtual.key}
                  data-index={virtual.index}
                  ref={virtualizador.measureElement}
                  {...propriedadesDaLinha(linha)}
                  style={{ transform: `translateY(${String(virtual.start - margem)}px)` }}
                >
                  {retomou === true && virtual.index === linhaDaFita && <MarcadorDePagina />}
                  {conteudoDaLinha(linha)}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {/* Fixo no canto (a partir de 1200 px, no trilho da margem da direita), acompanha a rolagem; no
          modo foco, semitransparente. O mesmo botão entra e sai (o foco do teclado fica nele). */}
      <div
        ref={barraDoLeitor}
        className={
          selecao && yDasAcoes !== undefined ? 'acoes-leitor sobre-selecao' : 'acoes-leitor'
        }
        style={
          selecao && yDasAcoes !== undefined
            ? { top: `${String(yDasAcoes)}px`, bottom: 'auto' }
            : undefined
        }
        onPointerDownCapture={() => {
          tocouNasAcoes.current = performance.now();
        }}
        // No desktop, o clique no botão não tira a seleção nem o foco do texto.
        onMouseDown={(e) => {
          if (selecao && e.target instanceof Element && e.target.closest('button')) {
            e.preventDefault();
          }
        }}
      >
        {selecao ? (
          <AcoesDaSelecao
            cortadaEm={selecao.cortada ? referenciaDoDispositivo(selecao.dispositivoId) : undefined}
            grifar={grifarSelecao}
            anotar={anotarSelecao}
            enviarAsFrases={enviarSelecaoAsFrases}
            cancelar={() => {
              limparSelecao();
              setAnuncio('');
            }}
          />
        ) : escolhida?.tipo === 'grifo' ? (
          <AcoesDoGrifo
            cor={escolhida.cor ?? 1}
            mudar={(cor) => {
              void marcacoes.mudarCor(escolhida.id, cor).then((deu) => {
                if (deu) setAnuncio(`Grifo na cor ${String(cor)}.`);
              });
            }}
            anotar={() => {
              anotarGrifo(escolhida);
            }}
            cartaoDosGrifos={() => {
              cartaoDosGrifosDe(escolhida);
            }}
            tirar={() => {
              setEscolhidaId(undefined);
              void marcacoes.remover(escolhida.id).then((deu) => {
                if (deu) setAnuncio('Grifo tirado.');
              });
            }}
            fechar={() => {
              setEscolhidaId(undefined);
            }}
          />
        ) : (
          <>
            {avisoRapido && (
              // Visível por um instante; quem anuncia é o `role="status"` abaixo.
              <p className="aviso-da-estrela" aria-hidden="true">
                <span>{avisoRapido}</span>
              </p>
            )}
            {modoFoco ? (
              <>
                {origemDoVoltar !== undefined && (
                  <button type="button" className="voltar-da-remissao" onClick={voltarDaRemissao}>
                    <Icone nome="voltar" />
                    Voltar a {referenciaDaBusca(origemDoVoltar)}
                  </button>
                )}
                <BandejaDoFoco
                  lente={porArtigo ? 'cartao' : 'corrido'}
                  trocarLente={trocarLente}
                  podeCartao={unidades.length > 0}
                  anterior={() => {
                    irAoAnterior.current();
                  }}
                  proximo={() => {
                    irAoProximo.current();
                  }}
                  noPrimeiro={ordem === undefined || ordem <= 0}
                  noUltimo={ordem === undefined || (ordem + 1 >= unidades.length && !fimDoTrecho)}
                  buscar={abrirBusca}
                  filtrar={() => {
                    setFiltroAberto(true);
                  }}
                  filtro={filtro?.descricao}
                  acoes={abrirAcoes}
                  sumario={abrirSumario}
                  ajustes={() => {
                    setAjustesAbertos(true);
                  }}
                  estrelar={() => {
                    if (!estrelarAtivaAgora.current()) {
                      setAnuncio('Toque num dispositivo para estrelar.');
                    }
                  }}
                  lidoAteAqui={marcarAqui}
                  sair={alternarFoco}
                  ocupada={
                    buscaAberta ||
                    filtroAberto ||
                    ajustesAbertos ||
                    sumarioAberto ||
                    alvoDasAcoes !== undefined ||
                    notaAberta !== undefined ||
                    previa !== undefined
                  }
                  botaoRef={botaoDoFoco}
                />
              </>
            ) : (
              <AcoesDaLeitura
                modoFoco={modoFoco}
                botaoDoFoco={botaoDoFoco}
                lenteDoFoco={lenteDoFoco}
                abrirBusca={abrirBusca}
                abrirFiltro={() => {
                  setFiltroAberto(true);
                }}
                abrirAcoes={abrirAcoes}
                abrirAjustes={() => {
                  setAjustesAbertos(true);
                }}
                abrirSumario={abrirSumario}
                filtro={filtro?.descricao}
                alternarFoco={alternarFoco}
                marcarAqui={marcarAqui}
                voltarDaRemissao={
                  origemDoVoltar === undefined
                    ? undefined
                    : { para: referenciaDaBusca(origemDoVoltar), voltar: voltarDaRemissao }
                }
              />
            )}
          </>
        )}
        <p role="status" className="visualmente-oculto">
          {anuncio}
        </p>
      </div>
      <AjustesDeLeitura
        aberto={ajustesAbertos}
        aoFechar={() => {
          setAjustesAbertos(false);
        }}
        tamanho={tamanho}
        mudarTamanho={mudarTamanho}
        destacar={destacar}
        alternarDestaques={alternarDestaques}
        regua={reguaDeFoco}
        mudarRegua={mudarRegua}
      />
      <SumarioDaNorma
        aberto={sumarioAberto}
        aoFechar={() => {
          setSumarioAberto(false);
        }}
        repo={repo}
        aberta={aberta}
        estrutura={estrutura}
        lidoAte={indiceLidoAte}
        noDaLeitura={noDaLeitura}
        ir={(indice) => {
          setSumarioAberto(false);
          irAoBloco(indice);
        }}
      />
      <DialogoEnviarAsFrases
        aberto={fraseAberta !== undefined}
        trecho={fraseAberta?.texto ?? ''}
        ocultosIniciais={fraseAberta?.ocultos}
        enviar={async (texto, ocultos, separados) => {
          if (!fraseAberta) return false;
          const { trecho, texto: citado } = fraseAberta;
          try {
            const frase = await criarFraseDeTrecho(repo, {
              texto,
              trecho: {
                dispositivoId: trecho.dispositivoId,
                versaoId: aberta.versao.id,
                texto: citado,
                inicio: trecho.inicio,
                fim: trecho.fim,
              },
            });
            if (ocultos.length > 0) await criarCartoesDeLacuna(repo, frase.id, ocultos, separados);
          } catch {
            return false;
          }
          setAnuncio('Enviado às frases.');
          return true;
        }}
        fechar={() => {
          setFraseAberta(undefined);
        }}
      />
      <DialogoDaNota
        aberto={notaAberta !== undefined && ('trecho' in notaAberta || notaDoDialogo !== undefined)}
        trecho={
          notaAberta && 'trecho' in notaAberta
            ? notaAberta.texto
            : (notaDoDialogo?.ancora.texto ?? '')
        }
        nota={notaDoDialogo?.nota}
        guardar={async (texto) => {
          if (!notaAberta) return false;
          if ('trecho' in notaAberta) {
            const deu = await marcacoes.anotar(trechoDe(notaAberta.trecho), texto);
            if (deu) setAnuncio('Nota guardada.');
            return deu;
          }
          const deu = await marcacoes.editarNota(notaAberta.id, texto);
          if (deu) setAnuncio('Nota guardada.');
          return deu;
        }}
        tirar={async () => {
          if (!notaAberta || !('id' in notaAberta)) return false;
          const deu = await marcacoes.remover(notaAberta.id);
          if (deu) setAnuncio('Nota tirada.');
          return deu;
        }}
        fechar={() => {
          setNotaAberta(undefined);
        }}
      />
      <AcoesDoDispositivo
        alvo={alvoDasAcoes}
        estrela={estrelaDasAcoes}
        normaComEnderecoOficial={norma.urlOficial ? norma.id : undefined}
        correcao={{
          normaId: norma.id,
          versaoId: aberta.versao.id,
          aoCorrigir: (resultado, dispositivoId) => {
            setAlvoDasAcoes(undefined);
            aoCorrigir(resultado, dispositivoId);
          },
        }}
        aoFechar={() => {
          setAlvoDasAcoes(undefined);
        }}
        aoRegistrar={(alvo) => {
          const frase = `Erro registrado, ligado ao ${alvo.referencia}.`;
          setAvisoRapido(frase);
          setAnuncio(frase);
        }}
      />
      <FiltroDaNorma
        aberto={filtroAberto}
        aoFechar={() => {
          setFiltroAberto(false);
        }}
        atual={filtro && { criterio: filtro.criterio, blocoIndice: filtro.blocoIndice }}
        blocos={blocos}
        indiceDoEndereco={indiceDoEndereco}
        referencia={referenciaDaBusca}
        aplicar={aplicarCriterio}
        mostrarTudo={mostrarTudo}
      />
      <PreviaDaRemissao
        aberta={previa !== undefined}
        titulo={previa === undefined ? '' : referenciaDaBusca(previa.alvo)}
        dados={dadosDaPrevia}
        irPara={irParaRemissao}
        aoFechar={() => {
          setPrevia(undefined);
        }}
      />
      <BuscaNaNorma
        aberto={buscaAberta}
        aoFechar={() => {
          setBuscaAberta(false);
        }}
        consulta={consulta}
        mudarConsulta={setConsulta}
        textos={textosDaBusca ?? { estado: 'carregando' }}
        tentarDeNovo={lerTextosDaBusca}
        indiceDoEndereco={indiceDoEndereco}
        referencia={referenciaDaBusca}
        irPara={irParaAchado}
      />
    </div>
  );
}

/**
 * O grupo fixo sem marcação em curso (D-D24): buscar, modo foco e o "⋯" (filtrar e as ações do
 * dispositivo), mais o "lido até". É o mesmo em toda largura: criar (registrar erro, cartão) é com o "+" da
 * casca, e o "⋯" é para ler e organizar, como o do modo foco.
 */
function AcoesDaLeitura({
  modoFoco,
  botaoDoFoco,
  lenteDoFoco,
  abrirBusca,
  abrirFiltro,
  abrirAcoes,
  abrirAjustes,
  abrirSumario,
  filtro,
  alternarFoco,
  marcarAqui,
  voltarDaRemissao,
}: {
  modoFoco: boolean;
  botaoDoFoco: RefObject<HTMLButtonElement | null>;
  lenteDoFoco: string;
  abrirBusca: () => void;
  abrirFiltro: () => void;
  abrirAcoes: () => void;
  abrirAjustes: () => void;
  abrirSumario: (() => void) | undefined;
  /** A frase do filtro ligado ("estrelados"), se há um. */
  filtro: string | undefined;
  alternarFoco: () => void;
  /** Artigo por artigo (11.8): o botão troca entre o cartão de um artigo e o texto corrido. */
  marcarAqui: () => void;
  /** Depois de "ir para" uma remissão (11.9): de onde se veio, e a volta. */
  voltarDaRemissao: { para: string; voltar: () => void } | undefined;
}) {
  return (
    <>
      {voltarDaRemissao && (
        <button
          type="button"
          className="voltar-da-remissao"
          title={`Voltar a ${voltarDaRemissao.para}`}
          onClick={voltarDaRemissao.voltar}
        >
          <Icone nome="voltar" />
          Voltar a {voltarDaRemissao.para}
        </button>
      )}
      <div role="group" aria-label="Ferramentas da leitura" className="dock-do-leitor">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-keyshortcuts={TECLA_DA_BUSCA}
          title={`Buscar na norma, por texto ou endereço (atalho: ${TECLA_DA_BUSCA})`}
          onClick={abrirBusca}
        >
          Buscar
        </button>
        <button
          ref={botaoDoFoco}
          type="button"
          aria-keyshortcuts={modoFoco ? 'F Escape' : 'F'}
          data-lente={lenteDoFoco}
          title={modoFoco ? 'Sair do modo foco (atalho: F ou Esc)' : 'Modo foco (atalho: F)'}
          onClick={alternarFoco}
        >
          {modoFoco ? 'Sair do foco' : 'Modo foco'}
        </button>
        <MaisDoLeitor
          filtro={filtro}
          abrirFiltro={abrirFiltro}
          abrirAcoes={abrirAcoes}
          abrirAjustes={abrirAjustes}
          abrirSumario={abrirSumario}
        />
      </div>
      <button type="button" className="principal" onClick={marcarAqui}>
        Lido até aqui
      </button>
    </>
  );
}

/**
 * Acima de tantos caracteres o título não cabe em duas linhas ao lado do "Biblioteca" no celular:
 * ele desce para uma linha inteira (`.titulo-longo`, estilos.css). O nome oficial das normas do
 * acervo quase sempre passa disso; o nome curto que a pessoa dá ao importar, quase nunca.
 */
const TITULO_LONGO = 30;

/**
 * A barra do leitor (fora do modo foco): voltar, o título e o "Aa", que abre os ajustes de leitura. O tamanho do
 * texto, os destaques e o foco na frase moram na folha (`AjustesDeLeitura`), não soltos aqui.
 */
function BarraDoLeitor({ titulo, abrirAjustes }: { titulo: string; abrirAjustes: () => void }) {
  return (
    <div className="barra-leitor">
      <Voltar para={deOndeVeio()}>Voltar</Voltar>
      <h1 className={titulo.length > TITULO_LONGO ? 'titulo-longo' : undefined}>{titulo}</h1>
      <button
        type="button"
        className="abrir-ajustes"
        aria-haspopup="dialog"
        aria-label="Aa, ajustes de leitura"
        title="Ajustes de leitura: tamanho do texto, destaques e foco na frase"
        onClick={abrirAjustes}
      >
        Aa
      </button>
    </div>
  );
}

/** Os tipos que são blocos da norma (o filtro por bloco da 11.3 lista estes). */
const TIPOS_DE_BLOCO: ReadonlySet<TipoDispositivo> = new Set([
  'parte',
  'livro',
  'titulo',
  'capitulo',
  'secao',
  'subsecao',
  'bloco',
]);

/** Os blocos com rótulo, com o caminho até eles ("TÍTULO II › CAPÍTULO I"): o capítulo se repete. */
function blocosDaNorma(nos: NormaAberta['nos']): OpcaoDeBloco[] {
  const caminho: string[] = [];
  const blocos: OpcaoDeBloco[] = [];
  nos.forEach(({ dispositivo, nivel }, indice) => {
    caminho.length = Math.min(caminho.length, nivel);
    if (!TIPOS_DE_BLOCO.has(dispositivo.tipo) || !dispositivo.rotulo) return;
    caminho[nivel] = dispositivo.rotulo;
    blocos.push({ indice, nivel, rotulo: caminho.filter(Boolean).join(' › ') });
  });
  return blocos;
}

/** O que a tela diz quando o filtro não acha nada, e o que fazer. */
function semResultado(criterio: CriterioDoFiltro): string {
  switch (criterio.tipo) {
    case 'estrelados':
      return 'Nenhum dispositivo estrelado nesta norma. Estrele um artigo ou um bloco inteiro pela estrela ao lado dele.';
    case 'marcados':
      return 'Nenhum grifo nem nota nesta norma. Selecione um trecho do texto para grifar ou anotar.';
    case 'com_erros':
      return 'Nenhum erro vinculado a dispositivos desta norma.';
    case 'trecho':
      return 'Nenhum dispositivo neste trecho.';
  }
}

function tipoDaLinha(nos: NormaAberta['nos'], linhas: LinhaDoLeitor[], i: number) {
  return nos[linhas[i]?.indice ?? 0]?.dispositivo.tipo ?? 'paragrafo';
}

/** O aviso da prévia de uma remissão para o dispositivo que não vale como o texto corrido. */
const AVISO_DE_STATUS: Partial<Record<DispositivoDoModelo['status'], string>> = {
  revogado: 'Este dispositivo foi revogado.',
  vetado: 'Este dispositivo foi vetado.',
  eficacia_cessada: 'A eficácia deste dispositivo cessou.',
  renumerado: 'Este dispositivo foi renumerado.',
};

/**
 * Os trechos do texto: ênfase, tachado parcial (redação anterior no meio do texto) e link; com
 * `destacar`, também o destaque automático (9.8); com `marcas`, os grifos e os marcadores das
 * notas (11.4). Uma partição só, aninhada sempre na mesma ordem: link, tachado, ênfase, grifo e
 * destaque (por dentro); o marcador da nota vem depois do pedaço onde a nota termina.
 */
// Na rolagem a lista se redesenha a cada quadro; o texto de cada linha só muda quando muda o que ele recebe
// (todas as props são estáveis: os trechos vêm da janela, as marcas e as remissões ficam guardadas por eles).
const TrechosDoTexto = memo(function TrechosDoTexto({
  trechos,
  destacar = false,
  marcas,
  escolhidaId,
  remissoes,
}: {
  trechos: Trechos;
  destacar?: boolean;
  marcas?: MarcasDoTexto;
  escolhidaId?: string;
  remissoes?: readonly RemissaoNoTexto[];
}) {
  const pedacos = pedacosDoTexto(trechos, destacar, marcas, remissoes);
  return pedacos.map(({ trecho, categoria, grifo, notas, remissao }, i) => {
    let conteudo = <>{trecho.texto}</>;
    if (categoria) conteudo = <span className={`destaque destaque-${categoria}`}>{conteudo}</span>;
    if (remissao) {
      conteudo = (
        <span
          className="remissao"
          role="button"
          data-remissao={remissao.alvo}
          // Um ponto de parada do teclado por citação, no primeiro pedaço dela.
          tabIndex={remissao.primeiro ? 0 : undefined}
          title="Citação: toque para ler o dispositivo citado"
        >
          {conteudo}
        </span>
      );
    }
    if (grifo) {
      conteudo = (
        <mark
          className={`grifo grifo-${String(grifo.cor)}${grifo.id === escolhidaId ? ' grifo-escolhido' : ''}`}
          data-marcacao={grifo.id}
          // Um ponto de parada do teclado por grifo, no primeiro pedaço dele.
          tabIndex={grifo.primeiro ? 0 : undefined}
          title="Grifo: toque para trocar a cor, anotar ou tirar"
        >
          {conteudo}
        </mark>
      );
    }
    if (trecho.enfase) conteudo = <em>{conteudo}</em>;
    if (trecho.tachado) conteudo = <del>{conteudo}</del>;
    if (trecho.link) {
      conteudo = (
        <a href={trecho.link} target="_blank" rel="noopener noreferrer">
          {conteudo}
        </a>
      );
    }
    return (
      <Fragment key={i}>
        {conteudo}
        {notas?.map((id) => (
          <button
            key={id}
            type="button"
            className="marcador-nota"
            data-nota={id}
            {...{ [ATRIBUTO_FORA_DO_TEXTO]: '' }}
            aria-label={`Nota: ${marcas?.notas.find((n) => n.id === id)?.rotulo ?? ''}`}
          >
            <Icone nome="nota" />
          </button>
        ))}
      </Fragment>
    );
  });
});

const textoDe = (texto: ItemDaJanela | undefined) =>
  texto?.texto?.trechos.map((t) => t.texto).join('') ?? '';

/** O texto é só "(VETADO)", sem tachado (o tachado fica à mostra, como a redação antiga do anexo). */
const soEsqueletoDoVeto = (trechos: Trechos) =>
  trechos.every((t) => !t.tachado) && SO_VETADO.test(trechos.map((t) => t.texto).join(''));

function Notas({ notas }: { notas: NonNullable<TextoDeDispositivo['notasVigencia']> }) {
  return (
    <ul className="notas-vigencia" aria-label="Notas de vigência">
      {notas.map((nota, i) => (
        <li key={i}>
          {nota.link ? (
            <a href={nota.link} target="_blank" rel="noopener noreferrer">
              {nota.texto}
            </a>
          ) : (
            nota.texto
          )}
        </li>
      ))}
    </ul>
  );
}

type RedacoesAnteriores = NonNullable<TextoDeDispositivo['redacoesAnteriores']>;

/** O texto anterior de cada redação, atenuado; a da heurística ainda não confirmada diz "a confirmar". */
function ListaDeRedacoes({ redacoes }: { redacoes: RedacoesAnteriores }) {
  return (
    <ol className="redacoes-lista" aria-label="Texto anterior">
      {redacoes.map((redacao, i) => (
        <li key={i}>
          <TrechosDoTexto trechos={redacao.trechos} />
          {redacao.nota && <span className="nota-da-redacao"> {redacao.nota}</span>}
          {redacao.origemDeteccao === 'heuristica' && !redacao.confirmada && (
            <span className="nota-da-redacao"> (a confirmar)</span>
          )}
        </li>
      ))}
    </ol>
  );
}

/** Redações anteriores ocultas, com o indicador que as mostra (Parte 2 §10.6, Leitor). */
function Redacoes({
  redacoes,
  aberto,
  aoAlternar,
}: {
  redacoes: RedacoesAnteriores;
  aberto: boolean;
  aoAlternar: () => void;
}) {
  const quantas = redacoes.length;
  const rotulo = quantas === 1 ? '1 redação anterior' : `${String(quantas)} redações anteriores`;
  return (
    <div className="redacoes-anteriores">
      <button
        type="button"
        className="alternar-linha"
        aria-expanded={aberto}
        aria-label={aberto ? `Ocultar ${rotulo}` : `Mostrar ${rotulo} (texto anterior, oculto)`}
        onClick={aoAlternar}
      >
        {rotulo}
        <Icone nome="abre" />
      </button>
      {aberto && <ListaDeRedacoes redacoes={redacoes} />}
    </div>
  );
}

interface PropsDoDispositivo {
  aberta: NormaAberta;
  linha: LinhaDoLeitor;
  item: ItemDaJanela | undefined;
  nome: ItemDaJanela | undefined;
  expandido: boolean;
  alternar: (id: string) => void;
  /** Destaque automático (9.8): só no texto vigente (nem rubrica, nem notas, nem redações). */
  destacar: boolean;
  /** Grifos e notas (11.4) do dispositivo, também só no texto vigente. */
  marcacoes: readonly Marcacao[] | undefined;
  escolhidaId: string | undefined;
  /** As remissões do texto vigente (11.9); ausente nos vizinhos esmaecidos. */
  resolverRemissoes?: ResolvedorDeRemissoes;
  /** O controle da estrela (11.2); ausente no que não leva estrela (revogado, vetado). */
  estrela: ReactNode;
}

/** Um dispositivo: estrutural como cabeçalho aninhado, normativo com recuo pelo nível. */
function Dispositivo({
  aberta,
  linha,
  item,
  nome,
  expandido,
  alternar,
  destacar,
  marcacoes,
  escolhidaId,
  resolverRemissoes,
  estrela,
}: PropsDoDispositivo) {
  const no = aberta.nos[linha.indice];
  if (!no) return null;
  const { dispositivo } = no;
  const texto = item?.texto;
  const carregando = item === undefined || (linha.indiceNome !== undefined && nome === undefined);
  const nomeDoNo = textoDe(nome);
  const recuo = Math.min(linha.recuo, MAXIMO_DE_RECUO);
  // As da rubrica (o nome antigo, tachado: CP, art. 218-B) vêm antes das do texto (8.6).
  const redacoes = [
    ...(nome?.texto?.redacoesAnteriores ?? []),
    ...(texto?.redacoesAnteriores ?? []),
  ];
  const origem = texto?.procedencia;
  const notas = [
    ...(texto?.notasVigencia ?? []),
    ...(origem === undefined
      ? []
      : [
          {
            texto: origem.data ? `${origem.rotulo} · ${origem.data}` : origem.rotulo,
            ...(origem.link ? { link: origem.link } : {}),
          },
        ]),
  ];
  const alternarEste = () => {
    alternar(dispositivo.id);
  };
  // Nível do cabeçalho: o título da página é o 1; cada nível da árvore desce um.
  const nivelDoCabecalho = linha.nivel + 2;

  if (dispositivo.categoria === 'estrutural') {
    // O nome do nó vem da rubrica dobrada; o `bloco` e o `anexo` trazem o título no próprio texto.
    const titulo = nomeDoNo || textoDe(item);
    return (
      <div
        className={`dispositivo estrutura tipo-${dispositivo.tipo}`}
        aria-busy={carregando}
        data-endereco={dispositivo.endereco}
      >
        {estrela}
        <div role="heading" aria-level={nivelDoCabecalho}>
          {dispositivo.rotulo && <span className="rotulo-estrutura">{dispositivo.rotulo}</span>}
          {titulo ? (
            <span className="nome-estrutura">{titulo}</span>
          ) : (
            carregando && <span className="texto-carregando" aria-hidden="true" />
          )}
        </div>
        {redacoes.length > 0 && (
          <Redacoes redacoes={redacoes} aberto={expandido} aoAlternar={alternarEste} />
        )}
      </div>
    );
  }

  const rotulo = dispositivo.rotulo ?? '';
  const ehArtigo = dispositivo.tipo === 'artigo';
  const rotuloEmDestaque = rotulo ? (
    ehArtigo ? (
      <span role="heading" aria-level={nivelDoCabecalho} className="rotulo-dispositivo">
        {rotulo}
      </span>
    ) : (
      <span className="rotulo-dispositivo">{rotulo}</span>
    )
  ) : null;

  if (dispositivo.status === 'revogado' || dispositivo.status === 'vetado') {
    // O vetado guarda "(VETADO)" no texto (e, no CP, arts. 359-O…, na rubrica): é o esqueleto que a
    // legenda já diz, não conta como "mais" nem se repete ao abrir (8.10).
    const vetado = dispositivo.status === 'vetado';
    const nomeVisivel = vetado && soEsqueletoDoVeto(nome?.texto?.trechos ?? []) ? '' : nomeDoNo;
    const trechos = texto && !(vetado && soEsqueletoDoVeto(texto.trechos)) ? texto.trechos : [];
    const temMais =
      nomeVisivel !== '' || notas.length > 0 || redacoes.length > 0 || trechos.length > 0;
    const legenda = `${rotulo || 'Dispositivo'} — (${dispositivo.status})`;
    return (
      <div
        className={`dispositivo ${dispositivo.status} tipo-${dispositivo.tipo}`}
        data-recuo={recuo}
        data-endereco={dispositivo.endereco}
        aria-busy={carregando}
      >
        {temMais ? (
          <button
            type="button"
            className="alternar-linha linha-atenuada"
            aria-expanded={expandido}
            onClick={alternarEste}
          >
            {legenda}
            <Icone nome="abre" />
          </button>
        ) : (
          <p className="linha-atenuada">{legenda}</p>
        )}
        {expandido && (
          <div className="linha-atenuada-aberta">
            {nomeVisivel && <p className="rubrica">{nomeVisivel}</p>}
            {trechos.length > 0 && (
              <p className="texto-dispositivo">
                <TrechosDoTexto trechos={trechos} />
              </p>
            )}
            {notas.length > 0 && <Notas notas={notas} />}
            {redacoes.length > 0 && <ListaDeRedacoes redacoes={redacoes} />}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`dispositivo normativo tipo-${dispositivo.tipo}`}
      data-recuo={recuo}
      data-endereco={dispositivo.endereco}
      aria-busy={carregando}
    >
      {nomeDoNo && <p className="rubrica">{nomeDoNo}</p>}
      {estrela}
      <p className="texto-dispositivo">
        {rotuloEmDestaque}
        {rotuloEmDestaque && ' '}
        {texto ? (
          // O texto vigente, onde a seleção vira grifo ou nota (`lerSelecao`).
          <span className={CLASSE_DO_TEXTO} data-dispositivo={dispositivo.id}>
            <TrechosDoTexto
              trechos={texto.trechos}
              // A eficácia cessada não é texto vigente; o revogado e o vetado nem chegam aqui.
              destacar={destacar && dispositivo.status !== 'eficacia_cessada'}
              marcas={marcasDoTexto(marcacoes)}
              escolhidaId={escolhidaId}
              remissoes={
                dispositivo.status === 'eficacia_cessada'
                  ? undefined
                  : resolverRemissoes?.(texto.trechos, dispositivo.endereco)
              }
            />
          </span>
        ) : (
          <span className="texto-carregando" aria-hidden="true" />
        )}
      </p>
      {notas.length > 0 && <Notas notas={notas} />}
      {redacoes.length > 0 && (
        <Redacoes redacoes={redacoes} aberto={expandido} aoAlternar={alternarEste} />
      )}
    </div>
  );
}
