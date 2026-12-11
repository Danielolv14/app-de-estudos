// Liga e desliga o bloqueio durante a sessão:
//  - sites: pede ao serviço (que roda como SYSTEM) para colocar ou tirar o bloco do hosts. O serviço também
//    tira a janela com Tor e o DNS seguro do Brave enquanto bloqueia, porque os dois furariam o hosts;
//  - navegador: reinicia o Brave e o Chrome (os que estiverem abertos) no começo da sessão, porque o hosts
//    não derruba conexões já abertas;
//  - apps do PC: um PowerShell em segundo plano fecha os programas da lista enquanto a sessão durar.
import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Config, StatusBloqueio } from '@shared/tipos'
import { aspas, iniciarPowerShell, rodarComoAdmin, rodarPowerShell } from './powershell'

export const PASTA_DADOS = join(process.env.ProgramData ?? 'C:\\ProgramData', 'AppDeEstudos')
const PEDIDO = join(PASTA_DADOS, 'pedido.json')
const STATUS = join(PASTA_DADOS, 'status.json')

/** Versão do `servico-bloqueio.ps1` que este app espera (a variável `$VersaoServico` do script). */
export const VERSAO_SERVICO = 5

type StatusServico = { versao: number | null; bloqueado: boolean; vivoEm: number; erro: string | null; servico?: number }

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))

function lerStatusServico(): StatusServico | null {
  try {
    return JSON.parse(readFileSync(STATUS, 'utf8').replace(/^\uFEFF/, '')) as StatusServico
  } catch {
    return null
  }
}

export function statusBloqueio(): StatusBloqueio {
  const instalado = existsSync(PASTA_DADOS)
  const s = lerStatusServico()
  const vivo = !!s && Date.now() - s.vivoEm < 15_000
  return {
    instalado,
    vivo,
    bloqueado: vivo && !!s?.bloqueado,
    erro: s?.erro ?? null,
    // O script instalado fica em Arquivos de Programas: atualizar o app não atualiza o serviço.
    desatualizado: vivo && (s?.servico ?? 1) < VERSAO_SERVICO
  }
}

/** `sem-servico`: o bloqueio não foi instalado. `sem-resposta`: está instalado, mas não confirmou o pedido a tempo. */
export type RespostaServico = 'ok' | 'sem-servico' | 'sem-resposta'

/**
 * Escreve o pedido e espera o serviço confirmar (até 6 s). Mesmo sem resposta, o pedido fica salvo: o serviço
 * cumpre quando voltar. O arquivo pode estar aberto pelo serviço no instante da escrita, então tenta de novo.
 */
async function pedir(bloquear: boolean, dominios: string[]): Promise<RespostaServico> {
  if (!existsSync(PASTA_DADOS)) return 'sem-servico'
  const versao = Date.now()
  let escrito = false
  for (let i = 0; i < 10 && !escrito; i++) {
    try {
      writeFileSync(PEDIDO, JSON.stringify({ bloquear, dominios, versao }))
      escrito = true
    } catch {
      await esperar(100)
    }
  }
  if (!escrito) return 'sem-resposta'
  for (let i = 0; i < 24; i++) {
    await esperar(250)
    if (lerStatusServico()?.versao === versao) return 'ok'
  }
  return 'sem-resposta'
}

// ---------- Navegadores ----------

/** Navegadores que o app reinicia. O Brave é o do Daniel; o Chrome e o Edge são os de quem testa o app. */
export const NAVEGADORES = [
  { nome: 'Brave', imagem: 'brave.exe', pasta: ['BraveSoftware', 'Brave-Browser', 'Application'] },
  { nome: 'Chrome', imagem: 'chrome.exe', pasta: ['Google', 'Chrome', 'Application'] },
  { nome: 'Edge', imagem: 'msedge.exe', pasta: ['Microsoft', 'Edge', 'Application'] }
] as const

type Navegador = (typeof NAVEGADORES)[number]

function processoRodando(imagem: string): Promise<boolean> {
  return new Promise((resolve) => {
    execFile('tasklist', ['/FI', `IMAGENAME eq ${imagem}`, '/FO', 'CSV', '/NH'], { windowsHide: true }, (_e, out) =>
      resolve(String(out).toLowerCase().includes(`"${imagem.toLowerCase()}"`))
    )
  })
}

/**
 * Tem alguma janela do navegador aberta. Só o processo rodando não basta: o Edge fica rodando sem janela
 * (a "Inicialização rápida"), e reiniciar abriria uma janela que a pessoa não tinha.
 */
async function temJanelaAberta(imagem: string): Promise<boolean> {
  const nome = imagem.replace(/\.exe$/i, '')
  const r = await rodarPowerShell(
    `@(Get-Process -Name ${aspas(nome)} -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 }).Count`,
    15_000
  )
  return Number(r.saida.trim()) > 0
}

function caminhoNavegador(n: Navegador): string | null {
  const bases = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
  for (const base of bases) {
    if (!base) continue
    const c = join(base, ...n.pasta, n.imagem)
    if (existsSync(c)) return c
  }
  return null
}

const taskkill = (args: string[]) => new Promise<void>((r) => execFile('taskkill', args, { windowsHide: true }, () => r()))

/**
 * Fecha o navegador do jeito normal (como clicar no X, então ele salva as abas) e reabre restaurando a sessão.
 * As abas voltam, mas Instagram e WhatsApp Web precisam conectar de novo e caem no bloqueio.
 * Se ele não fechar em 10 s (ex.: "continuar rodando em segundo plano"), é fechado à força.
 */
async function reiniciarNavegador(n: Navegador): Promise<boolean> {
  if (!(await temJanelaAberta(n.imagem))) return false
  const caminho = caminhoNavegador(n)
  await taskkill(['/IM', n.imagem])
  for (let i = 0; i < 20 && (await processoRodando(n.imagem)); i++) await esperar(500)
  if (await processoRodando(n.imagem)) await taskkill(['/F', '/IM', n.imagem, '/T'])
  await esperar(800)
  if (caminho) spawn(caminho, ['--restore-last-session'], { detached: true, stdio: 'ignore' }).unref()
  return true
}

/** Reinicia os navegadores que estiverem abertos. Devolve os nomes dos que foram reiniciados. */
export async function reiniciarNavegadores(): Promise<string[]> {
  const feitos: string[] = []
  for (const n of NAVEGADORES) if (await reiniciarNavegador(n)) feitos.push(n.nome)
  return feitos
}

// ---------- Apps do PC ----------

/** Script do vigia: a cada 3 s fecha o que estiver na lista (pelo nome ou pela pasta) e escreve o nome fechado. */
export function scriptVigia(processos: string[], pastas: string[]): string {
  const lista = (xs: string[]) => '@(' + xs.map((x) => aspas(x.toLowerCase().replace(/\.exe$/, ''))).join(',') + ')'
  const listaPastas = '@(' + pastas.map((p) => aspas(p.toLowerCase())).join(',') + ')'
  return `
$nomes = ${lista(processos)}
$pastas = ${listaPastas}
$eu = $PID
while ($true) {
  foreach ($p in Get-Process) {
    if ($p.Id -eq $eu) { continue }
    $alvo = $nomes -contains $p.ProcessName.ToLower()
    if (-not $alvo -and $pastas.Count -gt 0) {
      $caminho = $null
      try { $caminho = $p.Path } catch { }
      if ($caminho) {
        $c = $caminho.ToLower()
        foreach ($pa in $pastas) { if ($c.Contains($pa)) { $alvo = $true; break } }
      }
    }
    if ($alvo) {
      try { Stop-Process -Id $p.Id -Force -ErrorAction Stop; [Console]::Out.WriteLine($p.ProcessName); [Console]::Out.Flush() } catch { }
    }
  }
  Start-Sleep -Seconds 3
}`
}

const NOMES_AMIGAVEIS: Record<string, string> = {
  whatsapp: 'o WhatsApp',
  'whatsapp.root': 'o WhatsApp',
  steam: 'a Steam',
  steamwebhelper: 'a Steam',
  epicgameslauncher: 'a Epic Games',
  epicwebhelper: 'a Epic Games',
  riotclientservices: 'o Riot Client',
  riotclientux: 'o Riot Client',
  riotclientuxrender: 'o Riot Client',
  leagueclient: 'o League of Legends',
  leagueclientux: 'o League of Legends',
  leagueclientuxrender: 'o League of Legends',
  'league of legends': 'o League of Legends',
  valorant: 'o Valorant',
  'valorant-win64-shipping': 'o Valorant'
}

export const nomeAmigavel = (processo: string): string => NOMES_AMIGAVEIS[processo.toLowerCase()] ?? processo

export class ControleBloqueio {
  private vigia: ChildProcess | null = null
  private ligado = false

  constructor(private readonly aoFecharApp: (nome: string) => void) {}

  /**
   * Liga tudo. `reiniciar` = reiniciar os navegadores (só no começo da sessão, não ao recuperar depois de um boot).
   * O reinício vem depois de o serviço confirmar, para o navegador já abrir com o hosts e as políticas novas.
   */
  async ligar(config: Config, reiniciar: boolean): Promise<{ sites: RespostaServico; reiniciados: string[] }> {
    this.ligado = true
    this.iniciarVigia(config)
    const sites = await pedir(true, config.dominios)
    const reiniciados = sites === 'ok' && reiniciar && config.reiniciarNavegador ? await reiniciarNavegadores() : []
    return { sites, reiniciados }
  }

  /** Devolve se o serviço confirmou a liberação, em vez de supor que deu certo. */
  async desligar(): Promise<RespostaServico> {
    this.ligado = false
    this.pararVigia()
    return pedir(false, [])
  }

  /** Ajustes mudaram no meio da sessão: atualiza a lista sem reiniciar o navegador. */
  async atualizar(config: Config): Promise<void> {
    if (!this.ligado) return
    this.pararVigia()
    this.iniciarVigia(config)
    await pedir(true, config.dominios)
  }

  private iniciarVigia(config: Config): void {
    if (this.vigia || (config.processos.length === 0 && config.pastasBloqueadas.length === 0)) return
    const filho = iniciarPowerShell(scriptVigia(config.processos, config.pastasBloqueadas))
    let resto = ''
    filho.stdout?.on('data', (b: Buffer) => {
      const linhas = (resto + b.toString()).split(/\r?\n/)
      resto = linhas.pop() ?? ''
      for (const l of linhas) if (l.trim()) this.aoFecharApp(l.trim())
    })
    filho.on('exit', () => {
      if (this.vigia === filho) this.vigia = null
      // Caiu sozinho no meio da sessão: sobe de novo.
      if (this.ligado) setTimeout(() => this.ligado && this.iniciarVigia(config), 3000)
    })
    this.vigia = filho
  }

  private pararVigia(): void {
    const v = this.vigia
    this.vigia = null
    v?.kill()
  }
}

// ---------- Instalação do serviço ----------

export async function instalarServico(pastaScripts: string): Promise<{ ok: boolean; mensagem: string }> {
  const usuario = `${process.env.USERDOMAIN ?? ''}\\${process.env.USERNAME ?? ''}`
  const r = await rodarComoAdmin(
    `& ${aspas(join(pastaScripts, 'instalar.ps1'))} -Origem ${aspas(pastaScripts)} -Usuario ${aspas(usuario)}`
  )
  if (r.cancelado) return { ok: false, mensagem: 'A instalação foi cancelada na janela de administrador.' }
  if (!r.ok) return { ok: false, mensagem: `A instalação falhou: ${r.erro || 'erro desconhecido'}` }
  for (let i = 0; i < 20 && !statusBloqueio().vivo; i++) await esperar(500)
  return statusBloqueio().vivo
    ? { ok: true, mensagem: 'Bloqueio instalado e funcionando.' }
    : { ok: false, mensagem: 'Instalei, mas o serviço ainda não respondeu. Reinicie o PC e confira de novo.' }
}

export async function desinstalarServico(pastaScripts: string): Promise<{ ok: boolean; mensagem: string }> {
  const r = await rodarComoAdmin(`& ${aspas(join(pastaScripts, 'desinstalar.ps1'))}`)
  if (r.cancelado) return { ok: false, mensagem: 'A remoção foi cancelada na janela de administrador.' }
  if (!r.ok) return { ok: false, mensagem: `A remoção falhou: ${r.erro || 'erro desconhecido'}` }
  return { ok: true, mensagem: 'Bloqueio removido. O arquivo hosts voltou ao normal.' }
}
