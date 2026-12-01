!macro NSIS_HOOK_PREUNINSTALL
  ; The sensor service and PawnIO need administrator rights to remove, so Windows asks only if the service exists.
  ReadRegStr $0 HKLM "SYSTEM\CurrentControlSet\Services\WispSensors" "ImagePath"
  StrCmp $0 "" +2
    ExecShellWait "runas" "$INSTDIR\wisp-sensors.exe" "uninstall" SW_HIDE
!macroend
