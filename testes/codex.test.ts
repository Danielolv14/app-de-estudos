// O executor do Codex, testado com um "codex" falso: um script do Node que responde ao `login status` e ao
// `exec --json -o arquivo` como o Codex CLI.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { acharCodex, ambienteCodex, argumentosCodex, explicarErroCodex, lerSaidaCodex, rodarCodex, type ChamadaCodex } from '../src/main/codex'
import * as prompts from '../src/main/prompts'

const pasta = mkdtempSync(join(tmpdir(), 'codex-falso-'))
const script = join(pasta, 'codex-falso.cjs')
writeFileSync(
  script,
  `
const fs = require('node:fs')
const args = process.argv.slice(2)
const valor = (op) => args[args.indexOf(op) + 1]
if (args[0] === 'login') {
  if (fs.existsSync(require('node:path').join(process.cwd(), 'sem-login'))) {
    process.stderr.write('Not logged in')
    process.exit(1)
  }
  process.stdout.write('Logged in using ChatGPT')
  process.exit(0)
}
let pedido = ''
process.stdin.setEncoding('utf8')
process.stdin.on('data', (d) => (pedido += d))
process.stdin.on('end', () => {
  const linha = (o) => process.stdout.write(JSON.stringify(o) + '\\n')
  linha({ type: 'thread.started', thread_id: 't1' })
  linha({ type: 'turn.started' })
  if (pedido === 'demora') return setTimeout(() => {}, 20000)
  if (pedido === 'limite') {
    linha({ type: 'error', message: 'You have hit your usage limit. Try again later.' })
    linha({ type: 'turn.failed', error: { message: 'usage limit reached' } })
    process.exit(1)
  }
  const resposta = {
    pedido,
    args,
    pasta: process.cwd(),
    formato: JSON.parse(fs.readFileSync(valor('--output-schema'), 'utf8')),
    temChave: Object.keys(process.env).some((k) => /^OPENAI_/i.test(k))
  }
  linha({ type: 'item.completed', item: { id: 'item_0', type: 'agent_message', text: JSON.stringify(resposta) } })
  linha({ type: 'turn.completed', usage: { input_tokens: 120, cached_input_tokens: 100, output_tokens: 30 } })
  fs.writeFileSync(valor('-o'), JSON.stringify(resposta))
})
`
)

const chamada = (pedido: string, extra: Partial<ChamadaCodex> = {}): ChamadaCodex => ({
  exe: process.execPath,
  prefixo: [script],
  pasta,
  pedido,
  imagens: [],
  formato: { type: 'object', properties: { ok: { type: 'boolean' } } },
  esforco: 'high',
  limiteMs: 10_000,
  ...extra
})

describe('chamada do Codex', () => {
  it('monta os argumentos: só leitura, sem a config da pessoa, com o formato e uma foto por -i', () => {
    const a = argumentosCodex({ pasta: 'C:\\tarefa', esforco: 'medium', imagens: ['a.jpg', 'b.png'] }, 'formato.json', 'resposta.json')
    expect(a[0]).toBe('exec')
    expect(a).toEqual(expect.arrayContaining(['--skip-git-repo-check', '--ephemeral', '--ignore-user-config', '--ignore-rules', '--json']))
    expect(a[a.indexOf('-s') + 1]).toBe('read-only')
    expect(a[a.indexOf('-C') + 1]).toBe('C:\\tarefa')
    expect(a[a.indexOf('--output-schema') + 1]).toBe('formato.json')
    expect(a[a.indexOf('-o') + 1]).toBe('resposta.json')
    expect(a[a.indexOf('-c') + 1]).toBe('model_reasoning_effort="medium"')
    expect(a.filter((x, i) => a[i - 1] === '-i')).toEqual(['a.jpg', 'b.png'])
    // O pedido vai pela entrada padrão: nenhum argumento solto no fim, e nada perigoso.
    expect(a[a.length - 2]).toBe('-o')
    expect(a.join(' ')).not.toMatch(/dangerously|workspace-write|full-access/)
  })

  it('tira as chaves da API da OpenAI do ambiente', () => {
    const env = ambienteCodex({ PATH: 'x', OPENAI_API_KEY: 'k', OPENAI_BASE_URL: 'u', CODEX_API_KEY: 'c', CODEX_HOME: 'h' })
    expect(env).toEqual({ PATH: 'x', CODEX_HOME: 'h' })
  })

  it('traduz os erros para o que fazer', () => {
    expect(explicarErroCodex('unexpected status 401 Unauthorized: Missing bearer')).toContain('codex login')
    expect(explicarErroCodex('Not logged in')).toContain('codex login')
    expect(explicarErroCodex('You have hit your usage limit')).toContain('limite de uso do seu plano do ChatGPT')
    expect(explicarErroCodex('getaddrinfo ENOTFOUND api.openai.com')).toContain('internet')
    expect(explicarErroCodex('algo estranho')).toBe('O Codex deu erro: algo estranho')
  })

  it('lê a resposta do arquivo e os tokens dos eventos; sem arquivo, usa a última mensagem', () => {
    const eventos = [
      '{"type":"thread.started"}',
      'linha que não é JSON',
      '{"type":"error","message":"Reconnecting... 1/5"}',
      '{"type":"item.completed","item":{"type":"agent_message","text":"{\\"ok\\": false}"}}',
      '{"type":"turn.completed","usage":{"input_tokens":50,"output_tokens":9}}'
    ].join('\n')
    expect(lerSaidaCodex(eventos, '{"ok": true}')).toEqual({ ok: true, dados: { ok: true }, tokensEntrada: 50, tokensSaida: 9 })
    expect(lerSaidaCodex(eventos, null)).toMatchObject({ ok: true, dados: { ok: false } })
    expect(lerSaidaCodex('{"type":"turn.failed","error":{"message":"401 Unauthorized"}}', null)).toMatchObject({ ok: false, mensagem: expect.stringContaining('codex login') })
    expect(lerSaidaCodex('', 'isto não é json')).toMatchObject({ ok: false, mensagem: expect.stringContaining('formato') })
  })

  it('roda de verdade: confere o login, manda o pedido pela entrada, o formato por arquivo e apaga os arquivos depois', async () => {
    process.env.OPENAI_API_KEY = 'nao-pode-passar'
    try {
      const r = await rodarCodex(chamada('pedido com "aspas" e acentuação', { imagens: ['foto.jpg'] }))
      expect(r.ok).toBe(true)
      if (!r.ok) return
      const d = r.dados as { pedido: string; args: string[]; pasta: string; formato: object; temChave: boolean }
      expect(d.pedido).toBe('pedido com "aspas" e acentuação')
      expect(d.args).toEqual(expect.arrayContaining(['-i', 'foto.jpg']))
      expect(d.formato).toEqual({ type: 'object', properties: { ok: { type: 'boolean' } } })
      expect(d.pasta.toLowerCase()).toBe(pasta.toLowerCase())
      expect(d.temChave).toBe(false)
      expect(r.tokensEntrada).toBe(120)
      expect(r.tokensSaida).toBe(30)
      expect(readdirSync(pasta).filter((f) => f.startsWith('_codex'))).toEqual([])
    } finally {
      delete process.env.OPENAI_API_KEY
    }
  })

  it('sem login, avisa na hora sem rodar o exec', async () => {
    const semLogin = mkdtempSync(join(tmpdir(), 'codex-sem-login-'))
    writeFileSync(join(semLogin, 'sem-login'), '')
    const r = await rodarCodex(chamada('x', { pasta: semLogin }))
    expect(r).toMatchObject({ ok: false, mensagem: expect.stringContaining('codex login') })
  })

  it('limite de uso, demora e programa que não existe', async () => {
    expect(await rodarCodex(chamada('limite'))).toMatchObject({ ok: false, mensagem: expect.stringContaining('limite de uso') })
    expect(await rodarCodex(chamada('demora', { limiteMs: 1500 }))).toMatchObject({ ok: false, mensagem: expect.stringContaining('cancelei') })
    const controle = new AbortController()
    const indo = rodarCodex(chamada('demora', { sinal: controle.signal }))
    setTimeout(() => controle.abort(), 800)
    expect(await indo).toMatchObject({ ok: false, mensagem: 'Cancelado.' })
    expect(await rodarCodex(chamada('x', { exe: join(pasta, 'nao-existe.exe'), prefixo: [] }))).toMatchObject({
      ok: false,
      mensagem: expect.stringContaining('Não achei o Codex')
    })
  })

  it('todos os formatos de resposta seguem as regras do modo estrito da OpenAI', () => {
    // Todo objeto com additionalProperties: false e todas as chaves em required (o opcional é "ou null").
    const conferir = (no: unknown, onde: string): void => {
      if (!no || typeof no !== 'object') return
      const o = no as Record<string, unknown>
      if (o.type === 'object') {
        expect(o.additionalProperties, onde).toBe(false)
        expect([...(o.required as string[])].sort(), onde).toEqual(Object.keys(o.properties as object).sort())
      }
      for (const [k, v] of Object.entries(o)) {
        if (Array.isArray(v)) v.forEach((x, i) => conferir(x, `${onde}.${k}[${i}]`))
        else conferir(v, `${onde}.${k}`)
      }
    }
    const formatos = Object.entries(prompts).filter(([k]) => k.startsWith('FORMATO_'))
    expect(formatos.length).toBeGreaterThanOrEqual(8)
    for (const [nome, f] of formatos) conferir(f, nome)
  })

  it('acha o codex.exe do instalador oficial e o do npm', () => {
    const casa = mkdtempSync(join(tmpdir(), 'codex-casa-'))
    const local = join(casa, 'AppData', 'Local')
    const npm = join(casa, 'AppData', 'Roaming', 'npm')
    expect(acharCodex('', npm, casa, local)).toBeNull()

    const doNpm = join(npm, 'node_modules', '@openai', 'codex', 'node_modules', '@openai', 'codex-win32-x64', 'vendor', 'x86_64-pc-windows-msvc', 'bin')
    mkdirSync(doNpm, { recursive: true })
    writeFileSync(join(doNpm, 'codex.exe'), '')
    expect(acharCodex('', `C:\\nada;${npm}`, casa, local)).toBe(join(doNpm, 'codex.exe'))

    const oficial = join(local, 'Programs', 'OpenAI', 'Codex', 'bin')
    mkdirSync(oficial, { recursive: true })
    writeFileSync(join(oficial, 'codex.exe'), '')
    expect(acharCodex('', npm, casa, local)).toBe(join(oficial, 'codex.exe'))

    const escolhido = join(casa, 'meu-codex.exe')
    writeFileSync(escolhido, '')
    expect(acharCodex(escolhido, npm, casa, local)).toBe(escolhido)
    expect(existsSync(escolhido)).toBe(true)
  })
})
