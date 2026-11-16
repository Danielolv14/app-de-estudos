// Configuração guiada de quem instala do zero: as boas-vindas explicam o app, um cartão no canto leva a cada tela
// e mostra onde clicar (o alvo pisca), e o "Pronto" do fim diz para que serve cada tela.
// Passos: conectar o Canvas (e aplicar o que veio), montar o plano, conferir tudo, bloqueio, lembrete e o Foco.
// A pessoa faz tudo nas telas de verdade; o cartão só libera o "Próximo" quando o passo foi feito (ou ela pula).
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import type { Estado } from '@shared/tipos'
import { passosTutorial, TUTORIAL_FIM, type IdPasso, type PassoTutorial } from '@shared/tutorial'
import {
  IconeAjustes,
  IconeAula,
  IconeCadeado,
  IconeCalendario,
  IconeConstancia,
  IconeFechar,
  IconeFeito,
  IconeFoco,
  IconeNotas,
  IconePlano,
  IconeSimulado
} from './Icones'

type TelaPasso = PassoTutorial['tela']

type Texto = {
  instrucoes: string[]
  nota: string
  /** O que o cartão diz enquanto o passo não foi feito. */
  espera: string
  feito: string
}

/** O texto de cada passo. O do Canvas e o do plano mudam com o que já aconteceu (conectado, IA trabalhando...). */
function textoDoPasso(id: IdPasso, e: Estado): Texto {
  switch (id) {
    case 'canvas':
      if (!e.canvas.conectado)
        return {
          instrucoes: [
            'Clique em Abrir o Canvas (piscando). Abre a página de Configurações da sua conta, no navegador.',
            'Em Integrações aprovadas, clique em + Novo token de acesso. Em Finalidade, escreva App de Estudos e clique em Gerar token.',
            'Copie o token, cole no campo Token de acesso, aqui no app, e clique em Conectar.'
          ],
          nota: 'O token fica guardado criptografado neste PC e só vai para o Canvas. Sem Canvas? Pule: dá para cadastrar as matérias em Ajustes e as provas no Calendário.',
          espera: 'Esperando você conectar.',
          feito: ''
        }
      return {
        instrucoes: [
          'O app buscou no Canvas os seus cursos, as provas e os trabalhos. Eles aparecem aqui, em Novidades do Canvas.',
          'Confira o nome de cada matéria. O que não for do semestre, troque para Ignorar este curso.',
          'Desmarque o que não quer no calendário e clique em Aplicar (piscando).'
        ],
        nota: 'Daqui em diante o app confere o Canvas sozinho a cada 6 horas: data, valor e nota novos entram sem você fazer nada.',
        espera: e.canvas.sincronizando
          ? 'Buscando no Canvas...'
          : e.revisaoCanvas
            ? 'Confira as novidades e clique em Aplicar.'
            : e.canvas.erro
              ? e.canvas.erro
              : 'Nada novo veio do Canvas. Clique em Atualizar do Canvas, lá em cima.',
        feito: 'Matérias e avaliações no app. Repare na contagem das provas lá em cima.'
      }
    case 'plano': {
      const nota = 'A soma das tarefas do dia vira a meta do dia. É ela que libera os sites no fim da sessão.'
      if (!e.ia.exe)
        return {
          instrucoes: [
            'Clique em Nova tarefa (piscando).',
            'Escolha o dia, a matéria, o que fazer (por exemplo, Lista 3, exercícios 1 a 10) e quanto tempo leva.',
            'Salve. Monte assim os próximos dias.'
          ],
          nota: `${nota} Com a IA ligada (o Claude Code ou o Codex, do ChatGPT; veja em Ajustes, na parte da IA), ela monta o plano inteiro pelas provas.`,
          espera: 'Esperando você criar a primeira tarefa.',
          feito: 'Tarefa criada. A meta de cada dia aparece no Plano.'
        }
      return {
        instrucoes: [
          'Clique em Montar o plano com a IA (piscando).',
          'Se quiser, diga como quer estudar: os dias em que tem mais tempo, o que já sabe da prova. Em branco, a IA decide pelas provas e trabalhos.',
          'Leva alguns minutos. Quando a proposta aparecer aqui, confira e clique em Aplicar.'
        ],
        nota: `${nota} Prefere montar à mão? Use Nova tarefa.`,
        espera:
          e.ia.trabalho?.tipo === 'replanejar'
            ? 'A IA está montando o plano. Leva alguns minutos.'
            : e.propostaPlano
              ? 'A proposta chegou: confira e clique em Aplicar.'
              : 'Esperando você pedir o plano.',
        feito: 'Plano montado. A meta de cada dia aparece no Plano.'
      }
    }
    case 'conferir':
      return {
        instrucoes: [
          'Aqui no Calendário, veja se as provas e os trabalhos estão com a data e o valor certos. Clique em um para corrigir.',
          'Prova que o professor não lançou no Canvas não vem sozinha: use Adicionar ao calendário.',
          'Em Notas, veja quanto você já tirou e quanto falta para passar. No Plano, confira as tarefas de cada dia.'
        ],
        nota: 'No que veio do Canvas, o nome que você der fica; a data, o valor e a nota continuam vindo do Canvas.',
        espera: '',
        feito: ''
      }
    case 'bloqueio':
      return {
        instrucoes: ['Clique em Instalar o bloqueio.', 'O Windows pergunta se o app pode fazer alterações: clique em Sim. É só desta vez.'],
        nota: 'Durante a sessão, Instagram e WhatsApp Web não abrem, e WhatsApp, Steam, Epic e Riot são fechados. Dá para acrescentar sites na lista logo abaixo. Sem o bloqueio, o timer funciona igual.',
        espera: 'Esperando você fazer na tela.',
        feito: 'Bloqueio instalado. Ele só liga quando você começa a estudar.'
      }
    case 'lembrete':
      return {
        instrucoes: ['Marque os dias em que você costuma estudar.', 'Ajuste o horário de cada dia.'],
        nota: 'Na hora, aparece um aviso que se repete até você começar o timer. Para isso o app abre junto com o Windows, escondido na bandeja.',
        espera: 'Esperando você fazer na tela.',
        feito: 'Lembrete ligado.'
      }
    case 'foco':
      return {
        instrucoes: [
          'Escolha a tarefa de hoje na lista ao lado.',
          'Clique em Começar a estudar. O timer conta para cima e os sites ficam bloqueados.',
          'Pausar não libera os sites. Encerrar com a meta batida só pede um resumo do que você fez.'
        ],
        nota: 'Encerrar antes da meta pede uma frase digitada (colar não funciona). Fechar a janela não fecha o app: ele fica na bandeja, perto do relógio.',
        espera: '',
        feito: ''
      }
  }
}

export function Tutorial({ estado, tela, irPara }: { estado: Estado; tela: string; irPara: (t: TelaPasso) => void }) {
  const n = estado.tutorial ?? 0
  const ir = (p: number | null) => void window.api.irTutorial(p)
  if (n === 0) return <BoasVindas ir={ir} />
  if (n >= TUTORIAL_FIM)
    return (
      <Pronto
        terminar={() => {
          ir(null)
          irPara('foco')
        }}
      />
    )
  // A chave remonta o cartão a cada passo: ele abre de novo e leva até a tela do passo.
  return <Cartao key={n} n={n} estado={estado} tela={tela} irPara={irPara} ir={ir} />
}

// ---------- Boas-vindas ----------

function BoasVindas({ ir }: { ir: (p: number | null) => void }) {
  const itens: [ReactNode, string, string][] = [
    [<IconeCalendario key="k" />, 'Direto do Canvas.', 'As matérias, as provas, os trabalhos e as notas vêm sozinhos e se atualizam a cada 6 horas.'],
    [<IconeFoco key="f" />, 'Timer que conta para cima', 'ligado a uma tarefa do plano. A soma das tarefas do dia vira a meta do dia.'],
    [<IconeCadeado key="c" />, 'Bloqueio durante a sessão.', 'Instagram, WhatsApp Web e jogos não abrem. Para parar antes da meta, você digita uma frase.'],
    [<IconeNotas key="n" />, 'Provas à vista.', 'Contagem regressiva no topo e a conta de quanto falta para passar em cada matéria.'],
    [<IconeAula key="a" />, 'IA opcional.', 'Monta o plano pelas provas, dá aula e faz simulado com correção pela foto da folha. Precisa de um plano pago do Claude ou do ChatGPT.']
  ]
  return (
    <div className="fundo-modal">
      <div className="modal tutorial-entrada" role="dialog" aria-modal="true" aria-labelledby="tutorial-titulo">
        <p className="tutorial__olho">Primeira vez aqui</p>
        <h2 id="tutorial-titulo">Bem-vindo ao App de Estudos</h2>
        <p className="tutorial-entrada__lede">
          O app junta o seu plano de estudos, o calendário de provas e um timer. Enquanto o timer conta, o que distrai fica fechado.
        </p>
        <ul className="tutorial-itens">
          {itens.map(([icone, titulo, texto]) => (
            <li key={titulo}>
              <span className="tutorial-itens__icone">{icone}</span>
              <span>
                <strong>{titulo}</strong> {texto}
              </span>
            </li>
          ))}
        </ul>
        <p className="tutorial-entrada__lede">
          Vamos deixar tudo pronto em 6 passos: conectar o Canvas, montar o plano, conferir tudo e ligar o bloqueio. Você faz cada coisa na tela de verdade, e um cartão no canto mostra onde clicar.
        </p>
        <div className="tutorial-entrada__fim">
          <span className="mudo">Dá para abrir de novo em Ajustes, no fim da tela.</span>
          <button className="tecla tecla--pequena" onClick={() => ir(null)}>
            Agora não
          </button>
          <button className="tecla tecla--ambar" data-acao="comecar-tutorial" onClick={() => ir(1)}>
            Começar
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------- Cartão de cada passo ----------

function Cartao(p: { n: number; estado: Estado; tela: string; irPara: (t: TelaPasso) => void; ir: (p: number | null) => void }) {
  const { n, estado, tela, irPara, ir } = p
  const passos = passosTutorial(estado)
  const passo = passos[n - 1]
  const texto = textoDoPasso(passo.id, estado)
  const [aberto, setAberto] = useState(true)
  const cartao = useRef<HTMLElement>(null)
  const lado = useLadoLivre(cartao, passo.alvo, aberto)

  const mostrar = () => {
    irPara(passo.tela)
    // Depois de a tela trocar, rola até o começo da parte onde está o que pisca (a seção ou o painel), no alto da tela:
    // embaixo fica o cartão.
    const rolar = () => {
      const alvo = document.querySelector(`[data-tutorial="${passo.alvo}"]`)
      ;(alvo?.closest('.secao, .painel') ?? alvo)?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    }
    for (const ms of [150, 500]) setTimeout(rolar, ms)
  }
  // Abre na tela do passo e muda junto quando o passo muda de tela (o Canvas conectou: vai para o Calendário).
  useEffect(mostrar, [passo.tela])

  const ultimo = n === passos.length
  const fora = tela !== passo.tela

  if (!aberto)
    return (
      <button className="tutorial-mini" onClick={() => setAberto(true)} title="Abrir a configuração guiada">
        {passo.feito && !passo.soExplica ? <IconeFeito tamanho={14} /> : <span className="tutorial__espera" />}
        Passo {n} de {passos.length}: {passo.titulo}
      </button>
    )

  return (
    <section ref={cartao} className={`tutorial ${lado === 'esquerda' ? 'tutorial--esquerda' : ''}`} aria-label="Configuração guiada">
      <div className="tutorial__topo">
        <span className="tutorial__conta">
          Passo {n} de {passos.length}
        </span>
        <span className="tutorial__trilha" aria-hidden>
          {passos.map((x, i) => (
            <i key={x.id} className={i + 1 < n ? 'feito' : i + 1 === n ? 'atual' : ''} />
          ))}
        </span>
        <button className="botao-texto tutorial__minimizar" onClick={() => setAberto(false)} title="Minimizar" aria-label="Minimizar">
          <span aria-hidden>–</span>
        </button>
        <button className="botao-texto" onClick={() => ir(null)} title="Fechar a configuração guiada" aria-label="Fechar a configuração guiada">
          <IconeFechar />
        </button>
      </div>

      <h2>
        {passo.titulo}
        {passo.opcional && <span className="tutorial__opcional">opcional</span>}
      </h2>
      <ol className="tutorial__passos">
        {texto.instrucoes.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ol>
      <p className="tutorial__nota">{texto.nota}</p>

      {!passo.soExplica && (
        <p className={`tutorial__status ${passo.feito ? 'tutorial__status--feito' : ''}`} role="status">
          {passo.feito ? <IconeFeito tamanho={15} /> : <span className="tutorial__espera" />}
          <span>{passo.feito ? texto.feito : texto.espera}</span>
        </p>
      )}

      <div className="tutorial__botoes">
        {n > 1 && (
          <button className="botao-texto" onClick={() => ir(n - 1)}>
            Voltar
          </button>
        )}
        {fora && (
          <button className="botao-texto" onClick={mostrar}>
            Mostrar onde
          </button>
        )}
        <span className="tutorial__espaco" />
        {!passo.feito && (
          <button className="tecla tecla--pequena" data-acao="pular" onClick={() => ir(n + 1)}>
            Pular
          </button>
        )}
        <button className="tecla tecla--pequena tecla--ambar" data-acao="proximo" disabled={!passo.feito} onClick={() => ir(n + 1)}>
          {ultimo ? 'Concluir' : 'Próximo'}
        </button>
      </div>
    </section>
  )
}

type Caixa = { l: number; r: number; t: number; b: number }

/**
 * O cartão fica no canto direito, embaixo; se ali ele cobre o que pisca (ou o que tem `data-tutorial-ver` com o mesmo
 * alvo, como o Conectar do Canvas) e do lado esquerdo não cobre, ele vai para a esquerda. Confere de tempos em tempos,
 * porque a pessoa rola a tela e o que pisca aparece depois (a revisão do Canvas chega segundos depois de conectar).
 */
function useLadoLivre(cartao: RefObject<HTMLElement | null>, alvo: string, aberto: boolean): 'direita' | 'esquerda' {
  const [lado, setLado] = useState<'direita' | 'esquerda'>('direita')
  useEffect(() => {
    if (!aberto) return
    const conferir = () => {
      const c = cartao.current
      if (!c) return
      const margem = 22
      const w = c.offsetWidth
      const b = window.innerHeight - margem
      const t = b - c.offsetHeight
      const lateral = document.querySelector('.lateral')?.getBoundingClientRect().right ?? 0
      const direita: Caixa = { l: window.innerWidth - margem - w, r: window.innerWidth - margem, t, b }
      const esquerda: Caixa = { l: lateral + margem, r: lateral + margem + w, t, b }
      const alvos = [...document.querySelectorAll(`[data-tutorial="${alvo}"], [data-tutorial-ver="${alvo}"]`)]
        .map((e) => e.getBoundingClientRect())
        .filter((x) => x.width > 0 && x.height > 0)
      const cobre = (k: Caixa) => alvos.some((a) => a.left < k.r && a.right > k.l && a.top < k.b && a.bottom > k.t)
      setLado(cobre(direita) && !cobre(esquerda) ? 'esquerda' : 'direita')
    }
    conferir()
    const id = setInterval(conferir, 300)
    return () => clearInterval(id)
  }, [alvo, aberto, cartao])
  return lado
}

// ---------- Fim ----------

const TELAS: [ReactNode, string, string][] = [
  [<IconeFoco key="1" />, 'Foco', 'O timer, a meta do dia e as tarefas de hoje.'],
  [<IconeAula key="2" />, 'Aula', 'A IA explica o tema da tarefa, passa exercícios e corrige as suas respostas.'],
  [<IconePlano key="3" />, 'Plano', 'As tarefas de cada dia. A soma vira a meta.'],
  [<IconeCalendario key="4" />, 'Calendário', 'Provas, trabalhos e aulas, com a contagem regressiva.'],
  [<IconeNotas key="5" />, 'Notas', 'Quanto você tirou e quanto falta para passar.'],
  [<IconeSimulado key="6" />, 'Simulado', 'A IA monta uma prova no estilo da avaliação e corrige pela foto.'],
  [<IconeConstancia key="7" />, 'Constância', 'As horas de cada dia e a sua sequência de metas batidas.'],
  [<IconeAjustes key="8" />, 'Ajustes', 'Canvas, bloqueio, lembrete, matérias e a IA.']
]

function Pronto({ terminar }: { terminar: () => void }) {
  return (
    <div className="fundo-modal">
      <div className="modal tutorial-entrada" role="dialog" aria-modal="true" aria-labelledby="tutorial-pronto">
        <p className="tutorial__olho">Configuração feita</p>
        <h2 id="tutorial-pronto">Pronto. Agora é estudar.</h2>
        <p className="tutorial-entrada__lede">Para que serve cada tela da lateral:</p>
        <ul className="tutorial-itens tutorial-itens--telas">
          {TELAS.map(([icone, nome, texto], i) => (
            <li key={nome}>
              <span className="tutorial-itens__icone">{icone}</span>
              <span>
                <strong>{nome}</strong> <kbd>Ctrl+{i + 1}</kbd>
                <br />
                {texto}
              </span>
            </li>
          ))}
        </ul>
        <p className="tutorial-entrada__lede tutorial-entrada__lede--pequena">
          Montar o plano, a Aula e o Simulado usam a IA: o Claude Code (com plano pago do Claude) ou o Codex (com o ChatGPT pago), instalado
          no PC. Veja em Ajustes, na parte da IA. O resto funciona sem ela.
        </p>
        <div className="tutorial-entrada__fim">
          <span className="mudo">Para ver este passo a passo de novo: Ajustes, no fim da tela.</span>
          <button className="tecla tecla--ambar" data-acao="terminar-tutorial" onClick={terminar}>
            Ir para o Foco
          </button>
        </div>
      </div>
    </div>
  )
}
