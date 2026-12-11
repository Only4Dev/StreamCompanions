# Evidencia de distribución

| Área | Estado y evidencia |
| --- | --- |
| Privacy Policy | Publicada en el portal y enlazada desde el repositorio. [Privacidad](PRIVACY.md) |
| Code Signing Policy | Documentada. Los paquetes actuales se publican sin firma Authenticode del ejecutable principal. [Política de firma](CODE_SIGNING.md) |
| Licencias de recursos externos | Inventario y atribuciones documentados. La autorización de redistribución sigue pendiente para los recursos indicados. [Avisos de terceros](THIRD_PARTY_NOTICES.md) |
| Reputación pública | Hay historial público de cambios, descargas y reportes. Sigue pendiente una validación externa de seguridad o reputación de Microsoft. [Releases](https://github.com/Only4Dev/StreamCompanions/releases) · [Reportes](https://github.com/Only4Dev/StreamCompanions/issues) |
| Compilación automatizada verificable | El flujo manual de GitHub Actions compila el ZIP de Windows, calcula su SHA-256 y emite una atestación del artefacto. Solo los ZIP descargados de una ejecución exitosa de ese flujo tienen esa procedencia. [Flujo de Windows](.github/workflows/windows-build.yml) |

En un ZIP generado por el flujo de GitHub Actions, verifica la atestación con `gh attestation verify RUTA_AL_ZIP -R Only4Dev/StreamCompanions`. [Guía de GitHub](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations)
