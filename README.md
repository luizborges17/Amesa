# Amesa — Trattoria Oliva

Plataforma de cardápios para vários restaurantes, em português do Brasil, com React, Vite, Supabase e model-viewer. A seleção de cada restaurante fica no navegador e o cliente mostra o resumo ao garçom.

## Rodar localmente

Use Node.js 22.12 ou superior.

```sh
npm ci
npm run dev
```

Acesse `http://localhost:5173/`. Com as variáveis do Supabase vazias, o cardápio usa os cinco itens de demonstração e o painel mostra como habilitar a conexão. Para ver a compilação de produção, execute `npm run build` e `npm run preview`.

## Habilitar o Supabase e o painel

1. No SQL Editor do Supabase, aplique a [migração inicial](supabase/migrations/202612090001_cardapio.sql) e depois a [migração de restaurantes](supabase/migrations/202612110001_restaurantes.sql). Se a inicial já foi aplicada, execute apenas a nova. Os pratos existentes passam para `/oliva` e os administradores anteriores mantêm acesso apenas a esse cardápio até o master cadastrar um responsável para ele. O [seed opcional](supabase/seed.sql) insere cinco pratos publicados e um rascunho.
2. Em **Authentication → Users**, crie ou reutilize sua conta confirmada com e-mail e senha. Copie seu UUID e autorize a conta como master no SQL Editor.

   ```sql
   insert into public.master_admins (user_id)
   values ('UUID-DO-USUARIO')
   on conflict do nothing;
   ```

3. Copie [.env.example](.env.example) para `.env.local`. Informe a URL do projeto em `VITE_SUPABASE_URL` e a chave pública (publishable ou anon legada) em `VITE_SUPABASE_PUBLISHABLE_KEY`. Use somente a chave pública no Vite. Reinicie o servidor.
4. Em **Authentication → URL Configuration**, adicione os retornos dos painéis de cada restaurante. Para desenvolvimento, use `http://localhost:5173/*/admin`. Para o domínio indicado, use `https://amesa.lfborgesrp1.workers.dev/*/admin`. Mantenha o login por e-mail e cadastro habilitados para o primeiro acesso dos responsáveis. Configure SMTP para enviar links a endereços de clientes e mantenha os templates de e-mail com `{{ .ConfirmationURL }}`. [Login por link do Supabase](https://supabase.com/docs/guides/auth/auth-email-passwordless).
5. Entre em `http://localhost:5173/admin` com sua conta master. Escolha **Cadastrar restaurante** e informe nome, caminho e e-mail do responsável. Por exemplo, o caminho `restaurante-a` abre o cardápio em `/restaurante-a` e o painel em `/restaurante-a/admin`. Compartilhe a URL do painel com o responsável, que entra por um link enviado ao e-mail cadastrado.

Use **Editar** no painel master para mudar o responsável ou a situação. Inativar ou suspender retira o cardápio do ar e bloqueia a edição pelo responsável. Reativar retoma a publicação anterior. Excluir o restaurante apaga seu cardápio, incluindo os rascunhos. Alterar o caminho exige atualizar os QR codes impressos.

O visitante só lê pratos publicados de restaurantes ativos. O responsável confirmado lê e altera somente o cardápio atribuído a ele. Para testar, cadastre dois restaurantes com responsáveis diferentes e use perfis de navegador separados. Confira que cada responsável só edita o seu cardápio, que a conta master gerencia os restaurantes em `/admin` e que a suspensão retira o cardápio da página pública. [RLS do Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Fotos e realidade aumentada

No cadastro de um prato, envie uma foto de capa e até 16 fotos adicionais em JPEG, PNG ou WebP. As fotos adicionais aparecem em **Mais fotos** e também servem como referência para fotogrametria. Para publicar RA, produza o modelo em uma ferramenta externa, envie GLB para Android e USDZ para iPhone e informe o diâmetro real. O painel guarda as fotos e publica os modelos enviados. A conversão automática de fotos em 3D não faz parte desta versão.

Os arquivos enviados podem ter até 20 MB cada. A mídia do cardápio está em um bucket público para acesso pelos visualizadores de RA. Arquivos já enviados podem continuar acessíveis por link direto após ocultar um prato, suspender ou excluir um restaurante. A remoção definitiva de arquivos órfãos é feita pelo painel de Storage do Supabase. Também é possível informar links HTTPS externos ou caminhos da aplicação, como `/fotos/carbonara.webp`. [Buckets do Supabase](https://supabase.com/docs/guides/storage/buckets/fundamentals).

## QR code e hospedagem

Publique `dist/` em um host estático HTTPS com fallback de rotas para `index.html`. No Cloudflare Workers, configure `assets.directory = "./dist"` e `assets.not_found_handling = "single-page-application"` para que as rotas abram diretamente. Defina `VITE_MENU_PUBLIC_URL` com a origem pública antes do build ou deixe vazia para usar a origem atual. No cabeçalho de cada cardápio, abra **QR code do cardápio** e baixe o PNG do endereço daquele restaurante. [Cloudflare Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/).

## Testar a escala da carbonara

A demonstração inclui GLB e USDZ ilustrativos com **26 cm de diâmetro**, em metros nos dois arquivos. O componente usa `ar-scale="fixed"` e posicionamento horizontal. O diâmetro exibido vem do cadastro e a escala em RA vem da geometria do arquivo. Ao trocar o modelo, meça a geometria exportada e atualize o diâmetro no painel. Recrie os modelos de demonstração com `npm run modelo`. [Documentação do model-viewer](https://modelviewer.dev/docs/#augmented-reality).

1. Abra a versão HTTPS em um celular físico. Os arquivos precisam estar acessíveis pelo mesmo aparelho. Para arquivos servidos por um host próprio, use `model/gltf-binary` para GLB e `model/vnd.usdz+zip` para USDZ.
2. Separe um prato físico de 26 cm ou desenhe um círculo de 26 cm com uma régua. Use uma mesa plana, com textura visível e boa iluminação.
3. **Android** — Abra a URL no Chrome em um aparelho compatível com ARCore, com Google Play Services para RA atualizado. Toque em **Ver na minha mesa** e depois em **Abrir câmera em RA**. Autorize a câmera e mova o celular lentamente até que o Scene Viewer reconheça a mesa. [Scene Viewer](https://developers.google.com/ar/develop/scene-viewer).
4. **iPhone** — Abra a URL no Safari em um aparelho compatível com ARKit. Use os mesmos botões e selecione **RA** no Quick Look se ele abrir em visualização de objeto. Mova o aparelho lentamente até reconhecer a mesa. [AR Quick Look](https://developer.apple.com/documentation/arkit/previewing-a-model-with-ar-quick-look).
5. Em cada aparelho, posicione o prato virtual sobre a referência sem redimensionar. Compare bordas opostas de cima e de um ângulo lateral. Faça o gesto de pinça e confira se o diâmetro relativo continua fixo. Reabra a RA e repita o teste. Registre o aparelho, navegador, visualizador e diferenças observadas.
6. Em um navegador incompatível, abra **Ver na minha mesa** e confira a foto, o diâmetro de 26 cm e a mensagem de indisponibilidade da RA.

<details>
<summary>Origem das fotos de demonstração</summary>

As fotos foram criadas com a ferramenta integrada ImageGen para o restaurante fictício Trattoria Oliva.

- `public/fotos/carbonara.webp` — “Wide 3:2 editorial Italian trattoria menu food photograph. Overhead three-quarter view of a complete ivory speckled round ceramic plate of Roman spaghetti carbonara, luscious golden egg sauce, browned guanciale cubes and cracked black pepper. Plate centered slightly right, with room around it, on dark warm walnut table, linen napkin at bottom left, dramatic soft window light and refined rustic art direction. Believable restaurant food photography, no words, no graphics.”
- As quatro fotos a seguir usam o prompt “Landscape restaurant menu food photograph, [subject], centered in frame, dark warm walnut table, soft side window light, warm muted colors, authentic rustic Italian trattoria editorial photography, no words or graphics.”
  - `public/fotos/bruschetta.webp` — “Three rustic grilled sourdough bruschetta topped with diced red tomatoes and fresh basil on an ivory plate”
  - `public/fotos/risoto.webp` — “Creamy wild mushroom risotto with browned porcini and shaved parmesan in an ivory ceramic bowl”
  - `public/fotos/tiramisu.webp` — “A thick square slice of classic tiramisu dusted with cocoa on an ivory dessert plate”
  - `public/fotos/soda.webp` — “Tall elegant glass of Sicilian lemon soda with ice and a lemon slice”

</details>
