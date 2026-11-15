; Desinstalar o app tira junto o bloqueio de sites (a tarefa que roda como SYSTEM e o bloco no hosts) e o
; "abrir com o Windows". Para tirar o bloqueio, o Windows pede permissao de administrador uma vez.
; Na atualizacao (instalar uma versao por cima), o instalador novo roda este desinstalador em silencio:
; ai nada disso acontece, e o bloqueio continua instalado.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.danielolv.appdeestudos"
    ${If} ${FileExists} "$PROGRAMFILES64\App de Estudos - Bloqueio\desinstalar.ps1"
      MessageBox MB_OK|MB_ICONINFORMATION "Agora o Windows vai pedir permissao de administrador para tirar o bloqueio de sites do App de Estudos." /SD IDOK
      ExecShellWait "runas" "$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "$PROGRAMFILES64\App de Estudos - Bloqueio\desinstalar.ps1"' SW_HIDE
      ${If} ${FileExists} "$PROGRAMFILES64\App de Estudos - Bloqueio\desinstalar.ps1"
        MessageBox MB_OK|MB_ICONEXCLAMATION "O bloqueio de sites continua instalado (a permissao foi recusada). Para tirar: instale o app de novo, clique em Ajustes > Remover e depois desinstale." /SD IDOK
      ${EndIf}
    ${EndIf}
  ${endIf}
!macroend
