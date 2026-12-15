# Expedição Atacama 2027

Site do roteiro da viagem: https://atacama-2027.ricks-bsb-cel.workers.dev

Os arquivos em `public/` saem da exportação **Site (.zip)** do app "Minhas viagens".
Não edite à mão: gere de novo pelo app e substitua tudo em `public/`.

- `index.html`: o app com o roteiro (só itens públicos)
- `sw.js`: guarda tudo no celular para abrir sem internet
- `manifest.webmanifest` e ícones: instalação como app
- `og.png`: miniatura que aparece ao compartilhar o link no WhatsApp

O deploy é feito pelo Cloudflare a cada push na `main` (configuração em `wrangler.jsonc`).

Última geração: 15 dez 2026.
