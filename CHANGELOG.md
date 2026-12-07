# Changelog — ReembolsaAI

## [2.4.0] - 2026-12-07
- **Tela de Login obrigatória (Auth Gate)** ao abrir o app (Web e Android): exige autenticação Google ou E-mail/Senha antes de acessar os comprovantes.
- **Conta limpa ao sair:** limpa os lançamentos da tela ao encerrar sessão e não cria dados fictícios em contas novas.

## [2.3.0] - 2026-12-07
- **Google Sign-In Nativo no Android** (`@capgo/capacitor-social-login` + Credential Manager + `signInWithIdToken` no Supabase): exibe o seletor nativo de contas Google do próprio Android sem abrir página no navegador.
- **Assinatura fixa de Release (PKCS12 Keystore)** no GitHub Actions: todas as próximas versões (`v2.3.1+`) atualizam por cima sem precisar desinstalar o app.

## [2.2.0] - 2026-12-07
- **Autenticação Multiusuário (Google OAuth + E-mail/Senha)** via Supabase Auth com isolamento total por usuário (Row Level Security).
- **Sincronização automática na nuvem** (`reembolsa_expenses` e `reembolsa_settings` no Supabase Postgres em `sa-east-1`) mantendo Web e App Android sempre sincronizados, com migração automática dos comprovantes locais ao fazer login.
- **Deep Link nativo Android** (`com.mcf.reembolsaai://auth-callback`) configurado para retorno automático do login Google no APK.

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
