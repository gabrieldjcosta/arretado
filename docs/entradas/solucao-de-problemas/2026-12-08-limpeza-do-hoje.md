### Código sem uso do Hoje saiu (limpeza da atividade 2, 08/12/2026)

Saíram: `entrada/conteudo*` (Citação e dica do Dia), `decidir`, `decidirNaAberturaAFrio`, `saudacaoDaHora` e `entradaJaAbriu` de `entrada/regras.ts`, `dominios/dia/fechar.ts` (`resumoDoDia`), `dominios/dia/retorno.ts` (`situacaoDeRetorno`), o helper de teste `testes/dia.ts` (`fecharDia`, `reabrirDia`) e `scripts/capturas-ze.mjs`. Ficaram: `regras.ts` só com as chaves da Chegada e `chegadaPossivel`, `dominios/dia/sequencia.ts` (usada pelo Fio) e o campo `Dia.fechadoEm` e os eventos `dia.fechado` e `dia.reaberto` no esquema v6 (mudar o esquema é outra atividade).

- **Sintoma:** `src/apresentacao/fio/Fio.test.tsx › os links antigos da prévia levam ao Agora` falha às vezes, com ou sem esta limpeza (4 de 4 falhas na `integracao` pura numa máquina carregada).
- **Causa:** a primeira tela da suíte baixa a casca lazy e o `findBy` perde a corrida.
- **Solução:** não resolvida aqui; ver a nota do teste.
