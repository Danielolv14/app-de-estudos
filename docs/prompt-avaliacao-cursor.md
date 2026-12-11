Quero uma segunda opinião, honesta e específica, sobre o app que está nesta pasta (C:\Projects\Estudos). Avalie se está correto, se está usável e se o código está bom, e me dê ideias do que mudar e de features novas. **Não altere nenhum arquivo do projeto e não faça commit**: só leia, rode o que eu liberar abaixo e escreva o relatório.

## O que é o app
"App de Estudos", um app de desktop (Windows) só para mim: sou aluno da PUC Minas e estudo de terça a sexta à tarde, no PC pessoal. Ele serve para eu focar e não me perder no semestre:
- **Foco:** timer que conta para cima, ligado a uma tarefa do plano, com pausa, meta de horas do dia e uma trava que só deixa encerrar antes da meta digitando uma frase.
- **Bloqueio:** durante a sessão, um serviço do Windows (tarefa agendada como SYSTEM, scripts em `servico/`) bloqueia Instagram e WhatsApp Web pelo arquivo hosts, reinicia o Brave e fecha Steam, Epic, Riot e WhatsApp Desktop.
- **Plano e Calendário:** tarefas por dia, provas com contagem regressiva no topo (cada aviso com a sigla da matéria), lembrete que insiste no horário de estudo.
- **Notas:** calculadora de quanto falta tirar para chegar a 60.
- **IA pelo Claude Code instalado no PC** (`claude -p` em modo restrito, sem chave de API):
  - **Simulado:** gera a prova e corrige pela foto da folha.
  - **Plano de ensino:** lê o PDF e devolve as provas e as aulas, com revisão antes de entrar.
  - **Replanejamento:** mostra o antes e depois para eu aprovar.
  - **Aula (a parte mais nova, a que eu mais quero que você olhe):** a IA faz papel de professor. Ela resume a matéria a partir dos slides do professor (PDFs do Canvas), explica com analogia, fórmulas e exemplo resolvido, aponta as armadilhas e passa exercícios com dica e gabarito escondidos. Eu mando a resposta (texto ou foto), ela corrige e marca o exercício.
- **Canvas da PUC:** lê pela API REST com um token pessoal as matérias, as atividades, as provas, as notas e os PDFs.
- **Constância:** mapa de calor, sequência de dias com a meta cumprida e planejado x feito.
- **Obsidian:** escreve uma nota de resumo no meu vault.

Stack: Electron 45, electron-vite 6, React 19, TypeScript, SQLite via sql.js, Vitest. Comece por `README.md` e `ESPECIFICACAO.md`, depois:
- `src/main`: processo principal. `index.ts` (IPC e janelas), `assistente.ts`, `prompts.ts` e `claude.ts` (IA), `sessao.ts`, `bloqueio.ts`, `canvas.ts` e `sincronia-canvas.ts`, `banco.ts` e `repositorio.ts`.
- `src/shared`: regras puras, tipos e validação do que a IA devolve (`respostas-ia.ts`).
- `src/renderer/src`: as telas (`telas/*.tsx`), os componentes e `estilos.css`.
- `testes`.

## Decisões que já tomei (respeite; só questione se tiver um motivo forte, e diga qual)
- O timer conta para cima (não gosto de Pomodoro), e na pausa o bloqueio continua.
- O bloqueio é pelo hosts, com um serviço SYSTEM instalado uma vez (o único pedido de admin). O Discord fica liberado. Meu navegador é o Brave.
- A IA é o Claude Code do PC, não uma API paga. Nada do que ela devolve entra sem eu revisar.
- O visual é escuro e neutro, com o âmbar só no botão principal, no estado ativo e nas contagens. A cor da matéria aparece só como bolinha ou traço fino, e toda cor é token no `:root` do `estilos.css`.
- O token do Canvas só é colado em Ajustes e fica criptografado (safeStorage).

## Cuidados (importante)
- O app de verdade está instalado e aberto neste PC, com os meus dados reais em `%APPDATA%\App de Estudos`, e o serviço de bloqueio está instalado. **Nunca rode o app sem `--dados` apontando para uma pasta temporária e sem `--sem-bloqueio`**, senão você mexe nos meus dados ou bloqueia o meu PC.
- Não rode `npm run instalador`, não clique em "Instalar o bloqueio" nem em "Remover", e não conecte o Canvas.
- Não dispare tarefas de IA de verdade (Testar, Gerar simulado, Preparar a aula, Mais exercícios, mandar pergunta ao professor). Elas gastam a minha assinatura. Para ver essas telas, use o modo de captura com dados falsos, abaixo.

## Como rodar (terminal PowerShell, na raiz do projeto)
Este projeto usa o Node 24, que não é o meu Node global:
```powershell
$env:PATH = "C:\Users\danie\AppData\Local\nvm\v24.14.0;$env:PATH"
npm test            # 96 testes
npm run typecheck
npm run build
```
Prints de todas as telas, com dados falsos (inclui uma sessão rodando, um simulado corrigido, o Canvas conectado e uma aula de Cálculo com conversa). O app abre, tira os prints e fecha sozinho:
```powershell
$t = Join-Path $env:TEMP "avaliacao-app"
Remove-Item -Recurse -Force $t -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force "$t\dados" | Out-Null
npx electron . --captura="$t\prints" --dados="$t\dados" --agora=2026-11-10T15:12 --captura-sessao --captura-ia --disable-features=CalculateNativeWinOcclusion --disable-backgrounding-occluded-windows --disable-renderer-backgrounding
```
Os PNGs ficam em `$t\prints`; abra e olhe cada um. Para usar o app à mão (sem IA, sem bloqueio, com os dados de exemplo do semestre):
```powershell
New-Item -ItemType Directory -Force "$t\livre" | Out-Null
npx electron . --dados="$t\livre" --sem-bloqueio
```
Feche pelo ícone da bandeja (botão direito, Sair), porque fechar a janela só minimiza.

## O que avaliar
1. **Corretude:** procure bugs e casos de borda e, quando der, confirme com um teste ou rodando o app. Alguns lugares onde eu olharia:
   - a sessão sobrevivendo a PC desligado, suspensão e virada da meia-noite;
   - a meta e a trava;
   - as migrações do banco (`atualizarEsquema` em `banco.ts`);
   - a validação do que a IA devolve;
   - a sincronia do Canvas duplicando ou ligando errado;
   - a Aula: duas ações ao mesmo tempo, o que acontece se a IA falhar no meio, apagar uma aula, fotos;
   - a sigla da matéria (`src/shared/sigla.ts`);
   - o serviço de bloqueio (scripts PowerShell): falhar e deixar o PC bloqueado, ou deixar furar.
2. **Usabilidade:** siga o meu dia: abrir o PC, aparece o lembrete, começo a sessão, estudo com a Aula, faço os exercícios, encerro com o check-in, olho a Constância. Diga:
   - onde trava, onde tem clique demais e onde o texto confunde;
   - se os estados vazios, de erro e de carregamento ajudam;
   - como fica numa janela pequena (o mínimo é 1000 px);
   - o que dá para fazer pelo teclado.
   - Na Aula: o formato ajuda a estudar de verdade? O prompt em `src/main/prompts.ts` (`pedidoAula`, `pedidoProfessor`) vai gerar um bom material? O que você mudaria nele?
3. **Código:**
   - organização e tamanho dos arquivos (`index.ts` e `estilos.css` estão grandes);
   - tipos, IPC entre as telas e o processo principal, duplicações;
   - o que falta testar.
4. **Segurança e privacidade:**
   - o token do Canvas e o modo restrito do Claude Code;
   - o que o IPC expõe para as telas;
   - caminhos de arquivo vindos da tela;
   - o script que roda como SYSTEM.
5. **Ideias:** features novas e mudanças que fariam diferença para um aluno que precisa passar em Cálculo e Arquitetura de Computadores até 11/12 e vai continuar usando o app nos próximos semestres. Já está pedido, mas ainda não foi feito: o bloqueio agendado, com Ajustes travado durante o bloqueio. Ficaram de fora de propósito: o caderno de erros e o contador de tentativas (pode argumentar se achar que valem).

## Formato do relatório
Escreva em português simples e salve em `docs/avaliacao-cursor.md` (é o único arquivo que você pode criar). No chat, mande só o resumo e o top 5. O relatório deve ter:
1. **Resumo** em até 5 linhas, com uma nota de 0 a 10 para corretude, usabilidade e código, e o porquê de cada uma.
2. **O que está bom**, curto.
3. **Problemas**, numa tabela com:
   - a gravidade (alta, média ou baixa);
   - onde (`arquivo:linha` ou a tela);
   - o que acontece;
   - como reproduzir;
   - a sugestão de correção;
   - se está "confirmado" (você rodou ou testou) ou é "suspeita" (só lendo o código).
4. **Usabilidade, tela por tela**, com o que mudar.
5. **Features novas:** para cada uma, o problema que resolve, como funcionaria, o impacto (alto, médio ou baixo) e o esforço (P, M ou G).
6. **Melhorias técnicas.**
7. **Top 5 para fazer primeiro**, em ordem.

Seja direto: não elogie à toa e não invente. Se não conseguiu verificar algo, diga que não verificou.
