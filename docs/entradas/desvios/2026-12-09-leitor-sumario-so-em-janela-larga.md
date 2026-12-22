# Leitor: sumário ao lado só em janela larga (09/12/2026)

Em tela dividida (~950 px) o painel da estrutura (13 rem) disputava a largura com a lei. O painel agora só aparece de 1200 px para cima; abaixo disso (tablet em pé, tela dividida) o texto ganha a largura toda e o sumário abre na folha, pelo "⋯" e pela bandeja do foco. O corte do celular segue em 700 px (o CSS usa o mesmo). Testes de unidade e E2E que esperavam o painel a 768 e 1024 px passaram a esperá-lo a partir de 1200 px.

Medido no build (950, 1024, 1199: sem painel; 1200 e 1280: com painel); E2E de `leitor` e `leitor-no-fio` verdes em desktop e tablet na nuvem.
