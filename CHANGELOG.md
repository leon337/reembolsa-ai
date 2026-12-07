# Changelog — ReembolsaAI

## [2.1.0] - 2026-12-07
- Empacotamento nativo **Android (Capacitor 6)** com permissões nativas de Câmera e Microfone (`com.mcf.reembolsaai`).
- Pipeline automatizado de **GitHub Actions** para compilar e publicar o APK versionado no GitHub Releases a cada tag `v*`.
- Suporte CORS na Edge Function do Supabase para a origem nativa do WebView Android (`https://localhost`).
- Correção do fechamento financeiro ao vivo no modal de PDF (Cartão Corporativo + Adiantamento Recebido) e travamento de controles do Gemini Live antes da conexão.

## [2.0.0] - 2026-12-07
- Integração **Gemini 3.8 Live** (`BidiGenerateContentConstrained` + token efêmero + Function Calling `registrar_comprovante`).
- Migração de `localStorage` para **IndexedDB** (`ReembolsaAIDB`).
- `responseSchema` fiscal BR (CNPJ, forma de pagamento, alerta de maquininha POS, trava anti-duplicidade).
- Relatório PDF corporativo (protocolo RDV, `Página X de Y`, 2 recibos/página A4) + exportação **CSV (Excel/ERP)**.

## [1.0.0] - 2026-12-07
- Primeira versão web publicada no GitHub Pages com captura de comprovantes, timeline cronológica e exportação em PDF.
