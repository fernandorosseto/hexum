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
| `inter-latin-variavel.woff2` | Inter Variable 5.3.2 | **texto**: regra de carta, log, tudo que se lê | OFL 1.1 (`LICENSE-Inter.txt`) |
| `cinzel-latin-700.woff2` | Cinzel 700, 5.3.1 | **display**: só o que é CAIXA ALTA e grande | OFL 1.1 (`LICENSE-Cinzel.txt`) |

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

## Só o latino

O subconjunto **latino estendido** dos dois (93 kB somados) saiu na Fase 7.8.
O jogo fala PT e EN, e uma varredura do código inteiro não achou um caractere
sequer fora da faixa `U+0000-00FF` e companhia — o que cai fora (emoji, `═`,
`─`, `≤`, `√`, `←`, `→`) já caía fora das **duas** faixas e sempre foi reserva
do sistema. O que o estendido cobria de verdade era nome de jogador do
Firebase, e ali ele era meia medida: entregava o tcheco e o polonês e deixava
o grego, o cirílico e o japonês na fonte do sistema. Hoje caem todos na mesma
reserva, o que é mais coerente do que cobrir um pedaço arbitrário da Europa.

O ganho é de **disco**, não de rede: o `unicode-range` já impedia o navegador
de baixar o estendido numa página PT/EN. Se um dia o jogo ganhar uma terceira
língua que precise dele, é voltar com o `.woff2` do fontsource e o `@font-face`
correspondente — nada mais.
