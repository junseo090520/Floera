; 앱을 지우면 Windows 시작 시 실행 등록도 함께 지운다. 새 버전으로 바꿔 설치할 때는 그대로 둔다.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "com.floera.app"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "com.floera.app"
  ${endIf}
!macroend
