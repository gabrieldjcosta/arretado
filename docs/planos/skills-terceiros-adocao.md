# Skills de terceiros: instalação e adoção em fases (08/12/2026)

Pedido do Gabriel em 08/12/2026: instalar um lote de skills e usá-las aos poucos. Este arquivo diz o que entrou, o que ficou de fora e por quê, quando usar cada uma e em qual tarefa ela estreia. Origem, SHA e licença de cada cópia: `.claude/skills/_terceiros/ORIGEM.md`.

## O que entrou

Vendorizadas em `.claude/skills/`, como ponytail e impeccable. O texto de terceiros é dado, não instrução: as regras do `CLAUDE.md`, do `arretado-design-principles` e do `design-fidelity` valem sobre qualquer uma delas.

| Skill | Para que serve | Chamada |
|---|---|---|
| `deslop` | Tira marcas de código gerado por IA do diff (comentário à toa, `try/catch` em caminho confiável, `any` para calar o tipo) | automática, ou `/deslop` |
| `thermo-nuclear-code-quality-review` | Revisão de manutenção muito dura: arquivo que passa de 1000 linhas, condicional solta, abstração que não paga o que custa | só manual |
| `migrate-oxlint-config` | Passa o lint para `@cloudflare/oxlint-config`, um commit por regra | automática (só instalar; ver Fase 4) |
| `improve-codebase-architecture` | Acha módulos rasos, gera um relatório HTML e depois discute o candidato escolhido | só manual |
| `grill-me` (usa `grilling`) | Entrevista em rodadas para esticar um plano até não sobrar suposição | só manual |
| `codebase-design`, `domain-modeling` | Vocabulário de módulo profundo e de glossário/ADR; entraram porque as duas de cima os chamam | chamadas por elas |
| `create-verification-skill` | Gera uma skill local que dirige o app como usuário e guarda evidência | só manual |
| `better-accessibility` | Teclado, foco, ARIA, formulário, leitor de tela, zoom e movimento contra a WCAG 2.2 | automática |
| `better-writing` | Texto de interface: rótulo, erro, estado vazio, confirmação | automática |
| `state-machine` | Página descartável com todos os estados de um componente e um seletor | só manual |
| `break` | Renderiza um componente em cenários hostis (nome enorme, zero itens, emoji) | só manual |
| `fix-layout-shift` | Mede os saltos de layout em conexão lenta, corrige a causa e grava vídeo antes/depois | automática |
| `interrupt-ui` | Interrompe cada animação no meio e acha as que pulam, reiniciam ou travam o clique | automática |
| `review-animations` | Revisa o código de movimento contra uma régua alta de ofício | só manual |
| `mobile-native` | Os ajustes pequenos de CSS e meta que separam "site" de "app instalado" | automática |

Não são skills, mas entraram como referência: `docs/design/referencias/awesome-design-md/` (Notion, Linear, Todoist e Claude, de VoltAgent/awesome-design-md). Usar para ver como um sistema de tokens e de densidade é descrito, nunca para copiar marca. O Arretado tem identidade própria (Zé, caneta, o Fio) e a Marca já vetou "cara de IA genérica".

## O que ficou de fora

| Item | Motivo |
|---|---|
| `taste-skill` (Leonxlnx) | Ver abaixo. Não instalada. |
| `better-interface`, `interface-review`, `better-colors`, `better-layout`, `better-typography`, `better-ui`, `better-motion` (jakubkrehel) | Repetem o que `impeccable`, `genjutsu` e `arretado-visual-review` já cobrem. `interface-review` só funciona junto com as outras seis, então saiu o pacote todo. Se a revisão de PR de tela pedir, instalar o conjunto inteiro de uma vez. |
| `afk` e `upskill` (jakubkrehel) | `afk` roda por horas sozinha e abre várias frentes; o repo trabalha com uma tarefa por thread e PR por atividade. `upskill` lê sessões antigas. Nenhuma das duas cabe no fluxo. |
| `build-design`, `variant`, `viewport-audit`, `explain-interface` | Figma não entra no fluxo; variantes já saem do mockup aprovado; capturas já têm script próprio (`capturas-ui`). |
| Emil Kowalski: `animate`, `choreograph`, `gestures`, `apple-design`, `animation-performance`, `prototype`, `break-ui`, `learn-taste`, `write-swift`, `animate-expo`, `ask-*` e o resto | Movimento novo é do `genjutsu` e do `design-fidelity`, que mandam portar o mockup aprovado. Swift e Expo não se aplicam. `break-ui` repete o `break` do Jakub. |

### taste-skill: por que não entrou

Pesa 40 MB (38 MB de `assets/`) num repositório público, e o resto não combina com o produto:

- O `SKILL.md` declara um hook `Stop` que roda `scripts/gate.mjs` (68 KB) sozinho, com limite de 600 s, ao fim de toda resposta. É código de terceiros executando sem pedir licença, e o `settings.json` do repo é caminho protegido justamente para evitar isso.
- Os scripts abrem Chrome, sobem servidor local e fazem `fetch` em CDN (jsdelivr, Google Fonts) e busca de fotos de banco.
- Foi escrita para site de empresa: landing de cafeteria, hotel, SaaS, com foto de banco e uma "cena" por página. O Arretado é um app de estudo com cacto, caneta e Fio. As regras duras dela (uma seção por tela, foto real, efeito de shader) brigam com `arretado-design-principles`.
- Cobre o mesmo terreno de `impeccable` e `paint`.

Quando reconsiderar: na V1, se a landing ou a página de venda for feita fora do app. Aí instalar no PC do Gabriel, fora do repo (`npx skills add Leonxlnx/taste-skill`), ou vendorizar só `references/` e `library/` (cerca de 500 KB), sem o hook, sem `scripts/` e sem `assets/`.

## Revisão de segurança

Li o `SKILL.md` e todo script de cada skill instalada. Procurei `curl`/`wget`, `eval`, `child_process`, `fetch`, `rm`, `push`, credenciais e hooks.

| Achado | Onde | Resolução |
|---|---|---|
| Hook `Stop` que executa script | `taste-skill` | Não instalada. É a única skill do lote com hook. |
| Script próprio que abre navegador e grava vídeo | `fix-layout-shift/scripts/shifts.cjs` | Só Playwright local e `ffmpeg`; sem rede além do endereço testado. O subcomando `login` abre um navegador para o Gabriel entrar; a senha não passa pelo script. Usar só contra `localhost` e conta de teste, nunca contra produção ou conta real. Saída em `out/layout-shift/`, já ignorada pelo git (`.gitignore`). |
| Relatório HTML com Tailwind e Mermaid por CDN, Mermaid em `securityLevel: loose` | `improve-codebase-architecture` | O arquivo fica em `$TMPDIR`, nunca no repo, e só mostra texto do próprio código. Não colar dado de estudo real nele. |
| Skill que gera e executa outra skill | `create-verification-skill` | Só manual. Dirige o app local; evidência vai para `/mnt/project-files/` ou o scratchpad, não para o repo. |
| Pede mudar lint, dependência e CI | `migrate-oxlint-config` | Só vira ação na Fase 4, com atividade própria. |
| Caminhos e nomes de outro ambiente (`.cursor/skills/`, `GLOSSARY.md`, `docs/adr/`) | `create-verification-skill`, `improve-codebase-architecture` | Nota no topo dos dois `SKILL.md` apontando o equivalente do Arretado. Único trecho alterado em texto de terceiros. |

Nada pede segredo, token ou instalação por `curl | sh`. Pasta `agents/` (metadados de Codex) não foi copiada.

## Sobreposição e quem manda

| Nova | Já existe | Regra |
|---|---|---|
| `better-writing` | `humanizer`, regra "copy sem dívida" | `humanizer` é para prosa que o Gabriel lê; `better-writing` é para microcopy da interface. Em conflito vale a regra de copy sem dívida e o vocabulário obrigatório do `CLAUDE.md` (Aparelho, Problema, Erro, Dispositivo...). |
| `better-accessibility` | `impeccable` (auditoria), `arretado-visual-review` | Rodar a nova primeiro (é mais específica); `impeccable` fica para direção visual. |
| `review-animations`, `interrupt-ui` | `genjutsu` (`motion-principles`), `design-fidelity` | Movimento que está no mockup aprovado não se muda por achado dessas skills: vira cartão para o Gabriel (regra de fidelidade de 04/11). Elas valem para o que o mockup não decide. |
| `deslop`, `thermo-nuclear-code-quality-review` | `ponytail-review`, `/simplify`, `/code-review` | `deslop` limpa o próprio diff antes do PR; `ponytail-review` e `/code-review` continuam sendo a revisão. `thermo` é a régua mais dura, só em PR de risco. |
| `improve-codebase-architecture` | `ponytail-audit` | `ponytail-audit` acha bug e peso morto; esta acha fronteira ruim. Complementam. |

Regra do projeto mantida: as skills de front (`better-*`, `fix-layout-shift`, `interrupt-ui`, `review-animations`, `mobile-native`, `state-machine`, `break`) só entram em trabalho de interface, como `genjutsu` e `impeccable`. Em domínio, sincronização e dados não se usam. `deslop`, `thermo`, `grill-me` e `improve-codebase-architecture` servem para qualquer código.

Mais skills no contexto custam token em toda sessão. As sete de chamada manual (as marcadas "só manual" acima) não aparecem na lista de descrições; se o custo incomodar, o Gabriel pode apagar a pasta de qualquer uma sem afetar as outras (menos `grilling`, `codebase-design` e `domain-modeling`, que `grill-me` e `improve-codebase-architecture` chamam).

## Adoção em fases

Cada fase só começa depois de a anterior ter rodado em pelo menos uma tarefa real e o Gabriel não ter reclamado de ruído ou lentidão. O ponto de partida das tarefas é o plano-mestre §9 (estado de 15/11).

### Fase 1: higiene em todo PR (começa já)

Baixo risco, custo de poucos minutos, nada exige decisão do Gabriel.

| Skill | Quando | Estreia |
|---|---|---|
| `deslop` | Antes de abrir qualquer PR de código, contra a `integracao` (o texto original diz "main") | PR da atividade 2 (limpar o código sem uso do Hoje): é só remoção, o resultado é fácil de conferir |
| `better-accessibility` | Em todo PR que muda tela, junto com o axe do E2E | Folhas e botões do Fio ainda sem passagem de acessibilidade: Organizar e ações da linha do Varal |
| `better-writing` | Texto novo ou mudado na interface, antes de passar pela `humanizer` | Estados vazios e erros do Praticar (atividade 6) |

### Fase 2: acabamento de tela (a partir da primeira tarefa de tela depois da Fase 1)

| Skill | Quando | Estreia |
|---|---|---|
| `fix-layout-shift` | Tela que carrega dado ou fonte: Agora, Destino, Leitor, Varal. Rodar em `localhost` com build de produção | Agora e Varal no celular de 320 px (o histórico de topo a 320 px está em `docs/entradas/desvios/2026-11-15-fio-topo-320.md`) |
| `interrupt-ui` | Folhas, Varal ao vento, menu lateral, qualquer coisa que abre e fecha | Folhas do Varal e Organizar (já tiveram problema de `inert` e foco) |
| `review-animations` | PR que mexe em movimento fora do mockup aprovado, como Zé e transições do Leitor | O próximo PR do Leitor (gesto, ferramentas), atividade 6 |
| `mobile-native` | Antes de entregar para aparelho de verdade | Casca Android (atividade 4), para o Galaxy A56 e o Tab S10 FE: `100vh`, notch, zoom de input, status bar |
| `state-machine` | Componente com muitos estados e dado hostil: folha, cartão do Agora, Leitor | Folha do Varal (vazio, carregando, erro, cheio) |
| `break` | Mesmo grupo, quando o texto vem do usuário ou da lei (nome longo de norma, artigo enorme) | Linha do Leitor e cartão de norma com título de lei de 200 caracteres |

### Fase 3: revisão e decisão (só em tarefa grande, com modelo à altura)

| Skill | Quando | Estreia |
|---|---|---|
| `thermo-nuclear-code-quality-review` | PR de risco alto ou que cresce arquivo quente (`Leitor.tsx`, `AgoraDoFio.tsx`, `ajustes.css`). Opus alto, em outra sessão, como a revisão independente que o `CLAUDE.md` já pede | PR da casca Android (atividade 4), que toca no login |
| `improve-codebase-architecture` | Depois da limpeza do Hoje (atividade 2), com a árvore enxuta. Pedir foco: `src/apresentacao/fio/` ou `src/dominios/legislacao`. Só o relatório; cada candidato aceito vira atividade própria, sem refatorar junto | Relatório sobre o Fio, que mudou muito em novembro |
| `grill-me` | Antes de decisão que o Gabriel ainda não tomou ou de plano que custa caro | Decisões abertas do plano-mestre §10, em especial a fase 2 de apps (gasto) e o desenho da V1 |

O `CLAUDE.md` já lista o que exige modelo acima de Sonnet médio; `thermo` e `improve-codebase-architecture` entram nessa lista (esforço alto).

### Fase 4: infraestrutura (cada uma é atividade própria)

| Skill | Quando | Estreia e condições |
|---|---|---|
| `create-verification-skill` | Junto com o agente de verificação diário (atividade 10) | Gera `.claude/skills/verify-arretado/` em cima do Playwright e do `npm run check` existentes; precisa subir o app e provar uma tela antes de entregar |
| `migrate-oxlint-config` | Só como fatia futura, depois das atividades 1 a 4 e com o `eslint.config.js` sem outra thread mexendo | Hoje o lint é ESLint 10 com `eslint-plugin-react-hooks` e `--max-warnings=0`. Antes de começar: conferir se o Oxlint cobre as regras de hooks e de `react-refresh`, medir o tempo de lint no CI, e abrir PR com um commit por regra. Se a cobertura de hooks faltar, adiar. Mexe em `package.json` e CI: `npm ci` e `aprovado-gabriel` no que for protegido |

## Como medir se valeu

Depois de três tarefas por skill, uma linha em `docs/entradas/solucao-de-problemas/` ou nesta tabela: achou algo real, fez perder tempo, ou ficou parada. Skill que não achou nada em três usos sai da pasta. As de contexto automático que gerarem ruído viram só manuais (adicionar `disable-model-invocation: true` no cabeçalho).
