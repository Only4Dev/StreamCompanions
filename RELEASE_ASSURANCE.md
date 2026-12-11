# Evidencia de distribución

| Área | Estado y evidencia |
| --- | --- |
| Privacy Policy | Publicada en el portal y enlazada desde el repositorio. [Privacidad](PRIVACY.md) |
| Code Signing Policy | Documentada. Los paquetes actuales se publican sin firma Authenticode del ejecutable principal. [Política de firma](CODE_SIGNING.md) |
| Licencias de recursos externos | Inventario y atribuciones documentados. La autorización de redistribución sigue pendiente para los recursos indicados. [Avisos de terceros](THIRD_PARTY_NOTICES.md) |
| Reputación pública | Hay historial público de cambios, descargas y reportes. Sigue pendiente una validación externa de seguridad o reputación de Microsoft. [Releases](https://github.com/Only4Dev/StreamCompanions/releases) · [Reportes](https://github.com/Only4Dev/StreamCompanions/issues) |
| Compilación automatizada verificable | El flujo manual de GitHub Actions compila el ZIP de Windows, calcula su SHA-256 y emite una atestación del artefacto. Solo los ZIP descargados de una ejecución exitosa de ese flujo tienen esa procedencia. [Flujo de Windows](.github/workflows/windows-build.yml) |

En un ZIP generado por el flujo de GitHub Actions, verifica la atestación con `gh attestation verify RUTA_AL_ZIP -R Only4Dev/StreamCompanions`. [Guía de GitHub](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations)

## Reputación medida

Medición del 10 de diciembre de 2026 a las 23:40, hora del Pacífico. GitHub registró **102 descargas acumuladas** de los ZIP de Windows publicados en **53 releases estables**, **239 commits** en la rama principal durante los últimos 30 días, **3 colaboradores** en el recuento de GitHub, **1 fork** y **0 estrellas**. El ZIP público 1.3.33 tenía **0 descargas** en ese corte. La API cuenta descargas de archivos y no identifica instalaciones ni personas únicas. [Repositorio](https://github.com/Only4Dev/StreamCompanions) · [Releases](https://github.com/Only4Dev/StreamCompanions/releases) · [Historial](https://github.com/Only4Dev/StreamCompanions/commits/main/)

En ese mismo periodo de 30 días, la base de producción tenía progreso sincronizado reciente de **21 identificadores de plataforma en 3 comunidades**. También había **3 canales de Kick vinculados**. Es una lectura agregada de la base de producción. Una persona vinculada a más de una plataforma puede tener varios identificadores.
