# Amesa — Trattoria Oliva

Cardápio digital de um restaurante, em português do Brasil, com React, Vite, Supabase e model-viewer. A seleção fica no navegador e o cliente mostra o resumo ao garçom.

## Rodar localmente

Use Node.js 22.12 ou superior.

```sh
npm ci
npm run dev
```

Acesse `http://localhost:5173/`. Com as variáveis do Supabase vazias, o cardápio usa os cinco itens de demonstração e o painel mostra como habilitar a conexão. Para ver a compilação de produção, execute `npm run build` e `npm run preview`.

## Habilitar o Supabase e o painel

1. Crie um projeto Supabase. No SQL Editor, execute [a migração](supabase/migrations/202612090001_cardapio.sql) uma vez e depois o [seed](supabase/seed.sql). O seed inclui cinco pratos publicados e um rascunho.
2. Em **Authentication → Users**, crie um usuário confirmado com e-mail e senha. Copie o UUID do usuário e autorize-o no SQL Editor:

   ```sql
   insert into public.menu_admins (user_id)
   values ('UUID-DO-USUARIO')
   on conflict do nothing;
   ```

3. Copie [.env.example](.env.example) para `.env.local`. Informe a URL do projeto em `VITE_SUPABASE_URL` e a chave pública (publishable ou anon legada) em `VITE_SUPABASE_PUBLISHABLE_KEY`. Use somente a chave pública no Vite. Reinicie o servidor.
4. Acesse `http://localhost:5173/admin` e entre com a conta criada. Cadastre um prato, salve como oculto e publique-o. Recarregue o cardápio em uma janela anônima para conferir a mudança. Experimente editar, ocultar e excluir o item pelo painel.

A política pública só retorna pratos publicados. Usuários autenticados consultam a própria autorização e somente integrantes de `menu_admins` podem listar rascunhos e alterar pratos. Remover o registro desse usuário de `menu_admins` revoga o acesso administrativo no banco. [Documentação de RLS do Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security).

O painel aceita caminhos de arquivos da aplicação, como `/fotos/carbonara.webp`, e links de arquivos hospedados. Configure a foto e os modelos com URLs HTTPS acessíveis pelos dispositivos quando usar hospedagem externa. Se os arquivos estiverem em outro domínio, habilite CORS para a origem do cardápio.

## QR code e hospedagem

Publique `dist/` em um host estático HTTPS com fallback de rotas para `index.html`, inclusive em `/admin`. Defina `VITE_MENU_PUBLIC_URL` com a URL pública antes do build, ou deixe vazia para o QR apontar para a origem atual. No cabeçalho, abra **QR code do cardápio** e baixe o PNG para imprimir. Escaneie a impressão com outro celular para confirmar que abre a URL pública.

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
