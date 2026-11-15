import { describe, expect, it } from 'vitest'
import { CONFIG_PADRAO, configPrimeiroUso } from '@shared/padroes'
import { NOME_MATERIA_NOVA, passoAtual, passosTutorial, TUTORIAL_FIM } from '@shared/tutorial'
import type { EstadoCanvas, Materia, StatusBloqueio, Tarefa } from '@shared/tipos'

const SEM_BLOQUEIO: StatusBloqueio = { instalado: false, vivo: false, bloqueado: false, desatualizado: false, erro: null }
const SEM_CANVAS: EstadoCanvas = {
  url: CONFIG_PADRAO.canvasUrl,
  conectado: false,
  usuario: null,
  sincronizando: false,
  ultimaSync: null,
  erro: null,
  cursos: [],
  eventosDoCanvas: []
}

const vazio = () => ({
  materias: [] as Materia[],
  tarefas: [] as Tarefa[],
  config: configPrimeiroUso(CONFIG_PADRAO),
  bloqueio: SEM_BLOQUEIO,
  canvas: SEM_CANVAS,
  tutorial: 1 as number | null
})

const materia = (parcial: Partial<Materia> = {}): Materia => ({
  id: 1,
  nome: 'Cálculo',
  cor: '#7FA8FF',
  arquivada: false,
  semestre: '2026/2',
  bibliografia: '',
  sigla: '',
  ...parcial
})

const feitos = (e: ReturnType<typeof vazio>) =>
  passosTutorial(e)
    .filter((p) => p.feito)
    .map((p) => p.id)

describe('configPrimeiroUso', () => {
  it('quem instala do zero começa sem bloqueio agendado, sem lembrete e sem resumo no Obsidian', () => {
    const c = configPrimeiroUso({ ...CONFIG_PADRAO, caminhoResumoVault: 'C:\\vault\\painel.md' })
    expect(c.bloqueioAgendado.every((h) => !h.ativo)).toBe(true)
    expect(c.bloqueioAgendado).toHaveLength(7)
    expect(c.lembretes.every((l) => !l.ativo)).toBe(true)
    expect(c.lembretes).toHaveLength(7)
    expect(c.caminhoResumoVault).toBe('')
  })

  it('não mexe no resto: listas do bloqueio, IA e Canvas ficam como o padrão', () => {
    const c = configPrimeiroUso(CONFIG_PADRAO)
    expect(c.dominios).toEqual(CONFIG_PADRAO.dominios)
    expect(c.processos).toEqual(CONFIG_PADRAO.processos)
    expect(c.modeloIa).toBe(CONFIG_PADRAO.modeloIa)
    expect(c.canvasUrl).toBe(CONFIG_PADRAO.canvasUrl)
  })

  it('o padrão de quem já usa continua com o bloqueio agendado de segunda a sexta', () => {
    expect(CONFIG_PADRAO.bloqueioAgendado.filter((h) => h.ativo)).toHaveLength(5)
  })
})

describe('configuração guiada', () => {
  it('são 6 passos: Canvas, plano, conferir, e depois bloqueio, lembrete e Foco', () => {
    const passos = passosTutorial(vazio())
    expect(passos.map((p) => p.id)).toEqual(['canvas', 'plano', 'conferir', 'bloqueio', 'lembrete', 'foco'])
    expect(passos.filter((p) => p.opcional).map((p) => p.id)).toEqual(['bloqueio', 'lembrete'])
    expect(passos.filter((p) => p.soExplica).map((p) => p.id)).toEqual(['conferir', 'foco'])
    expect(TUTORIAL_FIM).toBe(passos.length + 1)
  })

  it('não tem passo de cadastrar matéria nem prova à mão: elas vêm do Canvas', () => {
    const ids: string[] = passosTutorial(vazio()).map((p) => p.id)
    expect(ids).not.toContain('materias')
    expect(ids).not.toContain('provas')
  })

  it('app vazio: só os que explicam (conferir e Foco) já vêm feitos', () => {
    expect(feitos(vazio())).toEqual(['conferir', 'foco'])
  })

  it('Canvas: antes de conectar, o token em Ajustes; conectado, o Aplicar da revisão no Calendário', () => {
    const e = vazio()
    expect(passosTutorial(e)[0]).toMatchObject({ tela: 'ajustes', alvo: 'canvas', feito: false })
    e.canvas = { ...SEM_CANVAS, conectado: true }
    expect(passosTutorial(e)[0]).toMatchObject({ tela: 'calendario', alvo: 'aplicar-canvas', feito: false })
    // Aplicou a revisão: as matérias dos cursos entraram.
    e.materias = [materia()]
    expect(passosTutorial(e)[0].feito).toBe(true)
  })

  it('Canvas só conta conectado; matéria sem nome, "Nova matéria" ou arquivada não contam', () => {
    const e = vazio()
    e.materias = [materia({ nome: 'Cálculo 2' })]
    expect(feitos(e)).not.toContain('canvas')
    e.canvas = { ...SEM_CANVAS, conectado: true }
    e.materias = [materia({ nome: NOME_MATERIA_NOVA }), materia({ id: 2, nome: '  ' }), materia({ id: 3, arquivada: true })]
    expect(feitos(e)).not.toContain('canvas')
    e.materias = [...e.materias, materia({ id: 4, nome: 'Cálculo 2' })]
    expect(feitos(e)).toContain('canvas')
  })

  it('cada passo marca sozinho quando a pessoa faz a coisa', () => {
    const e = vazio()
    e.canvas = { ...SEM_CANVAS, conectado: true }
    e.materias = [materia()]
    e.tarefas = [{ id: 1, materiaId: 1, data: '2026-11-16', titulo: 'Lista 1', detalhe: '', minutos: 60, feita: false, ordem: 0 }]
    e.bloqueio = { ...SEM_BLOQUEIO, instalado: true }
    e.config = { ...e.config, lembretes: e.config.lembretes.map((l, i) => ({ ...l, ativo: i === 2 })) }
    expect(feitos(e)).toEqual(['canvas', 'plano', 'conferir', 'bloqueio', 'lembrete', 'foco'])
  })

  it('cada passo leva à tela certa e faz piscar o lugar de clicar', () => {
    const destinos = Object.fromEntries(passosTutorial(vazio()).map((p) => [p.id, `${p.tela} > ${p.alvo}`]))
    expect(destinos).toEqual({
      canvas: 'ajustes > canvas',
      plano: 'plano > planejar',
      conferir: 'calendario > conferir',
      bloqueio: 'ajustes > instalar-bloqueio',
      lembrete: 'ajustes > lembretes',
      foco: 'foco > comecar'
    })
  })

  it('passo atual: nenhum nas boas-vindas, no fim e com o tutorial fechado', () => {
    expect(passoAtual({ ...vazio(), tutorial: 0 })).toBeNull()
    expect(passoAtual({ ...vazio(), tutorial: null })).toBeNull()
    expect(passoAtual({ ...vazio(), tutorial: TUTORIAL_FIM })).toBeNull()
    expect(passoAtual({ ...vazio(), tutorial: 2 })?.id).toBe('plano')
    expect(passoAtual({ ...vazio(), tutorial: 6 })?.id).toBe('foco')
  })
})
