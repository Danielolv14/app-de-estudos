# Avaliação de design — App de Estudos (10/11/2026)

Segunda rodada, sem foco técnico. Li `docs/avaliacao-cursor.md` e o README. Rodei a captura com sessão + IA + trava, a captura do lembrete das 14h, e medi o contraste dos tokens. **Não redimensionei a janela ao vivo:** a instância de teste (`--dados` temporário) abriu atrás do app real, que estava no meio de uma sessão. Não cliquei nele. Os 1000×680 ficam pela CSS (`minWidth` / `@media 1100px`) e pelos prints a 1200×800. Compareí com `docs/visual/` (a-braun, b-receiver, c-caderno, paletas).

O que já está no relatório anterior (sono do PC, bloqueio fail-closed, trava das listas, prompt da Aula, gabarito fácil, caderno de erros como dado) eu **não repito**. Se a ideia também for de interface, cito e avanço.

---

## 1. Resumo

O app não parece um template: o visor com dígitos de calculadora, a grade apagada e o âmbar só no que importa passam **foco**. Fora do Foco, vira um painel escuro bem feito — claro, mas administrativo. A clareza quebra quando há **dois botões âmbar** (lembrete + Começar), quando a revisão do Canvas/IA come a tela, e quando o título da tarefa some no reticências. Notas: **visual 8/10** (cara própria no timer, o resto é painel; texto-3 no limite do AA), **clareza 6,5/10** (Foco e Notas se entendem; oito telas, dois começos e títulos cortados atrapalham o dia), **utilidade das features 8/10** (o conjunto bate com a sua vida; Constância como tela cheia e o subtítulo de cada página sobram).

---

## 2. Primeira impressão

Abre num fundo quase preto. O que chama: o relógio apagado `00:00:00` (ou aceso em âmbar, se a sessão já começou) e os chips de prova em cima com a sigla. Isso **é** um app de foco, não um Notion com timer.

O que confunde nos primeiros cinco segundos:

- **Dois âmbares no começo do dia.** No print das 14h, “Começar agora” no banner e “Começar a estudar” no visor. Qual vale? Os dois fazem a mesma coisa.
- **Oito itens na lateral**, todos do mesmo peso. Foco, Aula, Plano, Calendário, Notas, Simulado, Constância, Ajustes. Não dá para saber o que é “hoje” e o que é “às vezes”.
- **O título da tarefa já nasce cortado** no visor (`3.4 (15 ímpares entre 1 e 51) e 3.5 implícita (1, 5, 13, 25, 27, 31…`). A lista ao lado mostra o texto inteiro. O centro, que deveria ser o assunto do dia, é o que menos se lê.

O que parece amador: quase nada de execução (ícones no traço certo, tokens, anel de foco). O que parece **genérico** é tudo que não é o visor: painel + h1 34px + parágrafo cinza + botão âmbar no canto. Aula, Plano, Simulado e Constância compartilham esse molde. É limpo. Não é memorável.

A sessão em andamento (print das 15h12, e a janela real que estava aberta) muda a impressão: o âmbar no relógio, o LED verde, “Sites bloqueados” em vermelho e o timer na lateral quando você sai do Foco. Aí o app **pesa**. O mini-timer no canto da tela fecha o pacote.

Gosto (não é problema): o LCD morto no `00:00:00` é frio. Combina com o tema de aparelho. Não trocaria por um hífen amigável.

---

## 3. Design visual

### Hierarquia

| Tela | O que deveria vir primeiro | O que vem primeiro hoje |
|---|---|---|
| Foco | Tarefa de hoje + um botão para começar | Relógio (bom) + dois começos + título cortado |
| Aula | A parte que você está lendo, depois o exercício | Título enorme, objetivo, roteiro, partes, e os exercícios depois de um scroll longo |
| Plano | Hoje e a meta do dia | A proposta da IA, tela cheia |
| Calendário | O mês e as provas | O formulário do Canvas |
| Notas | Quanto falta para 60, as duas matérias | Só Cálculo; Arquitetura abaixo da dobra |
| Simulado | A prova da vez | Lista curta (ok) ; no detalhe, as fotos depois da correção empurram “pôr no plano” |
| Constância | Esta semana | 26 semanas vazias + barras de setembro |
| Ajustes | Bloqueio e o essencial | Um artigo: hosts, Tor, DoH, listas, IA, Canvas, lembrete, semana, matérias, semestre, vault |

O Foco acerta o centro (o relógio). As telas “de semestre” acertam o título e erram o conteúdo: o que importa está abaixo de um cartão de revisão.

### Tipografia

Geist no texto e Geist Mono nos números/siglas está certo. O timer no visor usa DSEG (calculadora), não a Geist Mono do README — **mantenha o DSEG**. É a personalidade do aparelho. A paleta em `docs/visual/paletas.png` testou Geist Mono nos dígitos; a escolha atual é mais “objeto”.

- Títulos de tela a 34px / peso 400 / tracking negativo: bonitos, um pouco grandes para um app que você abre todo dia. Depois da primeira semana, “Calendário” + o parágrafo de ajuda são recorte, não informação.
- Corpo da Aula a 15px / 1,7 / máx. 74ch: **legível**. O problema não é o tamanho, é a **quantidade numa página só**. Na janela real (aula de implícita), o bloco “PARA DECORAR” já tinha sete linhas; o texto em cima era receita numerada. Isso pede um modo de leitura, não uma fonte maior.
- `--texto-3` a 12–12,5px nos subtítulos, chips e rodapé: pequeno e ainda por cima o cinza mais fraco. Os chips da barra (“em 16 dias”) usam 12px em `--texto-3` no título e `--texto` nos dias. Os dias se salvam; o nome da prova some.

### Espaço e alinhamento

Ritmo consistente: 34–40px de padding, painéis com a mesma borda, 8–12px de raio. A grade 32px no visor é decoração, não layout — e some nas bordas. Bom.

Densidade: o Foco está no ponto. A Aula e o Ajustes são **longos**, não densos: muito ar, muito scroll. O modal da trava é o contrário: frase + dois campos + checkbox de título enorme + dois botões, tudo de uma vez. Em 680px de altura isso deve apertar (não confirmei ao vivo).

Alinhamento: listas de tarefa usam a cor da matéria como traço de 2px à esquerda. Constante e discreto. Os chips de prova repetem a bolinha. Ok.

### Cor e contraste (WCAG AA)

Medi os tokens de `:root` contra as quatro superfícies. Mínimo AA de texto normal: 4,5:1.

| Token | Fundo `#0b0c0e` | Superfície 3 `#1c1e22` |
|---|---|---|
| `--texto` `#ededef` | 16,7 | 14,3 |
| `--texto-2` `#a0a1a8` | 7,6 | 6,5 |
| `--texto-3` `#86878f` | 5,5 | **4,67** |
| `--destaque` `#ffb23f` | 10,9 | 9,3 |
| `--erro` `#f2665a` | 6,4 | 5,4 |
| Texto escuro no âmbar | 10,9 | — |

`--texto-3` em cima de `--superficie-3` (fórmulas, rodapé de painel, subtítulo da Aula) passa AA por **0,17**. Qualquer fundo um pouco mais claro, ou 12px, fica no limite. A própria paleta em `docs/visual/paletas.png` já anotava 4,7. **Subir `--texto-3` para algo perto de `#9a9ba3`** (fica ~5,5–6 no s3) sem mudar o resto.

Âmbar: bem usado no timer, no botão principal, no “perto” dos chips (≤7 dias) e no LED de pausa. **Mal usado quando há dois primários.** Checkbox marcada também é âmbar — aí o âmbar deixa de significar “a ação”. Gosto: a checkbox âmbar combina com o tema. Uso: se o lembrete e o Começar competem, a checkbox é o menor dos problemas.

Verde/vermelho só em LED e estado (acertei/errei, bloqueado). Não brigam com o azul de Cálculo nem com o verde de Arquitetura, porque a matéria é bolinha. A regra que você escolheu **não atrapalha**. O ciano da paleta 2 brigaria com Arquitetura; o rosa da 3 é mais “caderno”. Âmbar foi a escolha certa.

### Consistência

Botões (`tecla` / `tecla--ambar` / `tecla--pequena`), painéis, listas e o anel `:focus-visible` estão padronizados. Ícones no mesmo traço 1,7. Hover de borda, não de preenchimento. Desabilitado a 45% de opacidade — o “Encerrar antes da meta” cinza contra o “Voltar a estudar” âmbar é a melhor hierarquia do app.

Inconsistências de produto, não de skin:

- “Começar agora” vs “Começar a estudar” (mesmo ato, dois rótulos).
- Simulado aceita foto mista; a Aula, no compositor, não (já no outro relatório — aqui só: a área de drop da Aula não avisa o que pega).
- Título de tela + parágrafo de ajuda em Aula/Plano/Notas/Simulado/Constância; o Foco não tem h1. O Foco está melhor.

### Personalidade

Tem cara: **aparelho de estudo**, não “student dashboard”. A linhagem é o **a-braun** (instrumento, LCD, meta visível) passado pelo filtro Orvyn da paleta 1. O b-receiver era demais (madeira, VU, botão de volume). O c-caderno era caderno de quinta série. Você acertou em não ir para nenhum dos dois extremos.

O que o a-braun tinha e o app perdeu, e **valeria roubar um pedaço**:

- A meta como **régua com números** (0, 30, 60, 90, 120 min), não 30 tracinhos anônimos. Hoje você só lê “1h12 de 2h” em 12px embaixo.
- Um único par de botões grandes, pausa/encerrar, sem terceiro (“Abrir a aula”) competindo no mesmo andar.

O que não trocaria: base escura (você estuda de tarde no PC; o caderno claro do c cansaria menos no papel e **mais** no monitor), âmbar único, matéria só na bolinha, quase sem sombra. Essas regras **não atrapalham**. A que começa a atrapalhar é “âmbar só no principal” quando a interface insiste em ter dois principais.

---

## 4. Navegação e organização

Oito telas é muito para um app de terça-a-sexta à tarde. Todas são reais, mas não todas merecem um lugar permanente na lateral.

**O que eu juntaria**

- **Constância** deixa de ser tela. Vira uma faixa no Foco (esta semana + sequência) e, se quiser o mapa de 26 semanas, um “ver mais”.
- **Aula** e **Simulado** continuam existindo, mas entram como *modo* a partir do Foco (“Abrir a aula”, “Fazer o simulado”), não como irmãos do timer. A lateral não precisa dos dois o tempo todo.
- **Ajustes** vira o ícone de engrenagem no rodapé da lateral, não o oitavo item com o mesmo peso de Foco.

**O que eu manteria na lateral, nesta ordem**

1. Foco  
2. Plano  
3. Calendário  
4. Notas  
5. (engrenagem) Ajustes  

Aula e Simulado: Ctrl+ atalho + botão no Foco. Quem usa todo dia acha em um clique; quem abre o app pela primeira vez não pergunta “o que é Constância”.

**Não separaria** Notas de Calendário: calendário é *quando*, notas é *quanto falta*. São perguntas diferentes. Juntar as duas num “Semestre” único viraria um dashboard gordo.

### Cliques do seu dia (terça 14h)

Contagem até estar estudando de verdade, com a aula já pronta (print das 14h + 15h12):

1. O app já está na bandeja (abre com o Windows). **0 cliques.**
2. Banner “Hora de estudar” → **Começar agora**. **1.** (O Brave reinicia; isso não é clique, é interrupção.)
3. **Abrir a aula.** **1.**
4. Estudar: scroll, Dica, Mandar a resposta, Foto. Variável. Mandar uma foto = drop ou 2 cliques (Foto + Mandar).
5. **Encerrar** → digitar a frase → **Encerrar antes da meta** (ou Voltar). **2 + a frase.**
6. Olhar a Constância. **1** (e hoje ainda é um clique que mostra setembro vazio).

**5 cliques + a frase**, se a aula já existe. Se não existe: + Nova aula / Preparar + conferir os PDFs + Preparar a aula + esperar 2–5 min. Aí o “começar” vira um formulário, não um botão.

O que está **escondido e deveria estar à vista**

- O dia de hoje no Plano (atrás da proposta da IA). Já citado no outro relatório; é o problema de layout, não de feature.
- A grade do calendário (atrás do Canvas). Idem.
- Arquitetura na tela Notas.
- O *próximo passo* (“hoje é lista 3.4; a AA2 é em 16 dias; Arquitetura está atrasada”). Nenhuma tela diz isso numa frase. Você cruza chips + Foco + Notas de cabeça.
- Esta semana na Constância.

O que está **à vista e poderia sair**

- O parágrafo de ajuda sob cada h1, depois do primeiro uso.
- Três LEDs apagados (Estudando / Pausado / Sites bloqueados) antes de começar. Antes da sessão, só precisa do relógio e do botão.
- 26 semanas cinzas.
- Ajustes como oitavo item.
- Dois “começar”.

---

## 5. Tela por tela

### Foco

**Bom.** O visor é o produto. LEDs, grade, DSEG, barra da meta, “Na pausa o bloqueio continua”. A lista de hoje + atrasadas com “passar para hoje / sex 13/11” é o lado certo da tela. Na sessão, o timer na lateral quando você vai à Aula é perfeito.

**Mudar**

- **Antes:** banner “Hora de estudar” (âmbar) + botão “Começar a estudar” (âmbar) + “Abrir a aula”. Três ações, duas iguais. Título da tarefa cortado. Três LEDs mortos. Barra da meta sem escala.
- **Depois:** o visor *é* o lembrete. Uma linha acima do relógio: “Hora de estudar · terça 14h”. Um botão âmbar: **Começar**. “Abrir a aula” vira secundário, ou só aparece depois de começar. Título em duas linhas. Régua 0–2h com um marco na meta. LEDs só com sessão ligada. Faixa “esta semana 0 de 8h · 1 dia de sequência” no lugar de mandar você à Constância.

Protótipo: `docs/propostas-design/foco-depois.html`.

### Aula

**Bom.** Lista (print das 14h) é uma das telas mais claras: sigla, título, data, “2 de 6 certos”. O material segue ordem de estudo → partes → fórmulas → exemplo → armadilhas → exercícios → professor. O timer na lateral segura o foco. “Ver a resolução (tente antes)” no exemplo está no tom certo.

**Mudar** (além do gabarito fácil, já pedido no outro relatório)

- **Antes:** um artigo vertical. Para chegar no exercício 4 você passou por duas partes e as armadilhas. O professor está no fim. “Professor tire dúvidas…” cola o subtítulo no título. Placeholders de Amdahl no Cálculo (já citado).
- **Depois, no dia a dia:** um **modo sessão** — uma parte por vez, o exercício atual grande, Mandar a resposta como ação. Gabarito fora da fileira principal. Professor colado embaixo, não depois de 4 telas de scroll. A lista completa continua num “Ver tudo”.

Protótipo: `docs/propostas-design/aula-sessao.html`.

Não é “trocar a Aula”. É o mesmo conteúdo, fatiado como você estuda no papel: lê um pedaço, tenta, manda a foto.

### Plano

**Bom.** A proposta da IA com Mover / Ajustar / Criar / Tirar e o antes → depois é o desenho certo de revisão. “1 sugestão ficou de fora” é honesto.

**Mudar.** Já está no outro relatório (proposta compacta, hoje primeiro). Em design: os títulos Stewart são o conteúdo, não o rótulo. **Antes:** uma linha de 90 caracteres. **Depois:** `3.4 e 3.5 implícita` em peso 500; os números `(15, 21, 27…)` em `--texto-3` na linha de baixo, junto da matéria e do tempo.

O lembrete em cima do Plano (print das 14h) empurra a proposta ainda mais. Fora do Foco, o lembrete deveria ser um chip na barra de título (“Hora de estudar — começar”), não uma faixa de 72px.

### Calendário

**Bom.** Chips de cima com sigla + “em 23 dias”. O “perto” em âmbar (≤7 dias) é o único lugar em que o âmbar no topo faz sentido — e no print de novembro nada está a 7 dias, então os quatro chips estão iguais. Em 26/11 a AA2 acende; aí a regra aparece.

**Mudar**

- **Antes:** três botões no título (Canvas, plano de ensino, Adicionar) + formulário de novidades ocupando a página. A grade do mês não existe na prática.
- **Depois:** a grade sempre visível. Novidades viram uma faixa “4 itens do Canvas — revisar”, que abre o formulário por cima ou à direita. “Atualizar do Canvas” some do título (já sincroniza sozinho; fica no Ajustes). “Importar plano de ensino” também: é gesto de começo de semestre, não de terça.

Protótipo: `docs/propostas-design/calendario-depois.html`.

### Notas

**Bom.** É a tela que mais parece feita para *passar*. “65% de cada uma que falta” + régua até 60 + “trocada pela reavaliação” com o aviso para confirmar a regra. Hierarquia certa.

**Mudar.** Arquitetura tem que aparecer sem scroll — lado a lado, ou a matéria com mais risco primeiro. Células de nota parecem texto; o clique para lançar precisa de hover (“clique para lançar”). “a definir” em prova já feita: some, ou vira a data real.

### Simulado

**Bom.** Lista com a nota no canto. Correção por questão (certa / parcial / errada) é legível. “estimado pela IA” está onde tem que estar. “Para refazer” → plano fecha o ciclo.

**Mudar.** “Ver a resolução da IA” é um texto apagado; depois de errar a 3, é o que você quer. Fotos no fim, depois de corrigido, deveriam estar recolhidas (“3 fotos · corrigir de novo”). Imprimir a folha (já sugerido) é o que falta para o ritual do papel.

### Constância

**Bom.** A ideia (dia sem meta não quebra; planejado × feito) é adulta, não gamificação.

**Mudar.** Já citado: barras invertidas, mapa desde a primeira sessão. Em design: os três números grandes (“1 dia seguido”, recorde 1, 0 min esta semana) gritam **vazio** no começo do semestre. Um único número honesto (“esta semana 0 de 8h”) chega. Recorde de 1 com 26 semanas cinzas parece app recém-instalado, não constância.

### Ajustes

**Bom.** O texto do bloqueio é de produto, não de manual de API. Lembrete ter–sex 14h em pastilhas é claro. Sigla + cor da matéria, uma linha por disciplina.

**Mudar.** É uma **página de configurações de 2012**: tudo empilhado. Quatro âncoras no topo (Bloqueio, IA, Canvas, Rotina) resolvem. Semestre e vault não precisam aparecer no primeiro scroll. “Começar o 2027/1” é um botão discreto para um gesto raro e destrutivo — quando chegar dezembro, ele tem que ser um *fluxo*, não um botão no rodapé.

### Mini-timer

**Bom.** 420×92, âmbar, pausa, volta ao app. Não tenta encerrar (a trava não cabe). É o objeto certo para o Brave em tela cheia.

**Mudar.** O segundo ícone parece “parar” e é “abrir a janela”. Trocar por um ícone de janela mais óbvio, ou o rótulo no `title` já existe — o desenho que parece stop. Título da tarefa: duas linhas ou só a matéria (já está “Cálculo” em cima).

### Lembrete (14h, sem sessão)

**Bom.** Insiste, mostra a tarefa, Adiar e Hoje não estão na hierarquia certa (âmbar / secundário / texto).

**Mudar.** **Antes:** faixa em *todas* as telas + segundo Começar no Foco. **Depois:** no Foco, o visor assume o recado; nas outras, um chip na barra de título. “Hoje não” está bem quieto. Não infantilizaria (“bora estudar!!”). O tom atual está bom.

### Modal de encerrar (trava)

**Bom.** Véu escuro, “Trava ligada”, a frase em bloco que não seleciona, colar bloqueado, **Voltar a estudar** âmbar e Encerrar cinza. Isso é design de impulso, não de formulário. O check-in já vem da aula (“2 de 4 exercícios certos” / exercícios 3 e 4) — ótimo.

**Mudar.** **Antes:** a papelada (o que fez, onde travou, checkbox da tarefa com o título Stewart quebrando em três linhas) aparece *antes* de você ganhar o direito de sair. O modal fica alto. **Depois:** frase + os dois botões. Check-in e “terminei a tarefa” só depois da frase conferir, ou num segundo passo. Checkbox: “Terminei a tarefa de hoje” sem repetir os 90 caracteres.

Não suavizaria a frase. O atrito **é** a feature.

---

## 6. Textos da interface

O tom está certo: direto, adulto, sem “você consegue!”. Os parágrafos de ajuda repetem o README. Depois do dia 2, são ruído.

Reescritas (antes → depois):

- `A soma das horas previstas de cada dia vira a meta do dia, que a trava usa para liberar os sites.` → `A meta do dia é a soma destas horas. Antes dela, encerrar pede uma frase.`
- `Quanto falta para chegar a 60 em cada matéria. Lance a nota depois de cada prova e as metas se ajustam sozinhas.` → `Quanto falta para 60. Lance a nota; a meta do que falta se ajusta.`
- `Horas por dia e quantos dias seguidos você bateu a meta. Dia sem meta, como segunda e fim de semana, não quebra a sequência.` → `Dias seguidos com a meta. Segunda e fim de semana não quebram.`
- `Começar agora` e `Começar a estudar` → um só: **Começar**
- `Preparar a aula` no Foco (quando só navega) → **Abrir a aula** sempre; o preparar fica no formulário
- `Professor tire dúvidas e mande as suas respostas` → **Professor** / `dúvida ou foto da resolução`
- `Trava ligada` (ok) + `Para encerrar agora, digite a frase:` → **Digite a frase para encerrar**
- `Terminei a tarefa “3.4 (15 ímpares…)”` → **Terminei a tarefa de hoje**
- `Sites bloqueados` / `Até a sessão terminar.` (ok; não mexeria)
- `Bloqueio pronto` / `Liga quando o timer começar.` → **Bloqueio pronto** / `Liga ao começar`
- Chip `CAL Atividade avaliativa 2 em 16 dias` → **CAL AA2 · 16 dias** (o título inteiro fica no `title`)
- `de cada uma que falta` (embaixo do 65%) → **do que ainda vale nota**
- `Nova aula` / `Novo simulado` (ok)

O placeholder `Ex.: não entendi por que o Fm é 0,4` numa aula de Cálculo (já no outro relatório) é o pior texto da UI: ensina o vocabulário errado na hora da dúvida.

---

## 7. Primeiro uso e próximos semestres

**Hoje não existe app vazio.** Banco novo ganha o plano de 2026/2 (Cálculo e Arquitetura, tarefas até dezembro). Para *você* neste semestre, isso é um presente. Para 2027/1, é lixo se o seed não for trocado: o app “do zero” nasce com o semestre passado.

Não há guia. O caminho real de um semestre novo seria:

1. Ajustes → Começar o 2027/1 (botão no fim da página, fácil de não ver)
2. Cadastrar matérias (nome, sigla, cor) à mão
3. Colar o token do Canvas
4. Revisar as novidades no Calendário (a tela que esconde o calendário)
5. Importar o plano de ensino (outro botão)
6. Semana padrão (mais abaixo nos Ajustes)
7. Replanejar com a IA

São sete sítios. Nenhum diz “você está no passo 2 de 5”.

**Falta um fluxo “Novo semestre”**, não um tour com balões. Uma sequência:

1. Arquivar o que passou (o modal que já existe, bom).  
2. Matérias: nome / sigla / cor, uma lista curta.  
3. Canvas: colar o token (URL fixa, já sugerido).  
4. Plano de ensino: um PDF por matéria.  
5. Semana padrão: ter–sex, horas.  
6. Foco, com a primeira tarefa.

Ajustes volta a ser *ajuste*, não o onboarding. Empty states de Aula e Simulado já dizem o que fazer; os de Foco (“Sem tarefas para hoje”) e Notas (“Nenhuma matéria”) são curtos e certos. Não precisa de mascote.

Virada de semestre: o modal atual é claro (“estas matérias vão para as arquivadas”, checkbox das tarefas pendentes). O problema é **achar o botão**. Em dezembro, um aviso no Foco (“P3 passou. Arquivar 2026/2?”) vale mais que qualquer tutorial.

---

## 8. Features novas

Além do que já está no outro relatório (bloqueio agendado, caderno de erros, aula em passos, imprimir simulado, atalho de espaço). Aqui entram as de produto/interface.

| Feature | Momento | Problema | Como na tela | Impacto | Esforço | IA? |
|---|---|---|---|---|---|---|
| **Um “agora” no Foco** | Antes | Você cruza chips, atrasadas e o 65% de cabeça | Uma linha no visor: “Hoje: 3.4 e 3.5. Atrasada: ARQ aula 14. Risco: Cálculo 65% do que falta.” Clicável para a Notas | Alto | P | Não |
| **Constância no Foco** | Antes / depois | Uma tela só para o que cabe em 40px | Faixa: sequência + “1h12 / 8h esta semana”. Mapa some da navegação | Médio | P | Não |
| **Chip de lembrete na barra** | Antes | A faixa de 72px come Plano e Calendário | Fora do Foco: chip “Hora de estudar” na barra de título, que começa a sessão | Médio | P | Não |
| **Títulos de tarefa em duas linhas** | Durante | O assunto do dia é o que menos se lê | Visor, mini e lista: título curto + números em `--texto-3` | Alto | P | Não |
| **Modo sessão da Aula** | Durante | Artigo único convida a pular | Ver protótipo; conteúdo igual | Alto | M | Não |
| **Régua da meta com escala** | Durante | 30 tracinhos não se leem | 0 · 1h · 2h, marco na meta, preenchimento âmbar | Médio | P | Não |
| **Folha do simulado para imprimir** | Durante | Já no outro relatório | Botão no simulado pronto | Médio | P | Não |
| **Caderno de erros (índice)** | Depois | Já no outro relatório; aqui: **não é tela nova na lateral** | Seção em Notas, por matéria: o que errou nas aulas e nos simulados. Um clique → exercício ou tarefa | Alto | M | Não (lê o que já existe) |
| **Cartões das fórmulas** | Depois | “Para decorar” morre no scroll da aula | Em Notas ou no Foco, 5 minutos no fim da sessão: frente fórmula, verso o nome. Só o que a aula já gravou. Sem fogo, sem XP | Médio | M | Não |
| **Foco “véspera”** | Semestre | 25/11 e 02/12 não são lista Stewart | Preset no Começar: “só os erros desta matéria, 3h”. Reusa o caderno | Alto em nov/dez | M | Não |
| **Duas matérias nas Notas** | Semestre | Arquitetura some | Dois boletins lado a lado a 1200px; empilhados a 1000px, risco primeiro | Alto | P | Não |
| **Fluxo Novo semestre** | Semestre | Sete sítios, nenhum guia | Wizard de 5 passos; Ajustes emagrece | Alto na virada | M | Só o passo do PDF (já existe) |
| **Check-in como linha do tempo no Plano** | Depois | Os check-ins existem e ninguém volta neles | Sob o dia, as duas linhas (“fez / travou”) já aparecem; dar a elas o peso de um diário curto, não de metadata | Médio | P | Não |
| **Companion no celular** | Integração | O bloqueio não pega o telefone | **Não faria agora.** É outro app, outra loja, e o Bem-estar digital já existe. Um PWA só com o timer não bloqueia Instagram. Esforço G, impacto duvidoso | Baixo agora | G | Não |
| **Discord “está na hora”** | Integração | Lembrete do Windows some no meio do palco | Uma mensagem no Discord (que você deixou livre) às 14h. Cuidado para não virar distração. Eu **não** priorizaria | Baixo | M | Não |
| **Obsidian: nota do dia** | Integração | O painel é um dump; o check-in some no vault | Além do resumo, uma nota `2026-11-10.md` com fez/travou e a aula do dia. Sem IA | Médio | P | Não |

**Motivação, sem gamificação.** A sequência da Constância já é o máximo que eu colocaria. Não ponha fogo, liga, XP, “você está no top 10%”. O que motiva *neste* app já está no Foco: “faltam 48 min” e “16 dias para a AA2”. O 65% nas Notas é mais honesto que qualquer medalha. Se quiser um empurrão no fim da sessão: uma linha no modal livre (meta batida) — “2h. Cálculo ainda precisa de 65% no que falta.” Sem confete.

### O que tirar ou simplificar

- Tela Constância como item da lateral.
- Parágrafos de ajuda sob os h1 (esconder depois da primeira semana, ou só no vazio).
- Três LEDs antes de existir sessão.
- “Atualizar do Canvas” no título do Calendário.
- Segundo botão Começar.
- Recorde “1” ao lado de 26 semanas cinzas.
- Ajustes como oitavo nav do mesmo tamanho.

Não tiraria a trava, o mini-timer, a revisão da IA nem os chips de prova.

---

## 9. Top 5 — interface e design

1. **Um Começar.** Lembrete vira estado do visor (no Foco) e chip na barra (nas outras). Esforço P.  
2. **Título da tarefa legível.** Duas linhas no visor, no mini e na lista; números da Stewart em cinza na segunda linha. Esforço P.  
3. **Calendário = o mês.** Canvas em faixa “N novidades”. Esforço M.  
4. **Aula em modo sessão.** Uma parte, um exercício, professor embaixo. A página única fica como “ver tudo”. Esforço M.  
5. **Lateral com cinco destinos.** Foco, Plano, Calendário, Notas, Ajustes. Constância vira faixa no Foco; Aula e Simulado saem do Foco. Esforço M (é navegação, não skin).

## 10. Top 5 — features novas

1. **“Agora” no Foco** (hoje + atraso + risco de nota). Esforço P. Sem IA.  
2. **Caderno de erros dentro de Notas** (já argumentado no outro relatório; aqui: não abrir a 9ª tela). Esforço M. Sem IA.  
3. **Fluxo Novo semestre** (5 passos, em vez de caçar botões). Esforço M. IA só no PDF, que já existe.  
4. **Folha imprimível do simulado.** Esforço P. Sem IA.  
5. **Cartões das fórmulas no fim da sessão.** Esforço M. Sem IA.

Protótipos do depois: `docs/propostas-design/foco-depois.html`, `aula-sessao.html`, `calendario-depois.html`. Tokens copiados do `:root` de `estilos.css`. Abrir no navegador.
