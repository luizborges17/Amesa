# Amesa — Trattoria Oliva

Plataforma de cardápios para vários restaurantes, em português do Brasil, com React, Vite, Node.js, SQLite e model-viewer. A seleção de cada restaurante fica no navegador e o cliente mostra o resumo ao garçom.

## Rodar localmente

Use Node.js 22.13 ou superior.

```sh
npm ci
npm run dev
```

Acesse `http://localhost:5173/`. Na primeira inicialização, o servidor cria `.amesa/amesa.sqlite` com os restaurantes, pratos e contas fictícias. O arquivo guarda também as alterações e mídias enviadas e fica fora do Git. Para usar outro diretório, defina `AMESA_DATA_DIR` no ambiente do processo. Para conferir a compilação, execute `npm run build` e `npm run preview`.

## Contas de demonstração

| Conta | Painel | E-mail | Senha |
| --- | --- | --- | --- |
| Master | `/admin` | `master@amesa.test` | `Master@Amesa26` |
| Trattoria Oliva | `/oliva/admin` | `oliva@amesa.test` | `Oliva@Amesa26` |
| Forno da Vila | `/forno/admin` | `forno@amesa.test` | `Forno@Amesa26` |

Os cardápios públicos estão em `/oliva` e `/forno`. Para trocar de conta no mesmo navegador, clique em **Sair** ou use perfis separados. No painel master, informe nome, caminho, e-mail e senha do responsável ao cadastrar um restaurante. Os acessos acima são exclusivos da demonstração local.

Use **Editar** no painel master para mudar o responsável ou a situação. Inativar ou suspender retira o cardápio do ar e bloqueia a edição pelo responsável. Reativar retoma a publicação anterior. Excluir o restaurante apaga seu cardápio, incluindo os rascunhos. Alterar o caminho exige atualizar os QR codes impressos.

O servidor verifica a sessão e o restaurante em cada operação administrativa. O visitante só recebe pratos publicados de restaurantes ativos. O responsável lê e altera somente o cardápio atribuído à sua conta.

## Fotos e realidade aumentada

No cadastro de um prato, envie uma foto de capa e até 16 fotos adicionais em JPEG, PNG ou WebP. As fotos adicionais aparecem em **Mais fotos** e também servem como referência para fotogrametria. Para publicar RA, produza o modelo em uma ferramenta externa, envie GLB para Android e USDZ para iPhone e informe o diâmetro real. O painel guarda as fotos e publica os modelos enviados. A conversão automática de fotos em 3D não faz parte desta versão.

Os arquivos enviados podem ter até 20 MB cada e somar até 80 MB por envio. O SQLite armazena os arquivos junto ao prato. Quando o prato fica oculto ou o restaurante é suspenso, o servidor bloqueia o acesso público a esses arquivos. Também é possível informar links HTTPS externos ou caminhos da aplicação, como `/fotos/carbonara.webp`.

## QR code e hospedagem

O QR code aponta para o endereço do navegador. No PC local, esse endereço só está disponível no próprio PC. Uma instalação acessível por outros dispositivos precisa servir a interface e a API no mesmo endereço, com Node.js e disco persistente. Publicar apenas `dist/` no Cloudflare Workers não executa a API nem o banco local. Uma implantação inteiramente no Workers requer adaptar o backend para serviços persistentes como D1 e R2.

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
