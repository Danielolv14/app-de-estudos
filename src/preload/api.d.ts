import type {
  ArquivoCanvas,
  Aula,
  Config,
  Estado,
  Evento,
  LeituraPlano,
  Materia,
  PedidoAula,
  PedidoEncerrar,
  PedidoReplanejar,
  PedidoSimulado,
  PerguntaAula,
  ProvedorIa,
  ResultadoEncerrar,
  RevisaoCanvas,
  SessaoAtiva,
  SituacaoExercicio,
  Tarefa
} from '../shared/tipos'

export type SituacaoTrava = { livre: boolean; metaMin: number; estudadoMs: number; faltamMin: number; frase: string }
export type Resultado = { ok: boolean; mensagem: string }

export type Api = {
  estado(): Promise<Estado>
  aoMudar(fn: (e: Estado) => void): () => void
  aoNavegar(fn: (tela: string) => void): () => void
  aoAbrirTrava(fn: () => void): () => void
  iniciar(tarefaId: number | null): Promise<SessaoAtiva>
  pausar(): Promise<void>
  retomar(): Promise<void>
  trocarTarefa(tarefaId: number | null): Promise<void>
  trava(): Promise<SituacaoTrava>
  encerrar(p: PedidoEncerrar): Promise<ResultadoEncerrar>
  salvarTarefa(t: Omit<Tarefa, 'id' | 'feita' | 'ordem'> & { id?: number }): Promise<number>
  marcarTarefa(id: number, feita: boolean): Promise<void>
  moverTarefa(id: number, data: string): Promise<void>
  removerTarefa(id: number): Promise<void>
  salvarEvento(e: Omit<Evento, 'id' | 'conteudo' | 'entregue'> & { id?: number; conteudo?: string; entregue?: boolean }): Promise<number>
  removerEvento(id: number): Promise<void>
  salvarMateria(m: Pick<Materia, 'nome' | 'cor'> & { id?: number; bibliografia?: string; sigla?: string }): Promise<number>
  removerMateria(id: number): Promise<void>
  arquivarMateria(id: number, arquivada: boolean): Promise<void>
  virarSemestre(novo: string, apagarPendentes: boolean): Promise<{ arquivadas: number; apagadas: number }>
  definirMeta(data: string, minutos: number | null): Promise<void>
  salvarConfig(c: Config): Promise<void>
  adiarLembrete(minutos: number): Promise<void>
  dispensarLembrete(): Promise<void>
  fecharLembrete(): Promise<void>
  removerAviso(id: number): Promise<void>
  /** Vai para um passo da configuração guiada (0 = boas-vindas); nulo fecha. */
  irTutorial(passo: number | null): Promise<void>
  /** Texto do "Relatar um problema" (versão, Windows, situação do app e últimos erros, sem token). */
  montarRelatorio(texto: string): Promise<string>
  copiarRelatorio(texto: string): Promise<void>
  salvarRelatorio(texto: string): Promise<Resultado>
  procurarAtualizacao(): Promise<Resultado>
  /** Fecha, instala a versão baixada e abre o app de novo. */
  instalarAtualizacao(): Promise<Resultado>
  instalarBloqueio(): Promise<Resultado>
  desinstalarBloqueio(): Promise<Resultado>
  escolherVault(): Promise<string | null>
  abrirPrincipal(): Promise<void>

  // IA (pelo Claude Code ou pelo Codex)
  testarIa(): Promise<Resultado>
  cancelarIa(): Promise<void>
  limparIa(): Promise<void>
  /** Escolhe à mão o claude.exe ou o codex.exe. */
  escolherProgramaIa(provedor: ProvedorIa): Promise<string | null>

  // Simulados
  escolherModelo(): Promise<string | null>
  gerarSimulado(p: PedidoSimulado): Promise<Resultado>
  iniciarSimulado(id: number): Promise<void>
  terminarSimulado(id: number): Promise<void>
  removerSimulado(id: number): Promise<void>
  adicionarFotos(id: number, arquivos: string[]): Promise<Resultado>
  escolherFotos(id: number): Promise<Resultado | null>
  removerFoto(id: number, foto: string): Promise<void>
  corrigirSimulado(id: number): Promise<Resultado>
  miniatura(id: number, foto: string): Promise<string | null>
  /** Caminho no disco de um arquivo arrastado para a janela. */
  caminhoDe(arquivo: File): string

  // Plano de ensino e replanejamento
  escolherPdf(): Promise<string | null>
  lerPlano(arquivo: string, materiaId: number | null): Promise<Resultado>
  aplicarLeitura(l: LeituraPlano): Promise<{ materiaId: number; avaliacoes: number; aulas: number }>
  descartarLeitura(): Promise<void>
  /** Sem texto, a IA ajusta o plano sozinha. Com "ajustar", refaz a proposta que está na tela. */
  replanejar(p?: PedidoReplanejar): Promise<Resultado>
  aplicarProposta(ids: number[]): Promise<number>
  descartarProposta(): Promise<void>

  // Canvas
  /** Testa o token na conta e só guarda (criptografado) se der certo. */
  conectarCanvas(url: string, token: string): Promise<Resultado>
  desconectarCanvas(): Promise<void>
  /** Abre no navegador a página do Canvas onde se gera o token. */
  abrirTokenCanvas(url: string): Promise<Resultado>
  sincronizarCanvas(): Promise<Resultado>
  /** Matéria do curso (id), ignorar (0) ou esquecer a escolha (nulo). */
  ligarCursoCanvas(cursoId: number, destino: number | null): Promise<void>
  aplicarRevisaoCanvas(r: RevisaoCanvas): Promise<Resultado>
  ignorarRevisaoCanvas(): Promise<void>
  arquivosCanvas(cursoId: number): Promise<{ ok: true; arquivos: ArquivoCanvas[] } | { ok: false; mensagem: string }>
  /** Baixa o PDF e devolve o caminho dele no PC. */
  baixarCanvas(arquivoId: number): Promise<{ ok: true; caminho: string } | { ok: false; mensagem: string }>

  // Aula da IA (o professor da sessão)
  /** A aula inteira (o estado só traz o resumo). */
  aula(id: number): Promise<Aula | null>
  montarAula(p: PedidoAula): Promise<Resultado>
  perguntarAula(p: PerguntaAula): Promise<Resultado>
  maisExercicios(aulaId: number, pedido: string): Promise<Resultado>
  marcarExercicio(aulaId: number, numero: number, situacao: SituacaoExercicio | null): Promise<void>
  removerAula(id: number): Promise<void>
  escolherMaterialAula(): Promise<string[]>
  escolherFotosAula(): Promise<string[]>
  miniaturaAula(aulaId: number, foto: string): Promise<string | null>
  /** Apaga a conversa com o professor (e as fotos dela). As marcas dos exercícios ficam. */
  limparConversaAula(aulaId: number): Promise<Resultado>
  /** Grava a foto tirada pela câmera (imagem em base64) e devolve o caminho dela no PC. */
  fotoDaCamera(imagem: string): Promise<{ ok: true; caminho: string } | { ok: false; mensagem: string }>
  /** Abre o PowerShell do ditado em segundo plano, para o primeiro clique em Falar não esperar. */
  prepararDitado(): Promise<void>
  /** Passa a janela para o teclado em português e abre o ditado do Windows (Win+H) no campo com o foco. */
  ditar(): Promise<'ok' | 'sem-portugues' | 'erro'>
  /** Abre Configurações > Hora e idioma > Idioma e região. */
  abrirIdiomasDoWindows(): Promise<void>
  /** Grava a aula em Markdown no vault. `mensagem` vazia: o Daniel cancelou a escolha do arquivo. */
  salvarAulaNoVault(id: number): Promise<Resultado>
}

declare global {
  interface Window {
    api: Api
  }
}
