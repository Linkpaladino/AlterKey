# AlterKey

*Controle ágil de tokens, sombras dinâmicas e personagens reutilizáveis para o Owlbear Rodeo.*

[English](README.md) | **Português (Brasil)**

AlterKey é uma extensão para o Owlbear Rodeo desenvolvida para simplificar o gerenciamento de tokens durante as sessões. Alterne as imagens dos personagens com atalhos de teclado, espelhe tokens, dê vida às cenas com sombras dinâmicas e salve personagens preparados em uma biblioteca reutilizável.

## Funcionalidades

- **Espelhamento:** espelhe tokens horizontalmente pelo teclado ou pelo menu contextual.
- **Variações de tokens:** alterne entre até oito imagens por token, cada uma com sua própria escala.
- **Sombras dinâmicas:** projete sombras baseadas nas silhuetas dos personagens, com configurações de iluminação globais por cena e individuais.
- **Biblioteca de tokens:** salve e reutilize personagens preparados, preservando variações, configurações de sombra e anexos compatíveis.
- **Seleção múltipla e Copiar / Colar:** aplique atalhos a vários tokens e reutilize conjuntos de variações.
- **Configurações da sala:** ative ou desative recursos, escolha inglês ou português brasileiro e utilize os temas claro e escuro do Owlbear Rodeo.

## Instalação

Adicione o AlterKey à sua conta do Owlbear Rodeo utilizando a URL do manifesto:

```text
https://alter-key.vercel.app/manifest.json
```

A URL disponibiliza a versão atualmente publicada.

## Controles rápidos

Pressione `V` para ativar a ferramenta AlterKey. Com a ferramenta ativa, utilize os seguintes atalhos nos tokens de imagem selecionados:

| Atalho | Ação |
| --- | --- |
| `V` | Ativar o AlterKey |
| `1` | Espelhar os tokens selecionados |
| `2–9` | Alternar para o slot de variação correspondente |
| `Shift + Clique` | Adicionar ou remover um token da seleção |

### Espelhamento e seleção múltipla

Selecione um ou mais tokens de imagem e pressione `1` para espelhá-los horizontalmente. A opção **Espelhar** também está disponível no menu contextual.

Com a ferramenta AlterKey ativa, segure `Shift` e clique nos tokens para montar ou modificar a seleção. Os atalhos de espelhamento e variações podem então ser aplicados aos tokens selecionados em conjunto.

![Seleção múltipla de tokens com o AlterKey](docs/images/multi-selection.png)

## Variações de tokens

Cada token pode armazenar até oito variações de imagem, incluindo sua imagem base. Utilize os atalhos `2–9` ou clique nas miniaturas da seção **Variações** no menu contextual do token. A variação ativa fica destacada.

![Painel de variações do AlterKey](docs/images/variants.png)

### Gerenciamento de variações

O mestre (GM) pode adicionar imagens da biblioteca de recursos do Owlbear, reordenar as variações arrastando seus cartões e remover variações extras que não estejam ativas.

- O slot `2` é a variação base e fica protegido por padrão.
- Os slots `3–9` armazenam as variações adicionais.
- Ative **Reordenar variação base** nas configurações da sala para trocar outra variação com o slot `2`. A base anterior passa para o outro slot e se torna uma variação extra comum.
- Alterne para outra variação antes de remover uma variação extra ativa.

### Escala individual e sincronização de imagens

Cada variação mantém sua própria escala. Novas variações herdam inicialmente a escala da base; redimensionar manualmente o token atualiza somente a variação ativa. A troca de imagens preserva a orientação atual do espelhamento.

![Alternância entre variações com escalas diferentes](docs/images/variant-scale.gif)

A ação nativa **Replace Image** (Substituir imagem) do Owlbear Rodeo também pode atualizar a variação ativa. Para proteger as variações durante trocas rápidas, o AlterKey não sobrescreve automaticamente o slot ativo com uma imagem já cadastrada em outro slot.

### Copiar / Colar

O mestre pode utilizar **Copiar variações** e **Colar variações** no menu contextual para transferir as variações extras (`3–9`) para um ou mais tokens de destino, preservando suas escalas individuais. Cada destino mantém sua própria variação base no slot `2`. Se a imagem atual deixar de fazer parte do novo conjunto de variações, o token retorna à imagem base.

## Sombras dinâmicas (Dynamic Shadows)

Adicione sombras projetadas que acompanham a silhueta dos personagens quando os tokens são movimentados, rotacionados, redimensionados, espelhados ou têm suas variações alteradas.

![Ajuste das sombras dinâmicas e troca de variação de um token](docs/images/dynamic-shadows.gif)

> **Para melhores resultados:** utilize tokens humanoides de corpo inteiro, com fundo transparente e silhueta bem definida, especialmente na região dos pés. Tokens circulares ou em formato de moeda, como os tokens padrão do Owlbear Rodeo utilizados nas demonstrações, também funcionam, mas suas sombras acompanham o contorno circular da imagem. Em tokens humanoides, o efeito de sombra projetada sobre o chão tende a ser mais natural.

### Adicionando uma sombra

1. Ative **Sombras dinâmicas** nas configurações da sala do AlterKey.
2. Clique com o botão direito em um token de personagem e selecione **Alternar sombra**.
3. Movimente o token ou alterne sua variação para ver a sombra acompanhá-lo.

### Iluminação da cena

Abra **Configurar sombras da cena** no painel do AlterKey para ajustar a iluminação compartilhada da cena atual.

![Configurações globais de sombra da cena](docs/images/shadow-settings.png)

Os controles incluem direção, comprimento, opacidade, suavidade, deslocamento vertical e sombra de contato. Utilize **Restaurar padrão** para voltar às configurações iniciais.

### Sombras individuais

Escolha **Configurar sombra** no menu contextual de um personagem para personalizar sua sombra de forma independente:

| Modo | Comportamento |
| --- | --- |
| **Global** | Utiliza as configurações de iluminação da cena atual. |
| **Individual** | Utiliza configurações personalizadas para o token. |
| **Desativada** | Desativa a sombra, preservando os ajustes individuais. |

As alterações são exibidas em uma prévia local. Clique em **Salvar** para aplicá-las ou em **Cancelar** para descartá-las. Personagens ocultos podem manter suas sombras: elas ficam visíveis para o mestre, mas não para os jogadores.

## Biblioteca de tokens (Token Library)

Prepare um personagem uma única vez, salve-o como favorito e reutilize-o em outras cenas sem precisar reconstruir suas configurações do AlterKey.

![Biblioteca de tokens com personagens salvos](docs/images/token-library.png)

### Salvar e reutilizar um personagem

1. Clique com o botão direito em um token de personagem independente e selecione **Salvar na biblioteca**. Você também pode selecionar um personagem e utilizar **Salvar selecionado** dentro da biblioteca.
2. Abra a **Biblioteca de tokens** pelo painel do AlterKey.
3. Encontre um favorito e clique em **Inserir** para criar uma cópia independente no centro da área atualmente visível da cena.

![Salvando e reutilizando um personagem com variações e configurações de sombra](docs/images/token-library.gif)

Os favoritos preservam a imagem do personagem, nome, variações, escalas individuais, espelhamento, configurações de sombra e outras propriedades compatíveis do token. Anexos diretos compatíveis também são preservados, incluindo imagens estáticas e animadas (como GIF ou WebM), formas e rótulos suportados, além de anéis compatíveis do Colored Rings. Anexos de outros anexos, efeitos não suportados e metadados arbitrários de extensões de terceiros não são copiados.

Cada inserção cria um novo token independente e novas cópias de seus anexos compatíveis. Sombras no modo Global utilizam a iluminação da cena de destino.

### Organização dos favoritos

Os favoritos são organizados em ordem alfabética e podem ser pesquisados ou filtrados por categoria. Utilize as ações dos cartões para editar o nome na biblioteca ou a categoria, duplicar, exportar ou excluir um favorito.

Para substituir as configurações de token armazenadas em um favorito, selecione o personagem atualizado na cena, abra a edição do favorito e marque **Substituir as configurações pelo personagem selecionado na cena** antes de salvar. Cópias inseridas anteriormente continuam independentes.

### Importação e exportação

Exporte favoritos individualmente pelos cartões ou utilize **Backup da biblioteca** para exportar toda a coleção em um arquivo JSON. Na importação, escolha entre ignorar favoritos com IDs correspondentes, substituir duplicados ou manter as duas cópias e, em seguida, confirme a operação.

Os favoritos são armazenados localmente no navegador (IndexedDB), separados pelo ID do jogador no Owlbear. Eles ficam disponíveis entre cenas no mesmo navegador e origem da extensão, mas não são sincronizados automaticamente entre navegadores ou contas.

**Importante:** os backups contêm as configurações e URLs das imagens, não os arquivos de imagem em si. Os recursos precisam permanecer acessíveis para serem exibidos corretamente após a importação. Importe apenas backups confiáveis e exporte uma cópia antes de limpar os dados do navegador ou trocar de navegador.

## Configurações da sala

Abra o AlterKey pela barra de extensões para acessar suas configurações.

![Configurações da sala do AlterKey](docs/images/settings.png)

O mestre pode ativar ou desativar Espelhar, Variações, Copiar / Colar, Reordenar variação base, Sombras dinâmicas e Biblioteca de tokens. A reordenação da base fica desativada por padrão; os demais recursos ficam ativados por padrão. Desativar as sombras ou a biblioteca não exclui as configurações nem os favoritos salvos.

O painel também permite que o mestre escolha o idioma da interface na sala (English ou Português (Brasil)). O inglês é o idioma padrão. O AlterKey acompanha os temas claro e escuro do Owlbear Rodeo.

## Permissões

Jogadores podem espelhar tokens e alternar variações quando o Owlbear Rodeo concede permissão para atualizar esses tokens. Gerenciar variações, reordenar, copiar e colar, alterar configurações da sala, gerenciar sombras e administrar a biblioteca são operações exclusivas do mestre. Os jogadores podem visualizar as configurações da sala, mas não alterá-las.

## Desenvolvimento

O AlterKey utiliza JavaScript puro, o SDK do Owlbear Rodeo e Vite.

Requisitos: Node.js 20.19.x ou 22.12+ (consulte [`package.json`](package.json) para a faixa de versões suportadas) e npm.

```bash
npm install
npm run dev
```

Para testes locais, instale `http://localhost:5173/manifest.json` no Owlbear Rodeo.

Execute os testes automatizados de regressão e gere a compilação de produção:

```bash
npm test
npm run build
```

Os arquivos de produção são gerados em `dist/`. O teste nativo do IndexedDB pode ser executado separadamente abrindo `http://localhost:5173/scripts/verify-library-storage.html` enquanto o servidor de desenvolvimento estiver ativo.

Consulte [Arquitetura](docs/ARCHITECTURE.md), [Testes](docs/TESTING.md), [Publicação](docs/RELEASE.md) e o [Histórico de alterações](CHANGELOG.md) para mais informações.

## Agradecimentos

O AlterKey foi inspirado, em parte, pelo **[Chargr](https://github.com/MissingLinkDev/changr)**, uma extensão do Owlbear Rodeo que ajudou a moldar a ideia original de alternar rapidamente as imagens dos tokens. O AlterKey é um projeto independente e não possui vínculo com o desenvolvedor do Chargr, nem é mantido por ele.

## Autor e licença

Criado por **Linkpaladino**. Distribuído sob a [licença MIT](LICENSE).
