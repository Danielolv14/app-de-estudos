Agora quero uma segunda rodada de avaliação do App de Estudos (esta pasta, C:\Projects\Estudos), mas **sem foco técnico**. Pense como designer de produto e como aluno que vai usar o app todo dia. Quero saber: o design está bom? A interface é clara e agradável? O que mudar? Que features novas fariam diferença?

Antes de começar, leia o seu relatório anterior, `docs/avaliacao-cursor.md`. **Não repita** os bugs nem as melhorias técnicas que estão lá (sono do PC, bloqueio fail-closed, trava das listas, prompt da Aula etc.). Se uma ideia de lá também for de design, só cite e avance. Leia também o `README.md` para lembrar o que cada tela faz.

## Regras (as mesmas de antes)
- **Não altere nenhum arquivo do projeto e não faça commit.** Você só pode criar arquivos dentro de `docs/` (está fora do git).
- O app de verdade está instalado e aberto neste PC, com os meus dados e o serviço de bloqueio. Rode o app **sempre** com `--dados` numa pasta temporária e com `--sem-bloqueio` (o modo de captura já desliga o bloqueio).
- Não dispare tarefas de IA de verdade nem conecte o Canvas. Para ver as telas da IA, use os prints com dados falsos.

## Como ver o app (PowerShell, na raiz)
```powershell
$env:PATH = "C:\Users\danie\AppData\Local\nvm\v24.14.0;$env:PATH"
npm run build
$t = Join-Path $env:TEMP "avaliacao-design"
Remove-Item -Recurse -Force $t -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force "$t\dados", "$t\dados-lembrete", "$t\livre" | Out-Null
$flags = "--disable-features=CalculateNativeWinOcclusion", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding"

# 1) Todas as telas no meio de uma sessão, com dados falsos da IA, mais o modal de encerrar (trava) e o mini-timer
npx electron . --captura="$t\prints" --dados="$t\dados" --agora=2026-11-10T15:12 --captura-sessao --captura-ia --captura-trava @flags

# 2) O começo do dia: o lembrete das 14h, antes de começar a sessão
npx electron . --captura="$t\prints-lembrete" --dados="$t\dados-lembrete" --agora=2026-11-10T14:05 --captura-lembrete --captura-ia @flags

# 3) Para usar à mão (redimensione a janela até o mínimo de 1000 x 680, clique em tudo)
npx electron . --dados="$t\livre" --sem-bloqueio
```
Os PNGs ficam em `$t\prints` e `$t\prints-lembrete`; olhe todos. No modo à mão, feche pela bandeja (botão direito, Sair).

## O visual que eu escolhi (para você avaliar, não para trocar do nada)
- Base escura e neutra. A profundidade vem do tom das superfícies e de bordas finas, quase sem sombra.
- Uma cor de destaque, o **âmbar**, só no botão principal, no estado ativo, no timer contando e nas contagens.
- A cor de cada matéria aparece só como bolinha ou traço fino.
- Fontes Geist e Geist Mono (o timer e os números usam a Geist Mono).
- Grade e brilho decorativos (`componentes/Decoracao.tsx`).
- Toda cor é token no `:root` de `src/renderer/src/estilos.css`.
- Em `docs/visual/` estão as 3 direções que eu considerei antes de escolher (`a-braun`, `b-receiver`, `c-caderno`, com PNG). Pode comparar.

Se achar que alguma dessas regras atrapalha, diga qual e por quê, e mostre a alternativa. Mas não proponha "trocar tudo".

## Sobre mim (para as ideias fazerem sentido)
- Aluno da PUC Minas. Estudo de terça a sexta à tarde, no PC. Segunda é o dia do estágio presencial.
- Neste semestre: Cálculo I e Arquitetura de Computadores, com as últimas provas entre 26/11 e 11/12, e eu preciso de nota.
- Resolvo exercício no papel e mando foto. Uso o Obsidian para as notas e o Brave. Não gosto de Pomodoro.
- Vou usar o app nos próximos semestres, com outras matérias.

## O que avaliar
1. **Primeira impressão:** abra como se nunca tivesse visto. O que chama atenção, o que confunde e o que parece amador ou genérico. O app passa a sensação de foco?
2. **Design visual:**
   - **Hierarquia:** o que é mais importante em cada tela aparece primeiro?
   - **Tipografia:** tamanhos, pesos, títulos e textos longos (a Aula tem muito texto).
   - **Espaço e alinhamento:** ritmo, densidade e grade.
   - **Cor e contraste:** confira o contraste dos tokens de texto (`--texto-2`, `--texto-3`) sobre as superfícies, com os números (WCAG AA). O âmbar está bem usado?
   - **Consistência:** botões, painéis, listas, ícones e estados (hover, foco, desabilitado) entre as telas.
   - **Personalidade:** o app tem cara própria ou parece um template?
3. **Navegação e organização:**
   - São 8 telas (Foco, Aula, Plano, Calendário, Notas, Simulado, Constância, Ajustes). Faz sentido? O que você juntaria, separaria ou mudaria de ordem?
   - Conte quantos cliques leva o meu dia: abrir, começar, estudar com a Aula, encerrar, ver como foi.
   - O que está escondido e deveria estar à vista, e o contrário.
4. **Tela por tela** (inclua o mini-timer, o lembrete e o modal de encerrar): o que está bom, o que mudar, e a proposta concreta, descrevendo o "antes" e o "depois" do layout.
5. **Textos da interface:** o tom, o tamanho e o que está confuso. Dê exemplos de reescrita no formato "antes → depois".
6. **Primeiro uso e próximos semestres:** como é abrir o app vazio, cadastrar as matérias e virar o semestre. Falta um guia?
7. **Features novas**, além das que já estão no seu relatório. Pense por momento:
   - antes de estudar (planejar a semana, saber o que priorizar);
   - durante (foco, Aula, exercícios);
   - depois (revisão espaçada, fixar o que aprendi, ver progresso);
   - no semestre (notas, provas, Canvas);
   - motivação (sem infantilizar e sem gamificação boba);
   - integrações (celular, Obsidian, Canvas).

   Para cada uma, diga o problema que resolve, como funcionaria na tela, o impacto, o esforço (P, M ou G) e se usa a IA (gasta a minha assinatura). Diga também **o que tirar ou simplificar**.

## Entregas
- Relatório em `docs/avaliacao-design-cursor.md`, em português simples, com:
  1. **Resumo** em até 5 linhas, com notas de 0 a 10 para visual, clareza de uso e utilidade das features, e o porquê de cada uma.
  2. As seções 1 a 7 acima.
  3. **Top 5 mudanças de interface e design** e **top 5 features novas**, em ordem, com o esforço.
- **Protótipos (opcional, no máximo 3):** se ajudar a mostrar uma mudança importante, faça uma página HTML estática em `docs/propostas-design/`, com os mesmos tokens de cor do `:root` do `estilos.css`, mostrando o "depois". Use dados de exemplo parecidos com os dos prints.
- No chat, mande só o resumo e os dois top 5.

Seja honesto e específico: aponte a tela, o elemento e o que fazer. Não elogie à toa. Quando for gosto pessoal e não problema de uso, diga que é gosto.
