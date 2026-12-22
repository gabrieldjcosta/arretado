### Playwright: "Found another Vite preview process for this project" (vite 8.3.7+)
- **Sintoma:** todos os E2E do CI falham com "Process from config.webServer was not able to start"; o log do `[WebServer]` mostra `vite:command-lock` e "Pass --bypass-lock".
- **Causa:** o Vite novo trava um segundo `vite preview` no mesmo projeto, e o `playwright.config.ts` sobe dois (porta principal e `e2e-conta`).
- **Solução:** `--bypass-lock` nos dois `vite preview` do `playwright.config.ts`.
- **Origem:** PR de atualização do vite por GHSA-p4f5-76q4-ffq7 (19/12/2026).
