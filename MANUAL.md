# Manual — Vyntenial

> Escrito para a Vetorial Tech. Não contém segredos: só diz ONDE ficam. Visão de todos os apps: Manual da Vetorial Tech (Drive).

Finanças pessoais e do negócio com IA. Android e Windows.

## Onde fica cada coisa
- Lógica pura em `app/src/`: `dados.ts`, `calculos.ts`, `parser.ts`, `perguntas.ts`; `caixa.ts` (vendas da Vênus), `pendencias.ts` (contas a pagar/receber), `relatorio.ts` (PDF do mês), `escopo.ts` (Pessoal/Negócio).
- `android/`, `desktop/`, `docs/IA.md` (contrato da IA).

## Regras
- Dinheiro sempre em centavos inteiros. Tudo que vem do disco passa por `limparBanco`. A IA fala só com o servidor (chaves nunca no app).

## Padrão da suíte (vale para este app)
- `novidades.ts` / `Novidades.kt`: tela "O que há de novo"; `apresentacao.ts`: tour e termos (`VERSAO_DOS_TERMOS`).
- `teste/` (lógica) e `teste/seguranca.test.mjs` (segurança; se falha, a publicação para); `teste-visual/` (7 tamanhos).
- `FeedbackDoApp`: "Enviar feedback / Reportar erro" abre a página do servidor.
- Atualização por dentro: o app pergunta ao servidor `/atualizacao`, que olha as publicações (tags) deste repositório.
- A chave de assinatura dos APKs não está aqui: o fluxo pede ao servidor (`REPOS_PERMITIDOS`).


## Como voltar atrás se algo quebrar
- No GitHub: aba **Actions** mostra o fluxo vermelho; **Code › Commits** mostra o commit culpado; abra o commit e toque em **⋯ › Revert** (cria um commit novo que desfaz o anterior).
- O número da versão sempre sobe: a versão boa volta como número novo, nunca se republica um número antigo.
- Banco de dados e dados dos usuários não voltam com o código (migrações só andam para frente).

## Movimentações importantes
Uma linha por mudança que valha lembrar (a mais nova em cima). O Painel Dev também mostra os últimos commits automaticamente.

| Data | O que mudou | Onde |
| --- | --- | --- |
| 2026-12-11 | Lote 1 da auditoria: APK de release (não debuggable) assinado com a mesma chave; receiver exportado sem uso removido; banco ilegível vai para quarentena com aviso (só "Apagar todos os dados" apaga a quarentena); atualizador só aceita `github.com/tonysantquees95-code/(vyntenial\|Vyntem)/releases/download/.../(Vyntenial\|Vyntem)(Setup).(apk\|exe)` com SHA-256 obrigatório, teto de 512 MB e rehash antes de instalar; regra anti-`assembleDebug` no teste de segurança | `.github/workflows/app.yml`, `android/src/VyntemPlugin.java`, `app/src/banco.ts`, `app/src/atualizacao.ts`, `desktop/src-tauri/src/main.rs`, `app/teste/seguranca.test.mjs` |
| 2026-12-07 | Nomes novos nos textos (Mayvis AI, Vlop Clean, RoyalHub) e teste `nomes.test.mjs` que barra nome antigo | textos do app, teste de nomes |
| 2026-12-02 | Nome visível passou de Vyntem para Vyntenial; pastas, pacotes, repositórios e instaladores não mudaram | textos do app, novidades |
| 29/11/2026 | Menu trocado pelo padrão da suíte (modelo: Painel Dev, `barra.css`): grupos, Ir para, item encaixado no trilho de atalhos | menu |
| 2026-11-29 | Visual novo da suíte: logo com o menu abaixo, sem a barra de baixo, marca no fundo, quadros e menu em vidro | `app/src/App.tsx`, `app/src/index.css`, `app/public/marca.svg` |
| 2026-11-28 | Emojis usados como ícone de tela viraram desenhos no padrão de ícones do app (apresentação, permissões e botões). Regra: ícone novo nunca é emoji; o teclado de emojis do chat continua. | `app/src/icones.tsx` e telas |
| 2026-11-27 | Manual criado | `MANUAL.md` |
