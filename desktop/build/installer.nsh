!macro customHeader
  ; electron-builder 已统一处理 Unicode 与目标架构。
!macroend

!macro customInstall
  ; 用户的源文件和工作区不随卸载删除。
  CreateDirectory "$APPDATA\Vectra"
!macroend
