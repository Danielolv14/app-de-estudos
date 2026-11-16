// Chama o Codex CLI da OpenAI instalado no PC, sem janela (`codex exec`), com o login do ChatGPT da pessoa.
// É o mesmo esquema do Claude Code (claude.ts), para quem tem ChatGPT pago e não tem Claude.
// Cuidados:
// - `--ignore-user-config` e `--ignore-rules`: não carrega o config.toml da pessoa (MCP, outro provedor, hooks).
//   O login continua valendo, porque ele fica no CODEX_HOME.
// - `-s read-only`: se a IA rodar algum comando, ele só lê. `--ephemeral`: não grava a sessão no disco.
// - Sem login, o `codex exec` tenta de novo várias vezes antes de desistir. Por isso o app confere o login antes.
// - O Codex não lê PDF: o app tira o texto antes e manda junto do pedido (anexos.ts). As fotos vão por `-i`.
// - O pedido vai pela entrada padrão (sem o argumento PROMPT ele lê do stdin).
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { extrairJson, type ChamadaClaude, type RespostaClaude } from './claude'

export type ChamadaCodex = Omit<ChamadaClaude, 'modelo'> & {
  /** Fotos anexadas ao pedido. */
  imagens: string[]
}

const BINARIOS = [
  ['codex-win32-x64', 'x86_64-pc-windows-msvc'],
  ['codex-win32-arm64', 'aarch64-pc-windows-msvc']
]

/**
 * Procura o codex.exe: o escolhido à mão, o do instalador oficial (vai para o PATH e para
 * %LOCALAPPDATA%\Programs\OpenAI\Codex\bin) e o do npm (o codex.cmd do npm chama este .exe).
 */
export function acharCodex(
  escolhido: string,
  path = process.env.PATH ?? '',
  casa = homedir(),
  local = process.env.LOCALAPPDATA ?? join(casa, 'AppData', 'Local')
): string | null {
  const candidatos: string[] = []
  if (escolhido.trim()) candidatos.push(escolhido.trim())
  const pastas = path.split(';').map((p) => p.trim().replace(/^"|"$/g, '')).filter(Boolean)
  for (const p of pastas) candidatos.push(join(p, 'codex.exe'))
  candidatos.push(join(local, 'Programs', 'OpenAI', 'Codex', 'bin', 'codex.exe'))
  for (const p of pastas)
    for (const [pacote, alvo] of BINARIOS) {
      const bin = ['vendor', alvo, 'bin', 'codex.exe']
      candidatos.push(join(p, 'node_modules', '@openai', 'codex', 'node_modules', '@openai', pacote, ...bin))
      candidatos.push(join(p, 'node_modules', '@openai', pacote, ...bin))
    }
  return candidatos.find((c) => existsSync(c)) ?? null
}

export function argumentosCodex(c: Pick<ChamadaCodex, 'pasta' | 'esforco' | 'imagens'>, arquivoFormato: string, arquivoResposta: string): string[] {
  return [
    'exec',
    '--skip-git-repo-check',
    '--ephemeral',
    '--ignore-user-config',
    '--ignore-rules',
    '-s',
    'read-only',
    '-C',
    c.pasta,
    // Cada foto com o seu -i, e sempre seguida de outra opção: o -i aceita vários valores.
    ...c.imagens.flatMap((i) => ['-i', i]),
    '-c',
    `model_reasoning_effort="${c.esforco}"`,
    '--color',
    'never',
    '--json',
    '--output-schema',
    arquivoFormato,
    '-o',
    arquivoResposta
  ]
}

/** Tira do ambiente as chaves da API da OpenAI: com uma esquecida, a chamada seria cobrada na API em vez de usar o ChatGPT. */
export function ambienteCodex(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(env).filter(([k]) => !/^(OPENAI_|CODEX_API_KEY|CODEX_ACCESS_TOKEN)/i.test(k)))
}

const NAO_LOGADO = 'O Codex deste PC não está logado. Abra um terminal, rode "codex login", entre com a sua conta do ChatGPT e tente de novo.'

/** Tradução dos erros do Codex para o que fazer. */
export function explicarErroCodex(texto: string): string {
  const t = texto.toLowerCase()
  if (/not logged in|unauthorized|401|missing bearer|log ?in|token (has )?expired|refresh token/.test(t)) return NAO_LOGADO
  if (/usage limit|rate limit|limit reached|too many requests|429|quota|overloaded|capacity/.test(t))
    return 'O limite de uso do seu plano do ChatGPT acabou por enquanto (ou o serviço está cheio). Tente de novo mais tarde.'
  if (/enotfound|econnrefused|network|fetch failed|getaddrinfo|socket|timed out|dns/.test(t)) return 'Sem conexão com o ChatGPT. Confira a internet e tente de novo.'
  const limpo = texto.replace(/\s+/g, ' ').trim()
  return `O Codex deu erro: ${limpo.slice(0, 300) || 'sem mensagem'}`
}

type Evento = {
  type?: string
  message?: string
  error?: { message?: string }
  item?: { type?: string; text?: string; message?: string }
  usage?: { input_tokens?: number; cached_input_tokens?: number; output_tokens?: number }
}

/**
 * Lê a saída do `codex exec --json` (uma linha JSON por evento) e a última mensagem gravada pelo `-o`.
 * Os eventos dão o uso de tokens e o erro, quando há; a resposta vem do arquivo (ou da última mensagem da IA).
 */
export function lerSaidaCodex(
  jsonl: string,
  ultimaMensagem: string | null
): { ok: true; dados: unknown; tokensEntrada: number; tokensSaida: number } | { ok: false; mensagem: string } {
  let tokensEntrada = 0
  let tokensSaida = 0
  let texto = ''
  let falha = ''
  for (const linha of jsonl.split(/\r?\n/)) {
    if (!linha.trim().startsWith('{')) continue
    let e: Evento
    try {
      e = JSON.parse(linha) as Evento
    } catch {
      continue
    }
    if (e.type === 'turn.completed' && e.usage) {
      tokensEntrada += e.usage.input_tokens ?? 0
      tokensSaida += e.usage.output_tokens ?? 0
    } else if (e.type === 'item.completed' && e.item?.type === 'agent_message' && e.item.text) texto = e.item.text
    else if (e.type === 'turn.failed') falha = e.error?.message ?? 'falhou'
    else if (e.type === 'error' && e.message) falha = e.message
  }
  const resposta = ultimaMensagem?.trim() || texto
  if (!resposta) return { ok: false, mensagem: explicarErroCodex(falha || jsonl.slice(-600)) }
  try {
    return { ok: true, dados: extrairJson(resposta), tokensEntrada, tokensSaida }
  } catch {
    return { ok: false, mensagem: 'A resposta da IA veio num formato que o app não entendeu. Tente de novo.' }
  }
}

type Execucao = { codigo: number | null; saida: string; erro: string; motivo?: 'tempo' | 'cancelado' | 'nao-achou' | 'falhou'; falha?: string }

/** Roda o codex.exe com os argumentos e a entrada, respeitando o limite de tempo e o cancelamento. */
function executar(c: Pick<ChamadaCodex, 'exe' | 'prefixo' | 'pasta' | 'sinal'>, args: string[], entrada: string | null, limiteMs: number): Promise<Execucao> {
  return new Promise((resolver) => {
    let terminou = false
    let saida = ''
    let erro = ''
    const fim = (r: Omit<Execucao, 'saida' | 'erro'>) => {
      if (terminou) return
      terminou = true
      clearTimeout(relogio)
      c.sinal?.removeEventListener('abort', aoCancelar)
      resolver({ ...r, saida, erro })
    }
    const filho = spawn(c.exe, [...(c.prefixo ?? []), ...args], {
      cwd: c.pasta,
      env: ambienteCodex(),
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe']
    })
    filho.stdout.setEncoding('utf8')
    filho.stderr.setEncoding('utf8')
    filho.stdout.on('data', (d: string) => (saida += d))
    filho.stderr.on('data', (d: string) => (erro += d))
    const relogio = setTimeout(() => {
      filho.kill()
      fim({ codigo: null, motivo: 'tempo' })
    }, limiteMs)
    const aoCancelar = () => {
      filho.kill()
      fim({ codigo: null, motivo: 'cancelado' })
    }
    if (c.sinal?.aborted) aoCancelar()
    c.sinal?.addEventListener('abort', aoCancelar)
    filho.on('error', (e: NodeJS.ErrnoException) => fim({ codigo: null, motivo: e.code === 'ENOENT' ? 'nao-achou' : 'falhou', falha: e.message }))
    filho.on('close', (codigo) => fim({ codigo }))
    // Sem isto, um erro de escrita (o processo já morreu) derruba o app.
    filho.stdin.on('error', () => {})
    filho.stdin.end(entrada ?? '', 'utf8')
  })
}

const NAO_ACHOU = 'Não achei o Codex neste PC. Instale ou escolha o codex.exe em Ajustes.'

export async function rodarCodex(c: ChamadaCodex): Promise<RespostaClaude> {
  const inicio = Date.now()
  const segundos = () => Math.round((Date.now() - inicio) / 100) / 10
  const parou = (r: Execucao, limiteMs: number): string | null => {
    if (r.motivo === 'tempo') return `A IA passou de ${Math.max(1, Math.round(limiteMs / 60_000))} min sem responder, e eu cancelei. Tente de novo.`
    if (r.motivo === 'cancelado') return 'Cancelado.'
    if (r.motivo === 'nao-achou') return NAO_ACHOU
    if (r.motivo === 'falhou') return explicarErroCodex(r.falha ?? '')
    return null
  }

  // 1. Login: sem ele, o exec demora tentando de novo. O "login status" responde na hora (sai com 0 se logado).
  const login = await executar(c, ['login', 'status'], null, 30_000)
  const erroLogin = parou(login, 30_000)
  if (erroLogin) return { ok: false, mensagem: erroLogin, segundos: segundos() }
  if (login.codigo !== 0) return { ok: false, mensagem: NAO_LOGADO, segundos: segundos() }

  // 2. O formato e a resposta passam por arquivo.
  const arquivoFormato = join(c.pasta, '_codex-formato.json')
  const arquivoResposta = join(c.pasta, '_codex-resposta.json')
  rmSync(arquivoResposta, { force: true })
  writeFileSync(arquivoFormato, JSON.stringify(c.formato), 'utf8')
  try {
    const r = await executar(c, argumentosCodex(c, arquivoFormato, arquivoResposta), c.pedido, c.limiteMs)
    const erro = parou(r, c.limiteMs)
    if (erro) return { ok: false, mensagem: erro, segundos: segundos() }
    const ultima = existsSync(arquivoResposta) ? readFileSync(arquivoResposta, 'utf8') : null
    const lido = lerSaidaCodex(r.saida, ultima)
    if (!lido.ok && !r.saida.trim() && !ultima) return { ok: false, mensagem: explicarErroCodex(r.erro || `saiu com código ${r.codigo}`), segundos: segundos() }
    return lido.ok ? { ...lido, segundos: segundos() } : { ok: false, mensagem: lido.mensagem, segundos: segundos() }
  } finally {
    rmSync(arquivoFormato, { force: true })
    rmSync(arquivoResposta, { force: true })
  }
}
