# Registro de achados

Só se acrescenta. Formato: `AAAA-MM-DD · fonte · achado · caso de uso · licença · decisão (adotar/avaliar/descartar/pendente)`.

- 2026-11-05 · relatório "The free UX/UI toolkit for Arretado" (Gabriel) · 18 referências catalogadas em `dados.json` · todos · ver tabela · pendente de uso caso a caso.
- 2026-11-05 · teste de acesso na thread nova (Gabriel liberou os domínios) · HTTP: mobbin 200, godly 200, lawsofux 200, checklist.design 200, base-ui 200, motion.dev 200, lucide.dev 200, realtimecolors 200, reactbits 200, auto-animate 200, penpot 200, m3.material.io 200; uiverse.io 403; land-book.com 403 · uiverse e land-book têm proteção anti-robô; não contornar, colar o código (uiverse) ou navegar no PC · bloqueados restantes · pendente.
- 2026-11-05 · licenças e versões lidas nos repositórios e no npm · base-ui MIT (1.9.0), motion MIT (14.9.1), auto-animate MIT (0.10.0), lucide ISC (lucide-react 1.69.0), react-bits MIT + Commons Clause · confirmam a tabela · adotar/avaliar conforme veredito.
- 2026-11-05 · comentário do Gabriel na página (sol e neon) · sol com as cores do mockup (âmbar #ffd56b→#ffab3d de dia, luar #fff7e0→#ffe6a3 de noite); brilho e fio acompanham o céu no app todo · seletor dia/noite, botão, fio · MIT (código reescrito) · adotar; implementação no app com a thread "Avaliar referências do uiverse", depois do #424.
- 2026-11-05 · pesquisa web (blogs de UI para TDAH, AttentionGuard arXiv 2602.07865, MDN/CSS) · 6 ideias com demo: régua de foco, disco de tempo, rolagem que desenha o caminho, sequência que dobra, estudar junto, vibração suave · concentração, tempo, retomada, presença · fontes secundárias e um piloto de 11 pessoas, conferir antes de afirmar · avaliar; "sequência que dobra" exige decisão de produto (hoje a regra é sem perda de sequência).
- 2026-11-05 · comentário do Gabriel na régua de foco · filtro de palavras na régua (mesmo princípio do grifo automático da lei): palavras marcadas e pulo entre frases que as contêm · Leitor · reaproveitar o filtro do grifo, não criar outro · avaliar; também porta o sol e o brilho por mundo publicados pela thread do seletor dia/noite.
- 2026-11-05 · Gabriel · descartar os seis links pendentes do uiverse; harmonizar a página com o que outras threads publicaram · uiverse · MIT · decisão: descartar.
- 2026-11-05 · Gabriel aprovou a Sequência que dobra e pediu que o app diga com clareza: dia sem estudo vira descanso e o total de dias de estudo nunca diminui · Dia / Agora / Pouso · regra de produto · adotar (aprovada); implementar numa atividade própria, copy com a Marca.
- 2026-11-05 · Gabriel aprovou régua de foco (com filtro de palavras), rolagem que desenha o fio e sequência que dobra · Leitor, Dia · adotar; cada uma tem thread de implementação aberta pelo coordenador.
- 2026-11-05 · Gabriel (comentário em Estudar junto) · trocar o cacto de linhas pelo Zé do contrato (olhos retos, bochechas rosadas); a demo não se mexia porque o respirar era sutil demais · Zé desenhado com a geometria de componentes/ze/geometria.ts, respira e pisca ao ligar o interruptor; parado se o aparelho pede menos movimento · adotar.
- 2026-11-05 · Gabriel · botão do dia (âmbar com texto marrom) não clicou; o do luar agrada · três versões do botão do dia na página: A manhã clara (claro, texto azul-marinho, brilho dourado), B ouro cheio, C contorno de sol · botão · aguardando escolha; recomendada A.
- 2026-11-05 · Gabriel (Estudar junto) · sem fundo preto; Zé com pétalas na flor, flor virando bandeirinha que agita, olhos em arco (sorriso) · Zé de dia com faixa piscina, de noite com brilho; ciclo de 9 s só com a opção ligada; parado com reduzir movimento · adotar; thread de implementação do Leitor/Dia decide onde entra.
- 2026-11-05 · Gabriel · nenhum dos 3 botões do dia clicou; A (manhã clara) agrada mas parece o do luar e perde a conexão com o sol; quer outros formatos e contornos, com cor flexível · galeria de 8 formatos (anel de sol, papel e ouro, alvorada, raios, vidro, duplo contorno, botão-sol redondo, fita), cada um em dia e noite · botão · aguardando o número escolhido.

- 2026-11-05 · Botões: Gabriel prefere 3, 5 e 7. 5 (vidro, com brilho e alvorada ao tocar) vira o padrão enxuto do app; 7 com seta âmbar e anel prateado (invertido de noite). Escolha a passar à thread do brilho sol/lua no app.

- 2026-11-05 · Zé (Estudar junto): ciclo de 18 s, ventinho com folhas no canto superior esquerdo, espinhos que aparecem, olhos em arco e camomila que vira bandeira, espaçados. Botão 7: seta e anel da mesma cor, com alvorada ao tocar (pedido do Gabriel). Pesquisa de referências do mascote vai para a thread "Montar acervo de movimentos do Zé".

- 2026-11-05 · Ação principal: Gabriel prefere o vidro (5) à alvorada; pediu teste com texto âmbar (galeria 5b).

- 2026-11-05 · Vidro: texto âmbar só de dia, prateado de noite; contorno em neon suave (pedido do Gabriel).

- 2026-11-05 · Botão 7: contorno neon suave igual ao vidro e onda de luz que sai dele ao tocar (pedido do Gabriel).

- 2026-11-05 · Onda do botão 7 mais curta (até 1,5x) e some mais rápido.

- 2026-11-05 · DECISÃO (Gabriel): botões ficam com dois referenciais, vidro com texto âmbar de dia (5b) e botão-sol redondo (7), que harmonizam botões e menus do app. Os demais formatos (1 a 8) arquivados na galeria, para consulta antes de buscar fora.

- 2026-11-05 · Acervo de movimentos do Zé (17 movimentos, thread própria): https://claude.ai/artifact/TF5FHob2Yxk171KHwt4XZ9, fonte em /mnt/project-files/mascote/acervo/. Biblioteca linka o acervo; o palco ao vivo com o "Zé para qualquer fundo" pode ser trazido depois, se o Gabriel pedir.

- 2026-12-28 · agente semanal · npm e changelogs (base-ui.com, motion.dev, npm registry) · base-ui 1.10.0 (18/12): Drawer com teclado virtual no iOS/Android, Listbox e Password Field em prévia · folhas do Fio (Conta, Drawer) · MIT · avaliar o Drawer só se a folha nativa falhar com teclado; sem dependência nova.
- 2026-12-28 · motion 15.0.3 (major, 18/11: SVG como estilo, pathSpacing novo; splitText com marcação inline) · animação do Fio · MIT · CORRIGIDO: já está na integracao (PR #554, 26/12); resta conferir à vista as animações do Fio; splitText não serve (texto animado em leitura).
- 2026-12-28 · auto-animate 0.11.0 (23/11, já no package.json) e lucide-react 1.96.0 (23/12) · Varal/Caderno; ícones · MIT / ISC · sem mudança de veredito.
- 2026-12-28 · acesso: base-ui, motion, lucide, auto-animate, lawsofux, checklist.design, mobbin, godly respondem 200; uiverse.io e land-book.com seguem bloqueados (anti-robô, não contornado). Caso "estado-vazio": nada novo na semana.
