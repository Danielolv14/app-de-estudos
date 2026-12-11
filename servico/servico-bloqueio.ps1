# Servico de bloqueio do App de Estudos.
#
# Roda como SYSTEM (tarefa agendada criada pelo instalar.ps1) e mantem o arquivo hosts igual
# ao que o app pediu em pedido.json: com o bloco de bloqueio quando "bloquear" e verdadeiro,
# sem ele quando nao. Confere a cada segundo, entao se alguem (ou algum programa) apagar o
# bloco no meio da sessao, ele volta sozinho.
#
# Enquanto bloqueia, tambem liga politicas dos navegadores que furariam o hosts:
#  - Brave: sem janela privada com Tor (a Tor resolve o endereco fora do PC) e sem DNS seguro;
#  - Chrome e Edge: sem DNS seguro.
# Ao liberar, tira os valores que ele mesmo colocou. Se ja existia um valor diferente, ele e
# trocado durante o bloqueio e removido depois (neste PC nao havia nenhum em 2026-11).
#
# Seguranca: o pedido.json pode ser escrito pelo usuario comum, entao este script so aceita
# nomes de dominio validos e sempre aponta para 0.0.0.0 e ::. Nunca grava um IP vindo do pedido.
# As politicas sao fixas aqui no script; nada do pedido vai para o registro.
#
# Pedido ruim nunca libera: se o pedido.json sumir ou vier quebrado (JSON ilegivel, "bloquear" que
# nao e true/false), o servico continua com o ultimo pedido bom. Sem nenhum pedido bom (o servico
# acabou de subir), nao mexe em nada. So um pedido bem formado com "bloquear": false tira o bloco.
#
# Este arquivo e so ASCII de proposito: o Windows PowerShell 5.1 le .ps1 sem BOM como ANSI.

param(
  [string]$Pasta = (Join-Path $env:ProgramData 'AppDeEstudos'),
  [string]$Hosts = (Join-Path $env:SystemRoot 'System32\drivers\etc\hosts'),
  [string]$Politicas = 'HKLM:\SOFTWARE\Policies',
  [string]$Agora = '',
  [switch]$UmaVez
)

# Sobe quando o script muda. O app compara e pede para reinstalar se o instalado for mais velho.
$VersaoServico = 5

$Regras = @(
  @{ Chave = 'BraveSoftware\Brave'; Nome = 'TorDisabled'; Valor = 1; Tipo = 'DWord' },
  @{ Chave = 'BraveSoftware\Brave'; Nome = 'DnsOverHttpsMode'; Valor = 'off'; Tipo = 'String' },
  @{ Chave = 'Google\Chrome'; Nome = 'DnsOverHttpsMode'; Valor = 'off'; Tipo = 'String' },
  @{ Chave = 'Microsoft\Edge'; Nome = 'DnsOverHttpsMode'; Valor = 'off'; Tipo = 'String' }
)

$ErrorActionPreference = 'Stop'
$Latin1 = [Text.Encoding]::GetEncoding(28591)   # le e grava byte a byte, sem estragar o resto do arquivo
$Utf8 = New-Object Text.UTF8Encoding $false
$Inicio = '# >>> App de Estudos: bloqueio (gerado automaticamente) >>>'
$Fim = '# <<< App de Estudos <<<'
$InicioInstagram = '# >>> Instagram web: semana >>>'
$FimInstagram = '# <<< Instagram web: semana <<<'
$Padrao = '(?s)(\r?\n)*' + [regex]::Escape($Inicio) + '.*?' + [regex]::Escape($Fim) + '\r?\n?'
$PedidoPath = Join-Path $Pasta 'pedido.json'
$StatusPath = Join-Path $Pasta 'status.json'
$FlagSemana = Join-Path $Pasta 'instagram-semana.json'
# So entra se o arquivo ligar. Quem instala o app (os amigos) nao tem esse arquivo.
$InstagramWeb = @(
  'instagram.com',
  'www.instagram.com',
  'm.instagram.com',
  'i.instagram.com',
  'l.instagram.com',
  'graph.instagram.com'
)
$DominioValido = '^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$'

# Devolve o pedido, ou $null se ele nao existe ou nao esta bem formado.
function Ler-Pedido {
  if (-not (Test-Path -LiteralPath $PedidoPath)) { return $null }
  try { $p = [IO.File]::ReadAllText($PedidoPath) | ConvertFrom-Json } catch { return $null }
  if ($null -eq $p -or -not ($p.bloquear -is [bool])) { return $null }
  return $p
}

function Dominios-Validos($lista) {
  $vistos = @{}
  $saida = New-Object System.Collections.Generic.List[string]
  foreach ($d in @($lista)) {
    if ($d -isnot [string]) { continue }
    $x = $d.Trim().ToLowerInvariant()
    if ($x -match $DominioValido -and -not $vistos.ContainsKey($x) -and $saida.Count -lt 200) {
      $vistos[$x] = $true
      $saida.Add($x)
    }
  }
  # Sai item a item; quem chama junta com @(...). (Devolver o array inteiro com "," quebrava a lista vazia.)
  foreach ($x in $saida) { $x }
}

# Arquivo {"ligar":true} na pasta de dados. Ausente ou quebrado = desligado, e o bloco da semana sai do hosts.
function Semana-Ligada {
  if (-not (Test-Path -LiteralPath $FlagSemana)) { return $false }
  try {
    $j = [IO.File]::ReadAllText($FlagSemana) | ConvertFrom-Json
    return ($j.ligar -eq $true)
  } catch { return $false }
}

# Liberado na sexta a partir das 16:00 e o sabado inteiro. Domingo 00:00 ja bloqueia de novo.
function Instagram-Liberado([datetime]$local) {
  $dia = [int]$local.DayOfWeek
  $min = $local.Hour * 60 + $local.Minute
  return ($dia -eq 6) -or ($dia -eq 5 -and $min -ge 960)
}

function Momento-Local {
  # $Agora e o parametro de teste. Nao usar $agora no laco: o PowerShell nao diferencia
  # maiusculas e o relogio do status apagaria este valor, derrubando o servico.
  $texto = [string]$Agora
  if ([string]::IsNullOrWhiteSpace($texto)) { return Get-Date }
  try {
    return [datetime]::ParseExact($texto, 'yyyy-MM-ddTHH:mm:ss', [Globalization.CultureInfo]::InvariantCulture)
  } catch { return Get-Date }
}

function Semana-Instagram-Ativa {
  if (-not (Semana-Ligada)) { return $false }
  return -not (Instagram-Liberado (Momento-Local))
}

# Poe ou tira um bloco com marcadores proprios, sem mexer no bloco do app.
function Ajustar-Bloco([string]$texto, [string]$inicio, [string]$fim, [bool]$ligar, [string[]]$dominios) {
  $padrao = '(?s)(\r?\n)*' + [regex]::Escape($inicio) + '.*?' + [regex]::Escape($fim) + '\r?\n?'
  $sem = [regex]::Replace($texto, $padrao, "`r`n").TrimEnd() + "`r`n"
  $tem = $texto.Contains($inicio)
  if (-not $ligar -or $dominios.Count -eq 0) {
    if (-not $tem) { return $texto }
    return $sem
  }
  $linhas = New-Object System.Collections.Generic.List[string]
  $linhas.Add($inicio)
  $linhas.Add('# Liberado sexta 16:00 ate domingo 00:00')
  foreach ($d in $dominios) {
    $linhas.Add("0.0.0.0 $d")
    $linhas.Add(":: $d")
  }
  $linhas.Add($fim)
  return $sem.TrimEnd() + "`r`n`r`n" + ($linhas -join "`r`n") + "`r`n"
}

function Sem-Bloco([string]$texto) {
  return [regex]::Replace($texto, $Padrao, "`r`n").TrimEnd() + "`r`n"
}

# Monta o conteudo que o hosts deveria ter agora.
function Montar([string]$atual, [bool]$bloquear, [string[]]$dominios) {
  $tem = $atual.Contains($Inicio)
  if (-not $bloquear -or $dominios.Count -eq 0) {
    if (-not $tem) { return $atual }   # nunca mexe no hosts se o bloco nao esta la
    return Sem-Bloco $atual
  }
  $linhas = New-Object System.Collections.Generic.List[string]
  $linhas.Add($Inicio)
  foreach ($d in $dominios) {
    $linhas.Add("0.0.0.0 $d")
    $linhas.Add(":: $d")
  }
  $linhas.Add($Fim)
  if ($tem) { $base = Sem-Bloco $atual } else { $base = $atual.TrimEnd() + "`r`n" }
  return $base + "`r`n" + ($linhas -join "`r`n") + "`r`n"
}

function Gravar-Hosts([string]$texto) {
  for ($i = 0; $i -lt 5; $i++) {
    try {
      if (Test-Path -LiteralPath $Hosts) {
        $item = Get-Item -LiteralPath $Hosts -Force
        if ($item.IsReadOnly) { $item.IsReadOnly = $false }
      }
      [IO.File]::WriteAllText($Hosts, $texto, $Latin1)
      return
    } catch [System.IO.IOException] {
      Start-Sleep -Milliseconds 200
    }
  }
  throw 'hosts em uso por outro programa'
}

# Liga ou desliga as politicas dos navegadores. Devolve $true se mudou alguma coisa.
function Ajustar-Politicas([bool]$ligar) {
  $mudou = $false
  foreach ($r in $Regras) {
    $chave = Join-Path $Politicas $r.Chave
    $atual = $null
    if (Test-Path -LiteralPath $chave) {
      $item = Get-ItemProperty -LiteralPath $chave -ErrorAction SilentlyContinue
      if ($item -and ($item.PSObject.Properties.Name -contains $r.Nome)) { $atual = $item.($r.Nome) }
    }
    $nosso = ($null -ne $atual) -and ("$atual" -eq "$($r.Valor)")
    if ($ligar -and -not $nosso) {
      if (-not (Test-Path -LiteralPath $chave)) { New-Item -Path $chave -Force | Out-Null }
      New-ItemProperty -LiteralPath $chave -Name $r.Nome -Value $r.Valor -PropertyType $r.Tipo -Force | Out-Null
      $mudou = $true
    } elseif (-not $ligar -and $nosso) {
      Remove-ItemProperty -LiteralPath $chave -Name $r.Nome
      # Chave vazia nao serve para nada: tira para o navegador nao parecer "gerenciado".
      $k = Get-Item -LiteralPath $chave
      if ($k.ValueCount -eq 0 -and $k.SubKeyCount -eq 0) { Remove-Item -LiteralPath $chave }
      $mudou = $true
    }
  }
  return $mudou
}

function Escrever-Status($obj) {
  [IO.File]::WriteAllText($StatusPath, ($obj | ConvertTo-Json -Compress), $Utf8)
}

New-Item -ItemType Directory -Force -Path $Pasta | Out-Null
$ultimoStatus = 0
$ultimaVersao = -1
$valido = $null   # o ultimo pedido bem formado (so na memoria: depois de reiniciar, vale o hosts como esta)

while ($true) {
  $erro = $null
  $mudou = $false
  $lido = Ler-Pedido
  if ($lido) {
    $valido = $lido
  } elseif (Test-Path -LiteralPath $PedidoPath) {
    $erro = 'pedido.json ilegivel: o bloqueio ficou como estava'
  } elseif ($valido) {
    $erro = 'pedido.json sumiu: o bloqueio ficou como estava'
  }
  $pedido = $valido
  $bloquear = $false
  $dominios = @()
  $versao = $null
  if ($pedido) {
    $bloquear = $pedido.bloquear
    if ($bloquear) { $dominios = @(Dominios-Validos $pedido.dominios) }
    $versao = $pedido.versao
  }
  # Nao chamar isto de $instagramWeb: o PowerShell nao diferencia maiusculas e apagaria a lista $InstagramWeb.
  $semanaAtiva = Semana-Instagram-Ativa

  $final = ''
  try {
    if (Test-Path -LiteralPath $Hosts) { $atual = [IO.File]::ReadAllText($Hosts, $Latin1) } else { $atual = '' }
    $final = $atual
    $novo = $atual
    if ($pedido) { $novo = Montar $atual $bloquear $dominios }
    $listaIg = @(Dominios-Validos $InstagramWeb)
    $novo = Ajustar-Bloco $novo $InicioInstagram $FimInstagram $semanaAtiva $listaIg
    if ($novo -ne $atual) {
      Gravar-Hosts $novo
      $final = $novo
      $mudou = $true
    }
  } catch {
    $erro = $_.Exception.Message
  }

  # Cuidado: PowerShell nao diferencia maiusculas, entao este nome nao pode ser "$politicas" (= $Politicas).
  # A politica fica ligada no bloqueio do app ou no da semana. Os dois usam o mesmo hosts, e o DNS seguro furaria.
  $politicasOk = $true
  $querPolitica = (($null -ne $pedido) -and $bloquear -and $dominios.Count -gt 0) -or $semanaAtiva
  if ($pedido -or $semanaAtiva -or $final.Contains($InicioInstagram)) {
    try {
      if (Ajustar-Politicas ([bool]$querPolitica)) { $mudou = $true }
    } catch {
      $politicasOk = $false
    }
  }

  if ($mudou) {
    try { & ipconfig.exe /flushdns | Out-Null } catch { }
  }

  $ms = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
  if ($mudou -or $erro -or ($versao -ne $ultimaVersao) -or (($ms - $ultimoStatus) -ge 4000)) {
    try {
      Escrever-Status @{
        versao    = $versao
        bloqueado    = $final.Contains($Inicio)   # so o bloco do app; o da semana nao faz o app achar que travou
        dominios     = $dominios
        instagramWeb = $final.Contains($InicioInstagram)
        vivoEm       = $ms
        erro      = $erro
        politicas = $politicasOk
        servico   = $VersaoServico
      }
      $ultimoStatus = $ms
      $ultimaVersao = $versao
    } catch { }
  }

  if ($UmaVez) { break }
  Start-Sleep -Milliseconds 1000
}
