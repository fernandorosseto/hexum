# Jogar com um amigo — o passo a passo

Este arquivo é operacional: o que fazer, na ordem, para dois amigos jogarem.
A discussão de *por que* o PvP é construído assim (commit-reveal, o que ainda
dá para trapacear, o que só servidor resolve) está no `CLAUDE.md` §4 e §7 e no
`Armadilhas.md`.

> **Antes de qualquer coisa:** o jogo roda offline sem configuração nenhuma —
> solo contra a IA e o Simulador. Nada abaixo é necessário para isso. Só o
> "Jogar com um amigo" depende do Firebase.

---

## 0. Ensaie na sua máquina, sem tocar na nuvem

Vale a pena fazer isto primeiro: é grátis, não gasta cota, não exige conta e
pega a maior parte dos problemas.

```bash
npm run pvp        # roda uma partida inteira sozinho, host e guest, e relata
```

Sobe os emuladores do Firebase (Firestore + Auth), aplica o `firestore.rules`
versionado — **as mesmas regras que vão para produção** — abre dois navegadores
com dois logins anônimos diferentes, cria a sala, entra pelo código, fecha o
acordo de semente, joga de um lado, passa o turno, joga do outro, e confere que
os dois clientes continuam com o mesmo tabuleiro. Precisa de Java (o emulador)
e do Chromium do Playwright.

Para jogar você mesmo, nas suas duas abas:

```bash
npm run pvp:mao    # sobe os emuladores e o site; abra http://localhost:4173
```

Abra uma aba normal e uma **anônima** (a mesma aba daria o mesmo login, e o
host não pode ser o guest). Crie a sala numa, entre pelo código na outra.

---

## 1. O projeto no Firebase

[console.firebase.google.com](https://console.firebase.google.com) → **Adicionar
projeto**. Não precisa de Analytics. **Não precisa do plano Blaze** — o PvP de
hoje roda inteiro no plano gratuito (Spark), porque não usa Cloud Functions.

## 2. Ligar o login anônimo

**Authentication** → **Get started** → aba **Sign-in method** → **Anonymous** →
ativar.

> Este é o passo que mais se esquece, e ele tem um sintoma próprio: a sala
> mostra *"O Firebase está configurado, mas esta sessão não conseguiu entrar"*.
> O jogo continua jogável offline; só o PvP não sai do lugar.

## 3. Criar o Firestore

**Firestore Database** → **Criar banco de dados** → escolha a região mais perto
de vocês (`southamerica-east1` para o Brasil). O modo que o console oferece
(teste ou produção) **não importa**: o passo 5 sobrescreve as regras.

## 4. Pegar as credenciais

**Configurações do projeto** (engrenagem) → **Seus apps** → ícone **`</>`** (Web)
→ registre o app. O console mostra um `firebaseConfig`. Copie
`client/.env.example` para `client/.env` e preencha:

```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=seu-projeto.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=seu-projeto
VITE_FIREBASE_STORAGE_BUCKET=seu-projeto.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=1:...:web:...
VITE_AUTH_MODE=guest
```

Estas credenciais **não são segredo** — toda app web do Firebase as expõe, e é
por isso que as regras de segurança existem. O que protege a partida é o
passo 5, não o sigilo da `apiKey`.

> **NUNCA** defina `VITE_FIREBASE_EMULADOR` fora do
> `client/.env.emulador`: o app passaria a falar com `127.0.0.1` e pareceria
> simplesmente offline.

## 5. Publicar as regras — não pule

```bash
npx firebase login
npx firebase use --add          # escolha o seu projeto
npx firebase deploy --only firestore:rules
```

Sem isto, uma de duas coisas acontece, e nenhuma é jogar:

- regras de **produção** (o padrão novo): tudo é recusado, e a sala diz
  *"O servidor recusou o pedido"*;
- regras de **teste**: tudo é liberado por 30 dias para qualquer pessoa na
  internet, e depois tudo é recusado de uma vez, no meio de uma partida.

O `firestore.rules` versionado é o que garante que ninguém de fora lê a sua
sala, que ninguém escreve no lugar de outro, e que o compromisso de semente não
é reescrito depois de publicado. Ele tem suíte própria: `npm run test:rules`.

## 6. Publicar o site

As mesmas seis variáveis `VITE_FIREBASE_*` precisam existir **no ambiente do
deploy**, não só no seu `.env` — na Vercel é *Settings → Environment Variables*.
Variável adicionada depois do último build não entra sozinha: **refaça o
deploy**.

## 7. Jogar

Um de vocês: **Jogar com um amigo** → **CRIAR SALA** → dite o código de 6
letras (ele não tem `I`, `O`, `0` nem `1`, justamente para ser ditado por voz).
O outro: **Jogar com um amigo** → aba **ENTRAR** → digita o código.

Os dois esperam alguns instantes enquanto o acordo de semente fecha — é isso que
a tela está dizendo quando fala em "acertando o embaralhamento" — e a partida
começa nos dois ao mesmo tempo.

---

## Quando não funcionar

### Abra `/status` primeiro

`https://<seu-site>/status` responde, linha por linha, onde está o problema —
sem abrir o console e sem mandar print:

- **Credenciais do Firebase** — estão neste build? Se faltam, ela lista quais.
- **Projeto do Firebase** — mostra **com qual projeto este build fala**. Tem
  que ser o mesmo onde você publicou as regras (passo 5) e ligou o login
  anônimo (passo 2). Apontar para outro projeto tem exatamente o mesmo
  sintoma de regra errada, e é o engano mais difícil de ver de fora.
- **Login anônimo** — a sessão entrou de verdade?
- **Criar e apagar uma sala** — atrás de um botão, porque escreve no banco.
  Passou aqui, o PvP funciona.

É também o que mandar para quem estiver com problema: "abre /status e me diz
o que aparece" vale mais que uma foto da tela.

### A sala também diz o motivo

Cada frase corresponde a uma causa, e só uma:

| O que a tela diz | O que é | Onde consertar |
| --- | --- | --- |
| "Esta versão não tem as credenciais do Firebase" | o build não tem as `VITE_FIREBASE_*` | passo 4, e no deploy o passo 6 (refazer o build) |
| "não conseguiu entrar… provedor Anônimo" | login anônimo desligado | passo 2 |
| "O servidor recusou o pedido" | regras não publicadas, ou publicadas erradas | passo 5 |
| "Não foi possível chegar ao servidor" | rede, bloqueador, serviço fora | tente de novo |
| "Algo falhou no caminho até o servidor" | não classificado | o console do navegador tem o erro original |
| "Esta sala não passou na conferência" | o acordo de semente não bate | peça uma sala nova (e veja o §4 do `CLAUDE.md`) |

Se o sintoma não estiver nessa lista, o console do navegador (F12) tem o erro
com o motivo entre parênteses: `[pvp] falha ao criar sala (permissao)`.

---

## O que ainda NÃO está resolvido

Para jogar com um amigo, nada disto atrapalha. Para um ranking, atrapalha tudo.

1. **O adversário consegue ver a sua mão** se souber mexer no navegador. Os dois
   clientes montam a partida inteira a partir da semente acordada, então cada um
   tem o baralho do outro na memória. Não é o documento que vaza — é a
   construção.
2. **Um cliente adulterado ainda publica o estado que quiser.** A validação de
   snapshot barra o óbvio (escrita fora do turno, estado que volta no tempo),
   mas não um estado plausível e mentiroso.
3. **Abandono não se arbitra.** Quem fecha a aba simplesmente some, e o acordo
   de semente tem o mesmo buraco: o host pode calar na hora de revelar, depois
   de já ter visto a metade do adversário.
4. **O relógio de xadrez é contado por cada cliente.** Um cliente adulterado
   mente sobre o próprio tempo.

Os quatro têm a mesma correção: um servidor que resolva as jogadas (a dívida 1
do `CLAUDE.md`). O 1 e o 4 têm atalho sem servidor — semente de baralho por
jogador com auditoria no fim, e tempo derivado de `serverTimestamp()` —; o 2 e
o 3 não têm.
