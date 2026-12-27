# Expedição Atacama 2027

Site do roteiro da viagem: https://atacama-2027.ricks-bsb-cel.workers.dev

## Como funciona

- `public/`: o app do roteiro (página, ícones, `sw.js` para abrir sem internet). Nasceu da exportação
  **Site (.zip)** do app "Minhas viagens", mas agora é editado aqui: não substitua pela exportação.
- `src/worker.js`: pequena API (`/api`) que guarda os **cards públicos** e as fotos deles numa base D1 do Cloudflare.
- `wrangler.jsonc`: configuração do deploy. O Cloudflare publica a cada push na `main`.

## Público e privado

- **Público**: fica na base de dados e aparece para todo mundo que abre o site.
- **Privado**: fica só no aparelho de quem criou. Nunca vai para a base.

## Modo edição

1. No painel do Cloudflare: Workers → `atacama-2027` → Settings → Variables and Secrets → adicione um
   **Secret** chamado `EDIT_KEY` com a sua GUID (mínimo de 16 caracteres).
2. Abra o site uma vez com `?edit=SUA-GUID` no fim do endereço. A chave fica guardada no aparelho e some do
   endereço. Aparece um botão de lápis no topo; dois toques nele saem do modo edição.
3. Com o modo ligado, o formulário mostra Privado/Público. O que for salvo como público vai para a base.

Na primeira vez que o site é aberto com a chave, a base é preenchida com o roteiro que veio embutido na página.
A chave não fica no repositório. Não compartilhe o endereço com `?edit=`.
