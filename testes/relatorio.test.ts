import { EventEmitter } from 'node:events'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { limparSegredos, RegistroErros } from '../src/main/erros'
import { montarRelatorio, type DadosRelatorio } from '../src/main/relatorio'
import { Atualizacao, mensagemDeErro, type Atualizador } from '../src/main/atualizacao'
import { CONFIG_PADRAO, configPrimeiroUso } from '@shared/padroes'
import type { EstadoAtualizacao, Materia, Tarefa } from '@shared/tipos'

const TOKEN_CANVAS = '7~AbCdEfGhIjKlMnOpQrStUvWxYz0123456789AbCdEfGhIjKlMnOpQrSt'

describe('limparSegredos', () => {
  it('tira token do Canvas, Bearer, chave=valor e chaves de API', () => {
    const t = limparSegredos(
      `Falhou com ${TOKEN_CANVAS}. Authorization: Bearer abcdef123456789. url?access_token=xyz98765&per_page=100 senha: segredo123 sk-ant-api03-abcdefghijklmnopqrst ghp_abcdefghijklmnopqrstuvwxyz12`
    )
    expect(t).not.toContain('AbCdEfGh')
    expect(t).not.toContain('abcdef123456789')
    expect(t).not.toContain('xyz98765')
    expect(t).not.toContain('segredo123')
    expect(t).not.toContain('sk-ant')
    expect(t).not.toContain('ghp_')
    expect(t).toContain('per_page=100')
  })

  it('não mexe em texto comum, datas e números de versão', () => {
    const t = 'Não consegui falar com o Canvas em 15/11 às 20:30 (versão 1.8.0, código 404).'
    expect(limparSegredos(t)).toBe(t)
  })
})

describe('registro de erros', () => {
  it('grava no arquivo, lê os mais novos e nunca guarda o token', () => {
    const arquivo = join(mkdtempSync(join(tmpdir(), 'erros-')), 'erros.log')
    const r = new RegistroErros(arquivo, () => new Date(2026, 10, 15, 20, 30).getTime())
    r.registrar('canal canvas:conectar', new Error(`401 com o token ${TOKEN_CANVAS}`))
    r.registrar('tela', 'Cannot read properties of undefined')
    const ultimos = r.ultimos()
    expect(ultimos).toHaveLength(2)
    expect(ultimos[0]).toMatch(/^2026-11-15 20:30:00 \[canal canvas:conectar\] Error: 401 com o token \[token\]/)
    expect(ultimos[1]).toContain('[tela] Cannot read properties of undefined')
    expect(readFileSync(arquivo, 'utf8')).not.toContain('AbCdEf')
  })

  it('arquivo grande fica só com os mais novos', () => {
    const arquivo = join(mkdtempSync(join(tmpdir(), 'erros-')), 'erros.log')
    writeFileSync(arquivo, `${'x'.repeat(210_000)}\n---\n`)
    const r = new RegistroErros(arquivo, Date.now, 5)
    for (let i = 0; i < 8; i++) r.registrar('teste', `erro ${i}`)
    const ultimos = r.ultimos(100)
    expect(ultimos.some((e) => e.startsWith('xxxx'))).toBe(false)
    expect(readFileSync(arquivo, 'utf8').length).toBeLessThan(10_000)
    expect(ultimos.at(-1)).toContain('erro 7')
  })

  it('sem onde gravar, não quebra o app', () => {
    const r = new RegistroErros(join(tmpdir(), 'pasta-que-nao-existe-123', 'x', 'erros.log'))
    expect(() => r.registrar('teste', new Error('qualquer'))).not.toThrow()
    expect(r.ultimos()).toEqual([])
  })
})

const materia = (id: number, nome: string, arquivada = false): Materia => ({
  id,
  nome,
  cor: '#7FA8FF',
  arquivada,
  semestre: '2026/2',
  bibliografia: '',
  sigla: ''
})
const tarefa = (id: number, feita: boolean): Tarefa => ({
  id,
  materiaId: 1,
  data: '2026-11-16',
  titulo: 'Lista secreta de Cálculo',
  detalhe: '',
  minutos: 60,
  feita,
  ordem: id
})
const ATUALIZACAO: EstadoAtualizacao = { situacao: 'em-dia', versao: null, progresso: null, ultimaBusca: null, erro: null }

function dados(p: Partial<DadosRelatorio> = {}): DadosRelatorio {
  return {
    texto: 'Cliquei em Conectar e deu erro.',
    agora: new Date(2026, 10, 15, 20, 30).getTime(),
    instalado: true,
    sistema: { windows: '10.0.26200', arquitetura: 'x64', electron: '45.1.0' },
    estado: {
      versao: '1.8.0',
      materias: [materia(1, 'Cálculo II'), materia(2, 'Física I'), materia(3, 'Antiga', true)],
      tarefas: [tarefa(1, true), tarefa(2, false)],
      eventos: [],
      ativa: null,
      config: configPrimeiroUso(CONFIG_PADRAO),
      bloqueio: { instalado: true, vivo: false, bloqueado: false, desatualizado: false, erro: 'O serviço não respondeu.' },
      agendado: { noHorario: false, ligado: false, inicio: null, fim: null },
      ia: { provedor: 'claude', exe: null, encontrados: { claude: null, codex: null }, trabalho: null, ultimo: null, usosMes: 0, tokensMes: 0 },
      canvas: {
        url: 'https://pucminas.instructure.com',
        conectado: true,
        usuario: 'Fulano de Tal',
        sincronizando: false,
        ultimaSync: null,
        erro: 'O Canvas recusou o token.',
        cursos: [{ id: 1, nome: 'CÁLCULO II', materiaId: 1 }],
        eventosDoCanvas: []
      },
      revisaoCanvas: null,
      propostaPlano: null,
      tutorial: 1,
      atualizacao: ATUALIZACAO
    },
    avisos: [{ quando: new Date(2026, 10, 15, 20, 10).getTime(), texto: 'Canvas: 3 matérias novas.' }],
    erros: ['2026-11-15 20:29:00 [canal canvas:conectar] Error: 401'],
    ...p
  }
}

describe('relatório', () => {
  it('leva o que a pessoa escreveu, a versão, o Windows e a situação de cada parte', () => {
    const r = montarRelatorio(dados())
    expect(r).toContain('Cliquei em Conectar e deu erro.')
    expect(r).toContain('App: 1.8.0')
    expect(r).toContain('Windows: 10.0.26200 (x64), Electron 45.1.0')
    expect(r).toContain('Configuração guiada: no passo 1 de 6')
    expect(r).toContain('Matérias: 2 (arquivadas: 1); tarefas: 2 (feitas: 1)')
    expect(r).toContain('Canvas: conectado sim')
    expect(r).toContain('erro: O Canvas recusou o token.')
    expect(r).toContain('serviço respondendo não')
    expect(r).toContain('IA: Claude Code (escolha: auto) encontrado não')
    expect(r).toContain('Atualização: em-dia')
    expect(r).toContain('Canvas: 3 matérias novas.')
    expect(r).toContain('[canal canvas:conectar] Error: 401')
  })

  it('não leva token, nome da conta do Canvas, nome de matéria nem texto de tarefa', () => {
    const r = montarRelatorio(dados({ texto: `meu token é ${TOKEN_CANVAS}` }))
    expect(r).not.toContain('AbCdEf')
    expect(r).not.toContain('Fulano')
    expect(r).not.toContain('Cálculo II')
    expect(r).not.toContain('Física I')
    expect(r).not.toContain('Lista secreta')
  })

  it('sem texto, sem avisos e sem erros, diz isso em vez de deixar em branco', () => {
    const r = montarRelatorio(dados({ texto: '   ', avisos: [], erros: [], instalado: false }))
    expect(r).toContain('(não escreveu nada)')
    expect(r).toContain('(nenhum desde que o app abriu)')
    expect(r).toContain('(nenhum)')
    expect(r).toContain('rodando fora do instalador')
  })
})

/** Um autoUpdater falso: eventos à mão e chamadas registradas. */
function atualizadorFalso(): Atualizador & EventEmitter & { checkForUpdates: ReturnType<typeof vi.fn>; quitAndInstall: ReturnType<typeof vi.fn> } {
  const e = new EventEmitter() as EventEmitter & Atualizador
  e.autoDownload = false
  e.autoInstallOnAppQuit = false
  e.checkForUpdates = vi.fn(async () => {
    e.emit('checking-for-update')
    return null
  })
  e.quitAndInstall = vi.fn()
  return e as never
}

function montar(o: { ativo?: boolean; impedimento?: string | null } = {}) {
  const u = atualizadorFalso()
  const avisos: string[] = []
  const errosRegistrados: string[] = []
  const antes = vi.fn()
  const a = new Atualizacao(u, {
    ativo: o.ativo ?? true,
    agora: () => 1000,
    mudou: () => {},
    avisar: (t) => avisos.push(t),
    registrarErro: (origem) => errosRegistrados.push(origem),
    impedimento: () => o.impedimento ?? null,
    antesDeInstalar: antes
  })
  return { u, a, avisos, errosRegistrados, antes }
}

describe('atualização automática', () => {
  it('fora do app instalado fica desligada e não procura', async () => {
    const { u, a } = montar({ ativo: false })
    expect(a.estado().situacao).toBe('desligada')
    expect((await a.procurar()).ok).toBe(false)
    expect(u.checkForUpdates).not.toHaveBeenCalled()
  })

  it('liga o download sozinho e a instalação ao fechar o app', () => {
    const { u } = montar()
    expect(u.autoDownload).toBe(true)
    expect(u.autoInstallOnAppQuit).toBe(true)
  })

  it('procura, baixa mostrando a porcentagem e avisa uma vez só quando termina', async () => {
    const { u, a, avisos } = montar()
    await a.procurar()
    expect(a.estado()).toMatchObject({ situacao: 'procurando', ultimaBusca: 1000 })
    u.emit('update-available', { version: '1.8.1' })
    u.emit('download-progress', { percent: 42.6 })
    expect(a.estado()).toMatchObject({ situacao: 'baixando', versao: '1.8.1', progresso: 43 })
    expect((await a.procurar()).ok).toBe(false) // já está baixando
    u.emit('update-downloaded', { version: '1.8.1' })
    u.emit('update-downloaded', { version: '1.8.1' })
    expect(a.estado()).toMatchObject({ situacao: 'pronta', versao: '1.8.1', progresso: 100 })
    expect(avisos).toHaveLength(1)
    expect(avisos[0]).toContain('1.8.1')
    // A busca de rotina depois de baixada não tira o "pronta".
    u.emit('checking-for-update')
    expect(a.estado().situacao).toBe('pronta')
  })

  it('sem versão nova fica em dia; erro vira mensagem curta e vai para o registro', () => {
    const { u, a, errosRegistrados } = montar()
    u.emit('update-not-available', { version: '1.8.0' })
    expect(a.estado().situacao).toBe('em-dia')
    u.emit('error', new Error('net::ERR_INTERNET_DISCONNECTED'))
    expect(a.estado()).toMatchObject({ situacao: 'erro', erro: 'Sem internet agora. Procuro de novo mais tarde.' })
    expect(errosRegistrados).toEqual(['atualização'])
  })

  it('mensagens de erro: sem internet, sem versão publicada e o resto', () => {
    expect(mensagemDeErro(new Error('getaddrinfo ENOTFOUND github.com'))).toMatch(/Sem internet/)
    expect(mensagemDeErro(new Error('Cannot find latest.yml in the latest release artifacts (HttpError: 404)'))).toBe('Ainda não tem versão publicada.')
    expect(mensagemDeErro('algo estranho')).toBe('Não consegui procurar a atualização.')
  })

  it('Reiniciar e atualizar: só com versão baixada e sem sessão nem bloqueio agendado', () => {
    const livre = montar()
    expect(livre.a.instalar().ok).toBe(false) // nada baixado ainda
    livre.u.emit('update-downloaded', { version: '1.8.1' })
    expect(livre.a.instalar().ok).toBe(true)
    expect(livre.antes).toHaveBeenCalled()
    expect(livre.u.quitAndInstall).toHaveBeenCalledWith(true, true)

    const ocupado = montar({ impedimento: 'Encerre a sessão de estudo antes de atualizar.' })
    ocupado.u.emit('update-downloaded', { version: '1.8.1' })
    expect(ocupado.a.instalar()).toEqual({ ok: false, mensagem: 'Encerre a sessão de estudo antes de atualizar.' })
    expect(ocupado.u.quitAndInstall).not.toHaveBeenCalled()
  })
})
