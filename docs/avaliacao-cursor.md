# Avaliação do App de Estudos (Cursor, 10/11/2026)

Segunda opinião. Nenhum arquivo do app foi alterado. Rodei `npm test` (96/96), `npm run typecheck`, `npm run build` e a captura com `--dados` temporário + `--captura` (que já liga `modoTeste` e não toca no bloqueio nem nos dados reais). Olhei os 18 PNGs em `%TEMP%\avaliacao-app\prints`.

**Não verifiquei:** o sono real do PC, a trava digitada à mão, a janela em 1000 px ao vivo, o lembrete (a captura não usou `--captura-lembrete` nem `--captura-trava`), uma chamada de IA de verdade, o Canvas de verdade, nem o serviço SYSTEM contra o `hosts` real. O serviço foi conferido pelo teste que roda o `.ps1` num `hosts` falso, e pelo código.

---

## 1. Resumo

O app está usável e o núcleo (timer para cima, pausa com bloqueio, meta, trava, revisão antes da IA entrar, token do Canvas cifrado) está certo e testado. O que mais atrapalha no dia a dia é o timer contar o sono do PC como estudo, e o bloqueio poder furar ou ficar preso por um `pedido.json` ruim ou pelo serviço morto. A Aula já tem o formato certo para estudar Cálculo; o prompt e o gabarito a um clique enfraquecem o estudo. Notas: **corretude 7/10** (regras e recuperação no boot estão sólidas; sono do PC e fail-open do bloqueio são furos reais), **usabilidade 7,5/10** (Foco, Aula, Notas e Simulado estão claros; Calendário e Constância escondem o que importa; teclado quase não existe), **código 8/10** (regras puras, tipos e testes da IA/sessão acima da média; `index.ts` e `estilos.css` inchados, Canvas sem teste).

## 2. O que está bom

- Timer, pausa, meta, trava e recuperação depois de desligar o PC: regras puras em `src/shared/regras.ts`, cobertas pelos testes. Pausar não desbloqueia. Encerrar antes da meta pede a frase e bloqueia colar (`Encerrar.tsx`).
- Nada da IA entra sem revisão (simulado, plano de ensino, replanejamento, Canvas). O JSON passa de novo por `respostas-ia.ts`. Claude Code em `--restricted`, `--tools Read`, sem `CLAUDE*`/`ANTHROPIC*` no ambiente.
- Token do Canvas só em Ajustes, `safeStorage` (DPAPI), nunca no estado da tela, no log, no vault nem no erro. Sandbox e `contextIsolation` ligados. CSP apertada.
- Serviço SYSTEM: domínio validado por regex, sempre `0.0.0.0`/`::`, políticas de Tor/DoH fixas no script. Teste cobre IP malicioso no pedido.
- Visual: paleta em tokens no `:root`, âmbar só no que importa, cor da matéria como bolinha/traço. O visor do Foco e o mini-timer estão prontos.
- Aula: ordem de estudo, partes com analogia + fórmula + exemplo escondido, armadilhas, exercícios com origem/nível/dica, professor que marca o exercício, check-in da sessão já sai preenchido. O Markdown no vault põe o gabarito no fim, melhor que a tela.
- Notas: a frase (“precisa de 39 dos 60 em jogo”) e a régua até 60 são o recado certo para a P3.

## 3. Problemas

| Gravidade | Onde | O que acontece | Como reproduzir | Correção | Status |
|---|---|---|---|---|---|
| Alta | `src/shared/regras.ts:43-45`, `src/main/sessao.ts:108-113`, `src/main/index.ts` (não há `powerMonitor`) | Com o app aberto, o sono/hibernação do PC entra no timer como estudo. O batimento de 30 s, depois do pulo, grava um horário novo, então a recuperação posterior também “come” o sono. | Iniciar sessão → Sleep 10 min → acordar. O visor, a meta, a trava e a Constância ganham esses 10 min. Fechar o app no sleep e reabrir **não** tem o bug (`recuperar` corta no batimento). | No `suspend`, gravar batimento e `salvarAgora()`. No `resume` (ou se `agora - batimento` > ~2 min), tratar como `recuperar`: pausar e contar só até o último batimento. | Suspeita (lógica do relógio de parede; nenhum teste simula o processo vivo no pulo). Desligar o PC está **confirmado** pelos testes. |
| Alta | `servico/servico-bloqueio.ps1:46-48` e `:142-143` | JSON ausente ou ilegível em `pedido.json` vira “não bloquear”. O usuário comum tem permissão de escrita nessa pasta. Um arquivo corrompido, um editor que salvou lixo, ou alguém apagando o pedido **tira o bloco do hosts**. | Sessão bloqueada → salvar lixo em `C:\ProgramData\AppDeEstudos\pedido.json` → em ~1 s o Instagram volta. | Pedido ilegível = manter o último pedido válido (fail-closed). Só desbloqueia com `bloquear: false` bem formado. Teste para JSON malformado (hoje o teste só cobre “sem pedido e sem bloco”). | Confirmado no código. Não disparei contra o `hosts` real. |
| Alta | `src/main/bloqueio.ts:179-183`, `servico-bloqueio.ps1:147-156` | Encerrar a sessão só escreve o pedido e espera 6 s. Se o serviço estiver parado, `desligar()` ignora a falha, a UI acha que liberou, o `hosts` continua. O contrário do item acima: PC preso. | Sessão ligada → parar a tarefa `\App de Estudos\Bloqueio` → Encerrar. Instagram segue no `hosts`. | Se `pedir(false)` falhar, aviso visível e botão “Forçar liberar” (com admin, ou documentar o desinstalar). Não fingir sucesso. | Confirmado no código. Não parei a tarefa real. |
| Média | `src/main/sessao.ts:63, 115-128` vs `src/renderer/src/telas/Foco.tsx:42-43` | A sessão guarda o dia do **início**. A trava usa esse dia; a barra do Foco usa `hoje` do calendário. À meia-noite a sessão some da barra (“Hoje: 0 min”), a trava ainda cobra a meta de ontem, e a frase fala “hoje” com a prova um dia mais perto. Não dá para abrir sessão de hoje enquanto essa vive. | Sessão 23:50 → esperar 00:10. Olhar Foco vs Encerrar. | O mínimo: Foco, trava e frase usam o mesmo `dia` (o da sessão). Melhor: à meia-noite pausar, fechar o saldo no dia velho e oferecer sessão nova. | Suspeita (nenhum teste atravessa 00:00). |
| Média | `src/main/sessao.ts:85-92, 141-150` | Trocar a tarefa no meio **não** muda matéria/tarefa gravadas na linha da sessão. Encerrar com “terminei a tarefa” marca a **nova**. Histórico numa matéria, check-in em outra. | Foco → começar A → clicar B na lista → Encerrar marcando feita. | Ou `fecharSessao` grava os ids atuais, ou “marcar feita” usa o id original, e a UI diz isso. | Suspeita (não há teste de `trocarTarefa`). |
| Média | `src/main/index.ts:301`, `Ajustes.tsx:97-118` | As listas de sites/apps/pastas se editam no meio da sessão. Tirar `web.whatsapp.com` e salvar fura o bloqueio. Já está na spec como não feito (vem com o bloqueio agendado). No print de Ajustes, com sessão rodando, o botão **Salvar as listas** está âmbar e clicável; **Remover** está desabilitado, **Reinstalar** não. | Sessão ligada → Ajustes → apagar um domínio → Salvar. | Travar as três listas (e a agenda, quando existir) enquanto houver bloqueio. Reinstalar também deveria recusar com sessão aberta. | Confirmado no print `ajustes.png` e no código. |
| Média | `src/renderer/src/telas/Aula.tsx:720-732` | `mandar()` só recusa se `respondendo` (estado que chega com debounce de 30 ms). Ctrl+Enter duas vezes: o segundo volta “já está trabalhando”, zera `enviando` e mostra erro, enquanto o primeiro ainda corre. A bolha otimista some. O mesmo furo em Preparar a aula (sem flag local). No main a fila **é** uma por vez (`assistente.ts:124-128`). | Na conversa, Ctrl+Enter duas vezes rápido. | `if (enviando \|\| respondendo) return`; desabilitar o botão com `!!enviando`. | Confirmado no código. Não cliquei duas vezes no app (a captura não dispara IA). |
| Média | `src/main/assistente.ts:474-476` | As fotos da resposta são copiadas **antes** do Claude. Se a IA falhar ou cancelar, a conversa não grava (certo, testado), mas `aulas/{id}/resposta-{marca}-*.jpg` fica. Cada retry copia de novo. | Mandar foto → Cancelar no banner. Abrir a pasta da aula. | No `catch`/`finally`, apagar os arquivos dessa `marca` se a conversa não salvou. | Confirmado no código. Falha da conversa sem foto está testada. |
| Média | `src/main/prompts.ts:289`, `Aula.tsx:664-666` | O exemplo do roteiro manda “Corrigir com o gabarito (10 min)”. Na tela, **Gabarito** é um clique no mesmo bloco do enunciado, sem “tem certeza?”, e dá para esconder de novo depois de ver. Dá para abrir os 6 gabaritos em 10 s. O export Markdown faz melhor (gabarito no fim). | Abrir qualquer aula → clicar Gabarito em cada exercício. | Ver seção 5 (Aula) e a lista de mudanças no prompt. | Confirmado no print `aula-3.png` e no texto do prompt. |
| Média | `src/main/prompts.ts:321-336` | `pedidoProfessor` cola o JSON **inteiro** da aula, com todas as resoluções, **antes** da resposta do aluno. A instrução “resolva de novo antes de olhar a dele” chega tarde. Pedir mais exercícios no chat devolve o gabarito na própria mensagem, visível na hora — o botão Mais exercícios esconde, este atalho não. | Qualquer correção pelo professor. Não chamei a IA; o texto do prompt é este. | Mandar seções + enunciados/dicas **sem** `resolucao`/`resposta`. No chat: não inventar lista nova; mandar usar o botão. | Confirmado no texto. Efeito no modelo: suspeita. |
| Média | `src/main/assistente.ts:462-468` vs drop em `Aula.tsx:735-739` | Arrastar HEIC+JPG: a aula **recusa o lote inteiro**. O simulado aceita as boas e avisa o HEIC. | JPG + `IMG_1234.HEIC` no compositor → Mandar. | Filtrar no drop, ou o mesmo comportamento do simulado. | Confirmado no código. HEIC sozinho está testado. |
| Média | Calendário (print `calendario.png`) | A revisão do Canvas ocupa a tela inteira. A grade do mês some. Com P3 em 16–24 dias, o calendário é o mapa e fica atrás de um formulário de importação. | Sincronizar com novidades (ou a captura com `--captura-ia`). | Revisão num painel recolhível / modal, grade sempre visível. Banner “N novidades do Canvas”. | Confirmado no print. |
| Média | `src/shared/constancia.ts:63-78`, print `constancia.png` | As barras “planejado x feito” vêm da semana **mais antiga para a atual**. No print, as 4 visíveis são setembro/outubro zeradas; a semana de agora (1h12 de 8h) está abaixo da dobra. O mapa mostra 26 semanas, a maior parte vazia. | Abrir Constância no começo do semestre. | Barras da atual para trás; mapa a partir da primeira sessão (ou 12–16 semanas). | Confirmado no print e no código. |
| Média | `src/main/sincronia-canvas.ts:48-110`, `index.ts:462` | Aplicar manda o objeto da tela. O main **não** reconcilia com `revisao_canvas` do banco: aceita `juntarCom` de outra matéria, título e data inventados. `sugerirMateria` liga “Cálculo” no primeiro curso que contém a palavra (Cálculo I e II). | DevTools alterar `juntarCom` → Aplicar. Ou dois cursos de Cálculo. | Aplicar só chaves da revisão persistida; recusar `juntarCom` de outra matéria; sugestão mais específica (número/turma). | Confirmado no código. Não conectei o Canvas. |
| Média | `src/main/canvas.ts:29-36`, `Canvas.tsx` (campo da URL) | `origemCanvas` aceita qualquer `https:`. O Bearer vai para a origem que a tela digitou. | Em Ajustes, endereço `https://pucminas.instructure.com.atacante.tld`, colar o token, Conectar. | Fixar `pucminas.instructure.com` (ou lista fechada `*.instructure.com`). O campo da URL nem precisa ser editável neste app. | Confirmado no código. |
| Média | `src/renderer/src/componentes/Encerrar.tsx:27-32` | A trava é buscada **uma vez** ao abrir o modal. Se a meta bater com o modal aberto, a UI continua pedindo a frase. | Encerrar faltando 1 min, esperar a meta, olhar o modal. | Buscar de novo a cada tick, ou ao focar o campo. | Suspeita. |
| Baixa | `src/renderer/src/telas/Aula.tsx:794`, `:258`, `:321` | Placeholders de Arquitetura numa aula de Cálculo: “não entendi por que o Fm é 0,4”, “Lei de Amdahl”, “parte de cache”. No print da conversa de Cálculo o campo ainda fala de Fm. | Abrir a aula de Cálculo → olhar o compositor. | Placeholder pela matéria da aula, ou genérico (“não entendi o passo 2”). | Confirmado no print `aula-4.png`. |
| Baixa | `src/shared/respostas-ia.ts:288-298` | Se a IA devolve `exercicio: 1` com `situacao` inválida, a **resposta entra** e o progresso **não**. O aluno vê o texto e o exercício continua em branco. | Mandar a resolução do 1; a IA comenta sem o enum. | Se veio número de exercício e não veio situação, pedir de novo ou default `parcial`. | Confirmado no validador (teste do validador). O `perguntar()` inteiro nesse caso não está testado. |
| Baixa | `src/main/index.ts:470-480` | Cancelar no banner durante o download dos PDFs do Canvas não aborta o `baixar()`. Só vale quando o Claude começa. | Preparar aula com PDFs grandes → Cancelar nos primeiros segundos. | Passar `AbortSignal` ao download, ou pelo menos não ignorar o cancel. | Confirmado no código. |
| Baixa | `src/shared/sigla.ts:6, 24` | Romano só até VI. “Cálculo VII” vira `CV`, não `CAL7`. Travessão `—` não quebra o nome. | Matéria “Cálculo VII”. | Incluir VII–X; split também em `—`. Irrelevante neste semestre. | Suspeita. CAL/ERS/IHC/ARQ/TI estão testados. |
| Baixa | `src/main/repositorio.ts:447-449` | `JSON.parse` de `sessao_ativa` sem `try/catch`. KV quebrado derruba o app ao abrir. | Corromper o KV (não reproduzi). | Usar o helper `json()` que já trata erro. | Suspeita. |

Limites que a spec já declara e eu **não** conto como bug: VPN/proxy, celular, outro navegador com aba aberta, Discord livre, quem tem admin desfaz o bloqueio, nota do simulado é estimativa.

## 4. Usabilidade, tela por tela

Fluxo do dia (terça 15h, captura em 10/11/2026 15:12, sessão a 01:12 de 2h): o Foco mostra a tarefa de Cálculo, o bloqueio ligado, as atrasadas de Arquitetura com “passar para hoje / sex 13/11”. Dali “Abrir a aula” cai no material. Encerrar não apareceu na captura (faltou `--captura-trava`). Constância no fim: 1 dia de sequência, 1h12 de 8h esta semana.

**Teclado, no geral.** Só Ctrl+1…8 trocam de tela (`App.tsx:50-62`). Não há Espaço para pausar, Esc para fechar modal, nem atalho de Encerrar. O professor aceita Ctrl+Enter. A trava bloqueia colar. Num app de foco isso é pouco: o mini-timer tem pausa, a janela principal não.

**Janela pequena.** `minWidth: 1000`, `minHeight: 680`. Há `@media (max-width: 1100px)` enxugando Foco e Calendário. **Não verifiquei em 1000 px ao vivo.** Títulos longos de Stewart já estouram em 1200 (`3.4 (15 ímpares…` com reticências no visor e no mini). Em 1000 deve piorar. A revisão do Canvas (`Juntar com Prova 3 de Arquitetura (`) já corta em 1200.

**Estados.** Vazios da Aula e do Simulado dizem o que fazer e quanto a IA demora. Sem Claude Code, as duas telas avisam e mandam a Ajustes. IA trabalhando: banner global com tempo e Cancelar, mais um painel local na Aula (“pode começar o timer e sair”). Erro da IA vira toast. Falta estado de “o serviço não aplicou o desbloqueio” (o código engole). Loading da primeira pintura: `if (!estado) return null` — tela preta até o IPC; aceitável.

### Foco

O visor, a barra da meta, os três LEDs e a sessão na lateral quando você sai da tela estão certos. “Na pausa o bloqueio continua” está escrito embaixo.

Mudar: Espaço = pausar/continuar. O título da tarefa no visor precisa de `title` com o texto inteiro (hoje some no `ellipsis`). “Preparar a aula” no Foco **não** dispara a IA, só navega — o rótulo mente um pouco enquanto não há aula; com aula vira “Abrir a aula”, ok. Não dá para ver o detalhe da tarefa (a receita dos 10+15 min) sem ir ao Plano.

### Aula

É a melhor tela nova, e o formato ajuda: objetivo → ordem com tempo → partes (ideia, fórmula “para decorar”, exemplo com “tente antes”) → armadilhas → exercícios com origem e nível → professor que aponta o passo.

O que enfraquece o estudo de verdade:

1. Gabarito a um clique, no enunciado. O exemplo pede “tente antes”; o exercício não.
2. Tudo numa página só. Dá para pular a explicação e ir aos 6 gabaritos.
3. Unicode sem LaTeX está legível neste material de cadeia (`(f(g(x)))′ = f′(g(x)) · g′(x)`). Integral / quociente gordo / pipeline de ARQ vão virar bloco. O prompt pede `\n`; se a IA não quebrar, `pre-wrap` não salva.
4. “Mais exercícios” não pergunta foco (sempre `pedido: ''`). O prompt aceita; a tela não oferece.
5. Placeholders de Amdahl/cache no Cálculo.
6. “Professor tire dúvidas…” o subtítulo apagado cola no título.

Mudar: ver top 5 e a seção do prompt. Na UI, pedir confirmação no primeiro Gabarito da sessão (“a resolução fica visível”), ou mover o gabarito para depois de Mandar a resposta / marcar. Campo opcional em Mais exercícios: “só implícita”, “mais difíceis”. Marcar Acertei/Errei à mão continua útil quando você não quer gastar a IA.

O formulário Nova aula está bom: tarefa, matéria, PDFs sugeridos do Canvas já marcados, pedido opcional. O tema vem com o **detalhe inteiro** da tarefa (“Releia a receita… conferir no gabarito”). Isso vaza para o prompt como tema. Melhor: título da tarefa no tema, detalhe num campo à parte.

### Plano

A proposta da IA com antes/depois, checkbox e “1 sugestão ficou de fora” é o desenho certo. No print ela come a tela toda: as tarefas de hoje e a meta do dia ficam abaixo da dobra. Com sessão andando, você abre o Plano para ver o dia e leva um formulário de aprovação na cara.

Mudar: proposta num cartão compacto no topo (“4 mudanças da IA — revisar”) que expande; o dia de hoje primeiro. Títulos tipo `3.4 (15 ímpares entre 1 e 51) e 3.5 implícita (1, 5, 13, 25, 27, 31, 45)` são o estilo Stewart — úteis no detalhe, ruins na lista. Dois níveis: título curto na lista, números no detalhe.

### Calendário

Os chips de cima (CAL / ARQ + “em 23 dias”) funcionam. `tituloSemMateria` tira o nome da matéria do chip.

Mudar: a grade tem que continuar visível com revisão do Canvas aberta. “Juntar com…” truncado precisa de `title`. Importar plano de ensino e Atualizar do Canvas no mesmo andar que “Adicionar” compete demais; o Canvas já sincroniza sozinho a cada 6 h — o botão manual pode ser secundário.

### Notas

A melhor tela depois do Foco para a reta até 03/12. “65% de cada uma que falta”, P1 8/25 “trocada pela reavaliação”, o aviso para confirmar a regra com o professor.

Mudar: Arquitetura ficou abaixo da dobra (só Cálculo no print). Com duas matérias em risco, as duas cabem lado a lado ou a de maior risco primeiro. Meta “sua” vs “calculada” pede um clique na célula — ok, mas não está óbvio que a célula da nota é editável (é, pelo `LinhaAvaliacao`). Datas “a definir” em prova já lançada poluem.

### Simulado

Lista clara (nota 5 de 10 no corrigido, “Pronto para fazer” no outro). Detalhe: acerto/erro por questão, “estimado pela IA”, pontos fracos, “Para refazer” virando tarefa com data. Isso fecha o ciclo com o Plano.

Mudar: “Ver a resolução da IA” é um `botao-texto` fácil de não ver. Fotos ainda ocupam um bloco enorme **depois** de corrigido (“Corrigir de novo”) — útil, mas empurra o “Pôr no plano”. Falta imprimir/exportar a prova para papel sem copiar questão por questão (você resolve no papel; hoje a prova só existe na tela).

### Constância

A ideia (sequência que não quebra em dia sem meta, mapa, planejado x feito) está certa. A execução esconde a semana atual atrás de história vazia e infla 26 semanas no mapa.

Mudar: barras invertidas; mapa desde a primeira sessão; hoje com o número de horas no próprio quadrado, não só no `title` (no print, terça tem borda de meta falha e o 1h12 da sessão só aparece no card de cima).

### Ajustes

Texto do bloqueio é honesto (Tor, DoH, “gerenciado pela organização”). Listas editáveis durante a sessão: o furo da spec. Canvas conectado, cursos ligados, lembrete ter–sex 14h, siglas CAL/ARQ, semestre 2026/2: tudo no lugar.

Mudar: travar listas com sessão. Esconder ou fixar a URL do Canvas. A tela é longa (três prints); Bloqueio / IA / Canvas / rotina poderiam ser âncoras. Não vi a semana padrão no print do meio — ela existe mais abaixo e compete com matérias e vault.

### Mini-timer

Limpo: tempo, matéria, pausa, voltar ao app. Não encerra (tem que abrir a janela) — certo, a trava não cabe ali. O título da tarefa corta.

### Lembrete

Não saiu na captura. No código o banner na janela tem Começar / Adiar 30 min / Hoje não, e a notificação do Windows insiste. Não vi o visual.

## 5. Aula: o prompt e o formato

`pedidoAula` já pede o que um professor de verdade pede: material do Canvas, notação do professor, exercícios dos slides primeiro, dica ≠ gabarito, conferir a conta, armadilhas, caber na sessão. Para **Cálculo e Arquitetura no papel**, eu mudaria isto:

**No `pedidoAula` (`prompts.ts:261-297`):**

- Trocar o exemplo do roteiro. Em vez de `"Corrigir com o gabarito (10 min)"`: `"Tente os exercícios 1–4 no papel (30 min). Só então abra o gabarito."`
- Analogia com freio: *“Não use analogia que trate dy/dx como fração de pedacinhos, nem pule hipótese (domínio, continuidade). Se usar analogia, diga em uma linha onde ela quebra.”*
- Conta: *“Passos numerados. Não pule álgebra. Depois de integrar, derive para conferir; depois de um ponto crítico, teste.”*
- Enunciado: *“o que achar, o que mostrar, e se a resposta é valor, expressão ou ‘justifique’.”*
- Uma igualdade por linha; fração como `(num)/(den)`.
- Bloco de Arquitetura (o prompt hoje é de conta; Amdahl é só o título-exemplo): tabela ciclo × instrução; unidades (ns, CPI, %); nomear F e S na Lei de Amdahl; diagrama em ASCII ou enumeração dos estágios; não pedir para decorar a fórmula sem o aluno montar F e S.

**No `pedidoProfessor` (`prompts.ts:319-340`):**

- Não mandar `resolucao`/`resposta` no JSON. Só enunciado, dica, o que ele já marcou.
- Trabalho do aluno **antes** do material de referência.
- Dúvida “não sei começar o 3” ≠ “manda o gabarito do 3”: dica, não resolução.
- Tirar o atalho de “mais exercícios na própria resposta com gabarito no fim”.

O formato na tela **ajuda** se o roteiro for lido e o gabarito ficar para depois. Do jeito que está, a UI não impõe isso. Para a P3 de Cálculo (03/12 no print), o ganho maior não é feature nova: é o aluno ser obrigado a tentar no papel antes de ver a conta.

## 6. Features novas

| Feature | Problema que resolve | Como funcionaria | Impacto | Esforço |
|---|---|---|---|---|
| **Bloqueio agendado** (já pedido) | Terça 14h você ainda não apertou Começar; Instagram já está aberto. As listas se editam no meio. | Horários em Ajustes (os mesmos do lembrete servem de padrão). Dentro da janela, o serviço bloqueia mesmo sem timer. Sair antes = mesma trava da meta. Listas e agenda travadas enquanto bloquear. Dia sem meta = não bloqueia. | Alto | G |
| **Trava das listas agora** (fatia do item acima) | Dá para furar o bloqueio em 10 s. | Desabilitar os três textareas e o Salvar se `bloqueio.bloqueado`. | Alto | P |
| **Sono do PC** | Horas falsas → meta “batida”, Constância mentirosa, trava que libera cedo. | `powerMonitor` + recuperar no resume. | Alto | P |
| **Caderno de erros** (ficou de fora; eu **argumentaria a favor agora**) | Os erros estão presos em cada aula e em cada simulado. Antes da P3 você não tem uma lista única do que errou (sinal da taxa, y′ esquecido, concavidade). | Tela ou seção no Foco/Notas: junta `paraRever` das aulas + `pontosFracos` dos simulados + check-in “onde travou”, por matéria. Um clique vira tarefa ou vira “Mais exercícios” naquela aula. Não é um caderno manuscrito: é o índice do que a IA e você já marcaram. | Alto até 03/12 | M |
| **Atalhos de foco** | Pausar exige achar o botão ou o mini. | Espaço pausa/continua (se o foco não está num campo). Esc fecha modal. Ctrl+Enter já manda no professor. | Médio | P |
| **Imprimir o simulado** | A prova existe só na tela; você resolve no papel. Copiar questão por questão é atrito na véspera. | Botão “Folha para imprimir”: HTML/PDF só com enunciados, sem resolução, quebra de página. | Médio | P |
| **Aula em passos** | A página única convida a pular para o gabarito. | “Modo sessão”: uma parte por vez, depois os exercícios daquela parte, gabarito liberado ao marcar ou ao mandar a foto. A lista completa continua a um clique. | Médio | M |
| **Sessão de véspera** | 02/12 e 01/12 não são um dia normal de lista Stewart. | Preset: 3 h, só exercícios das aulas/simulados em que errou daquela matéria, sem texto novo da IA (não gasta a assinatura). | Médio | M |
| **Campo de foco em Mais exercícios** | O botão sempre manda `''`; a IA escolhe sozinha. | Input opcional: “só implícita”, “mais de conta”. | Médio | P |
| **URL do Canvas fixa** | Token em origem digitável. | Remover o campo; pin em `pucminas.instructure.com`. | Médio (segurança) | P |

**Contador de tentativas** (ficou de fora de propósito): eu **deixaria de fora**. A aula já tem Acertei / Em parte / Errei. Contar “3 tentativas no exercício 4” não muda o que você estuda amanhã; o caderno de erros muda. Só faria sentido se virasse dado para o replanejamento (“errou 3 vezes implícita → criar tarefa”). Aí é um campo no caderno, não uma feature sozinha.

## 7. Melhorias técnicas

- **`powerMonitor` + teste de pulo de relógio** sem chamar `recuperar` (o buraco atual dos testes).
- **Pedido do bloqueio fail-closed** + teste de JSON malformado + `desligar()` que não engole falha. Considerar `taskkill /T` no timeout do Claude no Windows (filho Node pode ficar e o próximo `rmSync` toma `EBUSY`).
- **Testes que faltam:** Canvas (`compararCanvas`, `sugerirMateria`/`sugerirEvento`, aplicar revisão); sessão atravessando 00:00; `trocarTarefa`; `montarAula` falhando; fotos órfãs; segundo clique Mandar; `perguntar` com `situacao` nula; snapshot dos prompts (o exemplo do gabarito no roteiro).
- **Partir arquivos:** `estilos.css` (~3720 linhas) por tela; `index.ts` (714) em `ipc.ts` + `janelas.ts` + `captura` (já está separado). `Aula.tsx` (826) em lista / formulário / material / professor.
- **IPC:** a mini herda a API toda. Allowlist de caminhos (só pasta de dados / diálogo recente) em `lerPlano`, materiais do simulado, `caminhoResumoVault`. `aplicarRevisaoCanvas` só com a revisão persistida.
- **Download do Canvas:** cortar o stream em 60 MB (hoje só olha `f.size` da API); amarrar `arquivoId` ao curso.
- **`salvarAgora()` na pausa** (hoje debounce 400 ms): corte de energia nessa janela deixa a sessão “estudando” no disco.

Não questiono as decisões que você já tomou (timer para cima, pausa bloqueada, hosts+SYSTEM, Discord livre, Brave, Claude Code do PC, revisão humana, visual, token só em Ajustes). O único ponto em que a arquitetura puxa um furo é o `pedido.json` gravável pelo usuário: isso é o preço de não pedir admin de novo, e está na spec. O que **não** precisa ser o preço é tratar JSON ruim como “liberar”.

## 8. Top 5 para fazer primeiro

1. **Sono do PC no timer.** É o bug que mais mente para a meta, a trava e a Constância, e acontece em qualquer terça que o notebook durma no intervalo. `powerMonitor` + recuperar no resume.
2. **Bloqueio fail-closed.** JSON ilegível não desbloqueia; encerrar com o serviço morto avisa e não finge que liberou. Sem isso o resto do app de foco é teatro.
3. **Travar as listas durante a sessão** (a fatia pequena do bloqueio agendado). Depois, o agendado em si — para o Instagram não estar aberto quando o lembrete das 14h aparece.
4. **Aula: prompt + gabarito.** Tirar “Corrigir com o gabarito” do exemplo; não mandar resolução no JSON do professor; confirmação (ou atrito) no botão Gabarito. É o que mais muda o estudo até a P3 de 03/12, sem gastar assinatura extra.
5. **Caderno de erros** a partir do que a Aula e o Simulado já marcam. Uma lista por matéria, virando tarefa ou “Mais exercícios”. Os dados já existem; estão espalhados.

O bloqueio agendado completo fica logo depois do 3 — é G, e a trava das listas já tapa o furo de impulso. O caderno vale mais que o contador de tentativas para passar em Cálculo e Arquitetura até dezembro e continuar nos próximos semestres.
