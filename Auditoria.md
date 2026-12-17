# Auditoria — o que estava quebrado, e o que a medição desmentiu

> Extraído do `CLAUDE.md` para que ele deixe de ser carregado inteiro em toda
> chamada. Registro histórico: cada defeito encontrado na auditoria e nas fases seguintes, com a correção, mais as tabelas de auto-jogo. Cada item tem teste. Serve para não regredir e para não repetir medição já feita — não para ser lido antes de cada tarefa.

---


Registro do que estava quebrado, para não regredir. Cada item tem teste.

### Motor (`shared/`)

| Problema | Correção |
| --- | --- |
| `cloneGameState` não copiava `language`, então dentro de todo reducer ele era `undefined` — os ~40 textos PT do log de combate eram código morto | o clone copia o campo |
| `hasAnyValidAction` chamava `getUnitCard(cardId) \|\| …`, que **lança** para `art_*`/`spl_*`; o bloco rodava quase todo turno e matava o auto-pass | `tryGetUnitCard` + remoção do bloco de sacrifício, que além disso supunha que `offerCard` dava mana no mesmo turno |
| `playCard` era o único reducer sem checagem de turno | valida `currentTurnPlayerId` |
| Rei morto pelo próprio meteoro dava a vitória a quem conjurou | `cleanupDeaths`, que sempre premia o adversário do Rei que caiu |
| `heal()` não validava dono, classe, turno nem enjoo — um Clérigo do p2 curava unidade do p1 no turno do p1 | validação completa |
| Provocar existia só no helper de UI; `attack()` ignorava | `assertTauntRespected` no motor |
| Coroa do Regente calculava raio 2, mas o ataque checava `dist === 1` | usa o raio de `getFearStatus` |
| Arqueiro e Alquimista atiravam através de paredes e unidades | passaram a exigir linha de visão, como o Lanceiro — **revertido em parte depois**: ver a armadilha da trajetória na §4 |
| Adagas Envenenadas furavam até `invulnerable` | furam Escudo (dano real, por design), não Invulnerabilidade |
| `isValidMovePosition` divergia de `validateMove`: o Corcel sumia dos realces de Rei e Lanceiro | ambos por `maxMoveDistFor` |
| Artefatos empilhavam sem limite (3× Lâmina = +6 de ataque) | sem repetição, máx. `MAX_ARTIFACTS_PER_UNIT` |
| `sort(() => 0.5 - Math.random())` e ids de 5 caracteres | Fisher-Yates e ids por contador |
| Log do medo acumulava entre turnos | `combatLogs` limpo antes da checagem |
| Partida podia não terminar: `drawCard` era no-op com baralho vazio | **derrota por baralho vazio**; `winReason` (`king` / `deckout` / `surrender`) explica o fim na tela de resultado |
| Mão crescia sem limite | **limite de 5 cartas na virada do turno**: `endTurn` para em `END_PHASE` e o jogador escolhe o descarte (`discardCard`) |
| `getValidMoveCoordinates` oferecia casa FORA do tabuleiro: a janela de busca é um losango de raio 3 ao redor da unidade, e para quem está na borda metade dela cai fora. `moveTo` recusava depois ("Destination out of board bounds!") | `isInsideBoard` no helper. Invisível para o humano (o `HexGrid` só desenha o que é de dentro), mas era 15,8% de jogada ilegal na geração da IA, roubando vaga no corte de `ROOT_BREADTH`, que é feito ANTES da filtragem |
| `spl_raio` (Cadeia de Relâmpagos) exigia alvo a ≤5 do Rei só no handler; `getValidSpawnCoordinates` realçava inimigo longe demais e o clique era recusado depois | limite virou `RAIO_MAX_DIST_FROM_KING`, exportado, e os dois lados leem dele |
| O bloqueio de caminho do **Lanceiro** existia só em `validateMove`: com o Corcel (movimento 2) e um inimigo no meio, `isValidMovePosition` acendia a casa e `moveTo` recusava o clique depois — a mesma forma do realce fora do tabuleiro, e a mesma §3.2 | a checagem entrou nas duas. Medido em auto-jogo: 10 de 5589 ofertas de movimento ilegais (0,18%) → 0 de 8194 (0,00%) |
| O **Cavaleiro** atravessava unidade: `validateMove` só cobrava linha reta e alcance, e a Investida só cobrava a casa de CHEGADA. O Lanceiro, com a mesma linha reta, era barrado desde sempre | `bloqueiaCaminho` em `unitBehaviors.ts`, chamada pelo redutor, pelo helper de realce e pela investida; o Amuleto da Ilusão continua passando |
| `getValidSpawnCoordinates` acendia casa de invocação para carta que o jogador não podia pagar, e `playCard` recusava o clique com "Mana insuficiente" | mana entrou no helper. Relatado como "não consigo colocar o Arqueiro" |
| Id de unidade invocada vinha de `Math.random`, e `stateKey` inclui `u.id`: a MESMA invocação a partir do MESMO estado gerava chaves diferentes e a tabela de transposição nunca reaproveitava o ramo | `nextUnitId` (`shared/src/unitIds.ts`), contador que mora no estado (`unitSeq`, copiado no clone) |

### IA (`shared/src/aiEngine.ts`)

A busca não era "imprecisa": era estruturalmente inválida.

- `getPossibleActions`/`simulateAction` **nunca trocavam o turno**. As jogadas do
  oponente lançavam "not your turn", viravam `null`, e o nó devolvia `-Infinity` →
  `+Infinity` no pai. **Toda jogada parecia vencedora.** → ação `END_TURN` + negação
  condicional.
- `evaluateState` **não era soma-zero** (o bônus de influência só era somado para um
  lado): medido `eval(p1) = eval(p2) = 920`. → termo movido para dentro de
  `calculateSideValue`.
- Hash Zobrist só via posição/dono/classe: HP, buffs, mana e mão colidiam na tabela
  de transposição, que ainda era um `Map` global entre partidas, com flag calculada
  depois de `alpha` ser mutado. → chave completa, escopo por busca, flag contra o
  `alpha` original.
- `HEAL` era um tipo de ação que nunca era gerado — o Clérigo era inútil para a IA.
- Null-move pruning passava a vez sem `endTurn` (estado inconsistente) e sem guarda
  de zugzwang. → removido.
- Acrescentado aprofundamento iterativo com orçamento de tempo.

### Cliente

| Problema | Correção |
| --- | --- |
| Dois laços de IA independentes (`useBot` + agendamento de `triggerEndTurn`), cada um com seu guard | `useBot` virou gatilho fino para `runAiTurn`, guard único |
| `runAiTurn` girava para sempre se o motor recusasse uma ação (os wrappers engolem o erro) | limite de ações, deadline e detecção de ação sem efeito |
| `surrender()` dava a vitória a quem desistia no modo solo (`myRole` é `null` fora do PvP) | usa o jogador local |
| `GameOverUI` fixava `winner === 'p1'`: no PvP, quem vencia como convidado via "Derrota" | calcula pelo papel local |
| Fim de partida no PvP expulsava os dois jogadores para o menu antes da tela de resultado | mantém a tela; só volta ao menu quando a sala fecha sem fim de jogo local |
| `decrementTimer` nunca era chamado: o cronômetro ficava congelado em 60s | tick real; ao zerar passa o turno no PvP e apenas para no solo |
| `persist` guardava `currentView`, `lobbyId`, `myRole`, `isPvP`…: um reload reabria sessão PvP morta | persiste só a partida |
| Estado final da animação sobrescrevia ações feitas durante a janela | `actionGuard` + `isResolving` |
| A animação era dona do estado de jogo: o wrapper agendava o resultado num `setTimeout` e qualquer ação na janela o cancelava — o ataque não acontecia, com a ação do atacante já gasta | separação simulação/apresentação: o wrapper aplica o resultado na hora e a animação virou desenho puro; o morto fica na tela por `dyingUnits` |
| Recusa do motor em movimento, ataque e cura parava num `console.warn`: do lado de quem joga o clique não fazia nada, sem uma palavra. É a classe de bug mais cara daqui (§3.5 manda olhar o console justamente por isso) | o motivo vai para o log de combate, como o caminho da carta já fazia |
| A faixa da mão (`pointer-events-auto` de ponta a ponta) cobria as quatro casas da fileira de baixo no desktop — a fileira do Rei do p1. Clique não chegava ao motor: nada acontecia, sem recusa no log | a faixa deixou de receber clique (só a mão recebe) e o tabuleiro reserva a altura dela. Rede nova: `npm run cliques` |
| Unidades do Sandbox nasciam sem `abilityCooldown` (especial sempre disponível) | descoberto ao tipar o store; corrigido |
| `HexMap` montava um `GameState` falso com `as any`, sem `players` nem `sandboxMode` | estado de preview derivado do estado real |
| **O corpo não caía** (7.7): `quedaDeCorpo` existia em `art/motion.ts` e nenhum componente a usava — o morto ficava de pé, inteiro, e sumia de um quadro para o outro. Ligada, o framer-motion escrevia `opacity="0"` como ATRIBUTO no SVG em vez de animar, porque `initial` só vale na montagem e o grupo já estava montado desde que a peça era viva | a queda entrou numa camada de dentro (a de fora carrega a POSIÇÃO) e o grupo remonta por `key` quando a peça vira corpo. Achado em quadro congelado |
| O anel de baque nascia em `scale 0.35`, ou seja, DENTRO da medalha da peça: o impacto existia e não aparecia. E a flecha, com haste de 0,3 de casa e ponta de 7px, lia como poeira no ápice do arco | medidos em quadro congelado e redesenhados; `impacto` passou de 100 para 130ms (o ataque inteiro usa os 250ms do orçamento, e não mais 220) |
| O corpo ficava ~130ms a mais na tela depois de ter terminado de tombar, invisível, com a casa ainda ocupada no desenho | o prazo de `dyingUnits` virou `DURACAO.morte`, não `impacto + morte` |
| `prefers-reduced-motion` só valia para o CSS, e nenhum efeito novo é CSS | `MotionConfig reducedMotion="user"` na raiz, com teste que cobra a fiação |
| O logo do menu e do login era `hexum.png`: 8,9 MB, mais pesado que todo o resto do `dist/` somado, e pintado no par de cor de jogador APOSENTADO (verde e roxo) — a porta de entrada contradizia o tabuleiro | `art/marcaCaminhos.ts` + `art/Logotipo.tsx`: marca e lockup em vetor. `dist/` 9,6 MB → 0,98 MB, e `client/src/assets/` sem raster nenhum (teste cobra zero) |
| `public/favicon.svg` era o raio roxo do template do Vite (9,5 kB), que não é a marca de nada | gerado da mesma geometria por `npm run marca` (705 bytes), com teste que falha se o versionado divergir do código |
| `Logotipo` recebia `largura="100%"` **e** as classes `md:w-[340px] lg:w-[400px] …`: estilo inline ganha de classe, então os cinco pontos de corte eram letra morta e o lockup saía maior no celular (358px) do que no desktop (300px) | ou `largura`, ou classe — nunca as duas. Medido no navegador nos quatro tamanhos: 440 / 440 / 400 / 220 |
| As duas fontes vinham com o subconjunto **latino estendido** (93 kB) para uma UI que fala só PT e EN | saíram. Varrido o código inteiro: nenhum caractere cai na faixa do estendido, e o que cai fora do latino (emoji, `═`, `≤`, `→`) já caía fora das duas |
| A escolha do efeito por classe era uma cadeia de oito `if` escrita DUAS vezes, idêntica: uma para a jogada local (`combatActions`) e outra em `triggerRemoteVfx`, o caminho do PvP. A de feitiço também, e uma das cópias mapeava id de carta para **nome de campo do store em texto** — errar uma letra ali não dava erro nenhum, o feitiço só não desenhava | `art/efeitoMap.ts`: `EFEITO_DE_ATAQUE` e `EFEITO_DE_CARTA`, como dado, lidos pelos dois caminhos. Sete agendadores viraram um (dois deles eram byte a byte o mesmo código) |
| Quinze campos `active*` de efeito no store, enumerados em cinco lugares — e um deles era uma lista de limpeza escrita à mão com NOVE dos quinze: esquecer um deixa o efeito preso na tela para sempre, sem erro de tipo e sem erro de execução. Cinco dos quinze desenhavam o mesmo `Conjuracao variante="bencao"` | um campo, `efeitoAtivo` |
| Dez literais `800`/`1000` de `animationDuration` no caminho dos feitiços e dois `600` na cura não passavam por `DURACAO`: o tabuleiro ficava travado 800–1000ms enquanto o desenho acabava em 520, e a cura segurava a classe CSS 300ms depois de o `@keyframes` terminar | tudo por `DURACAO`/`RITMO`, com varredura que reprova `setTimeout` com número cravado |
| O botão de ATALHOS, que é de TECLADO, aparecia no CELULAR e cobria o meio da primeira carta da mão: o toque não selecionava a carta, sem recusa no log. `BotaoFlutuante` escrevia `display` inline, e estilo inline ganha de classe — o `hidden md:flex` de quem chamava era letra morta | o `display` saiu para a classe, com base `flex` (com `inline-flex` o `hidden` do Tailwind continuava perdendo). `npm run cliques` passou a medir as cartas da mão também |
| A coluna de botões flutuantes do celular começava a 100px do fundo, e a carta da mão tem 131px: a lupa cobria o TOPO da última carta | a coluna subiu para 156px, e a conta virou constante nomeada |
| O painel de detalhe da carta nascia metade FORA da tela no celular, por cima do HUD: `relative` e `fixed` estavam na mesma lista de classes, vencia o `relative`, e `top-1/2 -translate-y-1/2` passava a contar da posição estática. Medido: caixa em y = -132 de 263 de altura | o `position` sai de um lado só. E `estreito` (a leitura de `innerWidth`) ganhou ouvinte de `resize`: congelava no primeiro render, então girar o aparelho deixava o painel no modo errado |
| Tocar quatro vezes numa carta cara enchia o log de `Mana insuficiente.` idêntico, e no celular o painel tem 160px: as cópias empurravam para fora da tela tudo o que tinha acabado de acontecer | linha repetida CONTA (`×6`) em vez de empilhar; de quebra o id da linha virou contador, porque `Math.random` podia repetir `key` |
| O log do fim de turno ainda dizia `Purple's turn ended` — o par de cor de jogador APOSENTADO vivo em texto, enquanto o tabuleiro pinta azul e vermelho | `Red` |

### PvP, autenticação e infraestrutura

| Problema | Correção |
| --- | --- |
| `useAuth` era um mock: uid gerado no initializer do `useState` (diferente por instância do hook e a cada reload) e todo o código de login inalcançável | Auth anônima do Firebase (sem tela de login) + `VITE_AUTH_MODE=firebase` para ligar contas |
| Nenhuma regra de segurança versionada | `firestore.rules`, `firebase.json`, `firestore.indexes.json` |
| Entrar por código lia as 20 salas mais recentes e filtrava no cliente — salas antigas inacessíveis, sem transação, e todo mundo lia partidas alheias | índice `lobbyCodes/{CODE}` + transação; leitura da sala restrita aos participantes |
| `saveMatchResult` escrevia nas estatísticas dos dois jogadores | só o placar do jogador local |
| `initializeApp` não lança com credenciais `undefined`, então o `try/catch` "offline" nunca protegeu nada | validação explícita das variáveis |
| Snapshot remoto era aplicado sem validação | `shouldAcceptRemoteState` recusa escrita fora do turno e estado que volta no tempo |
| `npm run dev` na raiz não existia (o README mandava usar) | scripts na raiz |
| Testes do cliente sem script que os rodasse; `shared/` sem nenhum teste | scripts + suíte de regressão |
| 153 erros de ESLint | zero |
| Sem CI | `.github/workflows/ci.yml` |
| Dois testes de PvP tautológicos (chegavam a afirmar `JSON.stringify(x) === JSON.stringify(x)`) | substituídos por testes da lógica real extraída |
| Bundle único de 868 kB, com o aviso apenas silenciado | code-splitting por vendor (app: 197 kB) |
| Lixo versionado na raiz (`mech*.txt`, `sprite*.txt`, `test_ai*.ts`, `ai_tournament_results.json`) e 4 imagens sem referência | removidos; a cobertura dos scripts virou `selfPlay.test.ts` |

### Encontrado ao rodar o jogo no navegador

Verificação com Chromium/Playwright numa partida real contra a IA — coisas que
typecheck, lint e teste unitário não pegam:

- O baralho é feito de ids `hero_*`, mas a resolução de nome só tratava `unit_*`:
  toda invocação logava o id cru (`Played HERO_LANDSKNECHT`).
- Os logs interpolavam `unit.unitClass`, que é sempre o identificador interno em
  português — no modo inglês saía "The Lanceiro marched...". Agora passa por
  `getClassDisplayName`.

Confirmado no mesmo teste: menu e tabuleiro renderizam, o cronômetro corre
(58s → 54s), a IA avança unidades, invoca tropa, faz oferenda de mana e encerra
o turno, e o único erro de console é o bloqueio TLS do Google Fonts pelo proxy
do ambiente — não é do projeto.

---

### Medido depois, em auto-jogo (e o que isso desmentiu)

A suíte de auto-jogo virou instrumento de medição. O que ela mostrou:

| Afirmação | Veredito |
| --- | --- |
| O reequilíbrio da eval "conserta o adversário solo" | **Falso.** Confronto direto: 45,5% (IC95 38,6–52,4), empate. O ganho foi de bancada — a eval antiga fazia toda partida acabar por rei morto em 12–16 turnos, escondendo o relógio do baralho |
| Buscar por ply de ação é a arquitetura errada | **Falso.** Profundidade 4 vence profundidade 2 em 63,3% (IC95 51,1–75,5). Profundidade converte em força |
| Ordenação de jogadas e determinismo valem pouco | **Falso.** Mesma profundidade, IA nova vence a antiga em 58,3% (n=300) e 59,2% (n=120) |
| Tirar a trapaça da IA (enxergar a mão e o baralho do adversário, e a ordem do próprio) enfraquece a IA | **Falso, nas duas metades.** 200 partidas cada, profundidade 3, lado alternado. Só a mão do adversário escondida: quem espia vence 46,0% (IC95 39,1–52,9). Mão **e** ordem do próprio baralho escondidas: 50,5% (IC95 43,6–57,4). Empate nos dois. A informação oculta não valia força nenhuma — o conteúdo da mão entrava na eval só pelo termo de economia (10 + custo×25, contra ~600 de uma peça), e nos nós do adversário a busca raramente chega fundo o bastante para a carta importar: gasta um ply só para passar o turno. A IA ficou honesta de graça |
| Parar de gerar jogada ilegal e devolver a tabela de transposição à IA vira força | **Falso — vira custo, não força.** 200 partidas, profundidade 3, lado alternado, árbitro único: motor novo vence 50,5% (IC95 43,6–57,4), empate. O que mudou foi o preço: 23,2 → 18,0 ms por jogada em profundidade 3 e 21,0 → 17,1 ms em profundidade 4 (−22% e −19%), com 15,8% → 0,0% de jogada ilegal na geração. Com a eval sendo boa e o corte em `ROOT_BREADTH` = 24, perder ~16% das vagas não custava partida: sobra desconto de tempo, que vira profundidade quando o orçamento aperta |

| Fazer a eval enxergar buffs deixa a IA mais forte | **Falso — e em peso cheio deixa mais FRACA.** Três duelos de 200 partidas, profundidade 3, lado alternado, árbitro único, contra a mesma eval sem termo de buff: peso cheio com escudo somando a cadeia de decaimento, 45,5% (IC95 38,6–52,4); peso cheio com escudo corrigido e fúria/provocar a zero, **43,0% (IC95 36,1–49,9)** — intervalo que NÃO inclui 50, piora real; peso 0,25, 50,5% (IC95 43,6–57,4), empate. Em peso cheio um veneno de 3 turnos vale 336 numa peça de 800 e a IA passa a EVITAR interagir com unidade com buff: não termina a peça envenenada ("já está morrendo") e não ataca a peça com escudo, que é como se tira o escudo. E ordenação aqui é corretude (`INNER_BREADTH` corta DEPOIS de ordenar), então termo grande reembaralha quem sobrevive ao corte. Fica em `BUFF_SCALE` = 0,25: neutro em força, e é o que faz carta nova com buff existente ser entendida pela eval |

Ganho total do cliente, ponta a ponta: **67,5%** (IC95 57,2–77,8) — nova em
profundidade 4 contra antiga em profundidade 3.

> **Ressalva importante:** esses números são todos de `simulateAction`, ou seja,
> do motor. Eles **não** mediam o jogo jogado: no cliente, todo ataque da IA era
> descartado antes de chegar ao tabuleiro (ver a armadilha dos wrappers na §4),
> então nada dessa força era perceptível jogando. Corrigido; medido no navegador
> depois da correção: contra um p1 que só passa a vez, a IA varre o tabuleiro
> até o turno 10. Custo: o turno da IA passou a levar 12–16s de parede, que é o
> tempo das animações das ~8 ações que ela de fato executa.

Custo medido da busca num meio-jogo real, que é o que calibra `AI_DIFFICULTY`:
profundidade 2 = 9ms, 3 = 92ms, 4 = 644ms, 5 = 5,4s por jogada (~7× por ply).

