// "Relatar um problema": monta o texto que quem testa o app manda de volta (WhatsApp ou arquivo).
// Vai a versão, o Windows, a situação de cada parte do app em números e os últimos erros e avisos.
// Não vai token, nome da conta do Canvas, nome de matéria nem o texto das tarefas: a situação vai em números.
// Os avisos vão como apareceram na tela; a pessoa vê tudo antes de mandar.
import type { Estado } from '@shared/tipos'
import { TUTORIAL_FIM } from '@shared/tutorial'
import { limparSegredos } from './erros'

export type DadosRelatorio = {
  /** O que a pessoa escreveu (o que aconteceu, o que estava fazendo). */
  texto: string
  agora: number
  instalado: boolean
  sistema: { windows: string; arquitetura: string; electron: string }
  estado: Pick<
    Estado,
    | 'versao'
    | 'materias'
    | 'tarefas'
    | 'eventos'
    | 'ativa'
    | 'config'
    | 'bloqueio'
    | 'agendado'
    | 'ia'
    | 'canvas'
    | 'revisaoCanvas'
    | 'propostaPlano'
    | 'tutorial'
    | 'atualizacao'
  >
  /** Avisos que apareceram na tela desde que o app abriu (os mais novos por último). */
  avisos: { quando: number; texto: string }[]
  /** Erros do erros.log (os mais novos por último). */
  erros: string[]
}

const dois = (n: number) => String(n).padStart(2, '0')
function quando(t: number): string {
  const d = new Date(t)
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} ${dois(d.getHours())}:${dois(d.getMinutes())}`
}
const sim = (b: boolean) => (b ? 'sim' : 'não')

export function montarRelatorio(d: DadosRelatorio): string {
  const e = d.estado
  const ativas = e.materias.filter((m) => !m.arquivada)
  const feitas = e.tarefas.filter((t) => t.feita).length
  const lembretes = e.config.lembretes.filter((l) => l.ativo).length
  const agendados = e.config.bloqueioAgendado.filter((h) => h.ativo).length
  const tutorial =
    e.tutorial === null
      ? 'fechada'
      : e.tutorial === 0
        ? 'nas boas-vindas'
        : e.tutorial >= TUTORIAL_FIM
          ? 'na tela do fim'
          : `no passo ${e.tutorial} de ${TUTORIAL_FIM - 1}`
  const at = e.atualizacao

  const linhas = [
    'Relatório do App de Estudos',
    `Gerado em ${quando(d.agora)}`,
    '',
    'O que aconteceu:',
    d.texto.trim() || '(não escreveu nada)',
    '',
    `App: ${e.versao}${d.instalado ? '' : ' (rodando fora do instalador)'}`,
    `Windows: ${d.sistema.windows} (${d.sistema.arquitetura}), Electron ${d.sistema.electron}`,
    '',
    'Situação:',
    `- Configuração guiada: ${tutorial}`,
    `- Matérias: ${ativas.length} (arquivadas: ${e.materias.length - ativas.length}); tarefas: ${e.tarefas.length} (feitas: ${feitas}); avaliações e eventos: ${e.eventos.length}`,
    `- Sessão: ${e.ativa ? `${e.ativa.status}, começou ${quando(e.ativa.inicio)}` : 'nenhuma'}`,
    `- Canvas: conectado ${sim(e.canvas.conectado)}, sincronizando ${sim(e.canvas.sincronizando)}, última sincronia ${e.canvas.ultimaSync ? quando(e.canvas.ultimaSync) : 'nunca'}, cursos ${e.canvas.cursos.length}, revisão esperando ${sim(!!e.revisaoCanvas)}${e.canvas.erro ? `, erro: ${e.canvas.erro}` : ''}`,
    `- Bloqueio: instalado ${sim(e.bloqueio.instalado)}, serviço respondendo ${sim(e.bloqueio.vivo)}, sites bloqueados agora ${sim(e.bloqueio.bloqueado)}, precisa reinstalar ${sim(e.bloqueio.desatualizado)}${e.bloqueio.erro ? `, erro: ${e.bloqueio.erro}` : ''}`,
    `- Bloqueio agendado: ${agendados} ${agendados === 1 ? 'dia' : 'dias'}${e.agendado.ligado ? ', ligado agora' : ''}; lembretes: ${lembretes} ${lembretes === 1 ? 'dia' : 'dias'}; abrir com o Windows: ${sim(e.config.iniciarComWindows)}`,
    `- IA: ${e.ia.provedor === 'codex' ? 'Codex' : 'Claude Code'} (escolha: ${e.config.provedorIa}) encontrado ${sim(!!e.ia.exe)}, trabalhando ${e.ia.trabalho ? `sim (${e.ia.trabalho.tipo})` : 'não'}, proposta de plano esperando ${sim(!!e.propostaPlano)}${e.ia.ultimo && !e.ia.ultimo.ok ? `, última falha: ${e.ia.ultimo.mensagem}` : ''}`,
    `- Atualização: ${at.situacao}${at.versao ? ` (${at.versao})` : ''}${at.erro ? `, erro: ${at.erro}` : ''}`,
    '',
    'Últimos avisos na tela:',
    ...(d.avisos.length > 0 ? d.avisos.slice(-10).map((a) => `- ${quando(a.quando)} ${a.texto}`) : ['(nenhum desde que o app abriu)']),
    '',
    'Erros registrados (os mais novos por último):',
    ...(d.erros.length > 0 ? d.erros.slice(-15) : ['(nenhum)'])
  ]
  return limparSegredos(linhas.join('\n'))
}
