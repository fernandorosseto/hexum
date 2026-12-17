# Fontes

Hospedadas AQUI, não no Google Fonts.

O `index.css` começava com
`@import url('https://fonts.googleapis.com/css2?family=Inter...')`: uma
requisição externa, bloqueante (um `@import` no topo do CSS atrasa o primeiro
render), que entrega o IP de quem joga a um terceiro e derruba a tipografia
inteira quando a rede do jogador bloqueia o domínio — era o único erro de
console que sobrava na verificação de navegador da auditoria (§6 do CLAUDE.md).

| Arquivo | Família | Papel | Licença |
| --- | --- | --- | --- |
| `inter-latin-variavel.woff2`, `inter-latin-ext-variavel.woff2` | Inter Variable 5.3.2 | **texto**: regra de carta, log, tudo que se lê | OFL 1.1 (`LICENSE-Inter.txt`) |
| `cinzel-latin-700.woff2`, `cinzel-latin-ext-700.woff2` | Cinzel 700, 5.3.1 | **display**: só o que é CAIXA ALTA e grande | OFL 1.1 (`LICENSE-Cinzel.txt`) |

Tirados dos pacotes `@fontsource-variable/inter` e `@fontsource/cinzel`, só os
subconjuntos latino e latino estendido — o português precisa dos dois (ã, ç,
õ estão no latino; o estendido cobre o resto). Os `unicode-range` do
`index.css` são os mesmos do fontsource, então o navegador só baixa o
estendido se a página de fato usar um caractere dele.

**Cinzel não serve para número nem para nome de carta**, e isso foi medido numa
amostra lado a lado: é uma capitular romana inscricional, as minúsculas são
versaletes e "Executioner Blade" fica mais difícil de varrer que em Inter; os
algarismos saem com desenho de texto e o relógio do HUD (`4:58 / 5:00`) perde
legibilidade. Ela existe para `TIPO.familia.display`, que é título de tela,
cabeçalho e rótulo de faixa — e é aí que ela paga, porque é a única coisa na
tela que diz "gravado em metal" sem desenhar nada.
