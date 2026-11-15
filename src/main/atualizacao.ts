// Atualização automática pelas releases do GitHub (electron-updater). Só no app instalado.
// Procura um minuto depois de abrir e a cada 6 horas, baixa sozinha e avisa. A versão nova entra quando a pessoa
// clica em "Reiniciar e atualizar" (Ajustes > Geral) ou quando o app fecha de verdade. Com sessão ou bloqueio
// agendado valendo, não reinicia (as mesmas regras do "Sair").
import type { EstadoAtualizacao } from '@shared/tipos'

/** O pedaço do `autoUpdater` (electron-updater) que o app usa. Nos testes entra um falso. */
export type Atualizador = {
  autoDownload: boolean
  autoInstallOnAppQuit: boolean
  checkForUpdates(): Promise<unknown>
  quitAndInstall(isSilent?: boolean, isForceRunAfter?: boolean): void
  on(evento: string, fn: (...a: never[]) => void): unknown
}

export type OpcoesAtualizacao = {
  /** Falso fora do app instalado (rodando pelo código, prints, vídeo). */
  ativo: boolean
  agora: () => number
  mudou: () => void
  avisar: (texto: string, notificar?: boolean) => void
  registrarErro: (origem: string, erro: unknown) => void
  /** Motivo para não fechar o app agora (sessão, bloqueio agendado), ou nulo. */
  impedimento: () => string | null
  /** Logo antes de fechar para instalar: o app marca que está saindo de verdade e salva o banco. */
  antesDeInstalar: () => void
}

export type Resultado = { ok: boolean; mensagem: string }

/** Texto curto para a tela. Sem internet ou sem versão publicada não é problema: tenta de novo depois. */
export function mensagemDeErro(erro: unknown): string {
  const t = erro instanceof Error ? erro.message : String(erro)
  if (/ERR_INTERNET|ERR_NAME_NOT_RESOLVED|ENOTFOUND|ETIMEDOUT|ECONNRE|EAI_AGAIN|ERR_NETWORK|net::/i.test(t)) return 'Sem internet agora. Procuro de novo mais tarde.'
  if (/\b404\b|latest\.yml|No published versions/i.test(t)) return 'Ainda não tem versão publicada.'
  return 'Não consegui procurar a atualização.'
}

const versaoDe = (info: unknown): string | null =>
  info && typeof info === 'object' && typeof (info as { version?: unknown }).version === 'string' ? (info as { version: string }).version : null

export class Atualizacao {
  private e: EstadoAtualizacao

  constructor(
    private readonly u: Atualizador | null,
    private readonly o: OpcoesAtualizacao
  ) {
    const ligada = o.ativo && !!u
    this.e = { situacao: ligada ? 'em-dia' : 'desligada', versao: null, progresso: null, ultimaBusca: null, erro: null }
    if (!ligada || !u) return
    u.autoDownload = true
    u.autoInstallOnAppQuit = true
    const on = (evento: string, fn: (x: unknown) => void) => u.on(evento, fn as (...a: never[]) => void)
    on('checking-for-update', () => {
      // Já baixada: a busca de rotina não apaga o "pronta".
      if (this.e.situacao !== 'pronta') this.trocar({ situacao: 'procurando', erro: null, ultimaBusca: o.agora() })
    })
    on('update-not-available', () => this.trocar({ situacao: 'em-dia', versao: null, progresso: null, erro: null }))
    on('update-available', (info) => this.trocar({ situacao: 'baixando', versao: versaoDe(info), progresso: 0, erro: null }))
    on('download-progress', (p) => {
      const pct = p && typeof p === 'object' ? Number((p as { percent?: unknown }).percent) : NaN
      if (Number.isFinite(pct)) this.trocar({ situacao: 'baixando', progresso: Math.max(0, Math.min(100, Math.round(pct))) })
    })
    on('update-downloaded', (info) => {
      const versao = versaoDe(info) ?? this.e.versao
      const avisada = this.e.situacao === 'pronta' && this.e.versao === versao
      this.trocar({ situacao: 'pronta', versao, progresso: 100, erro: null })
      if (!avisada)
        o.avisar(`A versão ${versao ?? 'nova'} do App de Estudos foi baixada. Ela entra quando você reiniciar o app, em Ajustes > Geral.`, true)
    })
    on('error', (erro) => {
      o.registrarErro('atualização', erro)
      this.trocar({ situacao: this.e.situacao === 'pronta' ? 'pronta' : 'erro', erro: mensagemDeErro(erro) })
    })
  }

  private trocar(p: Partial<EstadoAtualizacao>): void {
    this.e = { ...this.e, ...p }
    this.o.mudou()
  }

  estado(): EstadoAtualizacao {
    return this.e
  }

  /** Procura agora (o botão em Ajustes, o minuto depois de abrir e as 6 horas). */
  async procurar(): Promise<Resultado> {
    if (!this.u || this.e.situacao === 'desligada') return { ok: false, mensagem: 'A atualização automática só funciona no app instalado.' }
    if (this.e.situacao === 'procurando' || this.e.situacao === 'baixando') return { ok: false, mensagem: 'Já estou cuidando disso.' }
    if (this.e.situacao === 'pronta') return { ok: true, mensagem: `A versão ${this.e.versao} já está baixada.` }
    try {
      await this.u.checkForUpdates()
      return { ok: true, mensagem: '' }
    } catch (erro) {
      // O evento "error" também chega; aqui só garante a mensagem para o botão.
      const mensagem = mensagemDeErro(erro)
      if (this.e.situacao !== 'erro') {
        this.o.registrarErro('atualização', erro)
        this.trocar({ situacao: 'erro', erro: mensagem })
      }
      return { ok: false, mensagem }
    }
  }

  /** "Reiniciar e atualizar": fecha, instala sem perguntar nada e abre o app de novo. */
  instalar(): Resultado {
    if (!this.u || this.e.situacao !== 'pronta') return { ok: false, mensagem: 'Ainda não tem versão nova baixada.' }
    const motivo = this.o.impedimento()
    if (motivo) return { ok: false, mensagem: motivo }
    this.o.antesDeInstalar()
    this.u.quitAndInstall(true, true)
    return { ok: true, mensagem: '' }
  }
}
