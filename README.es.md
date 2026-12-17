# Stream Companions

[English](README.md) · **Español**

Stream Companions convierte el chat de Twitch y Kick en un juego de captura, colección y batallas. El streamer usa la app portable de Windows con fuentes de navegador para OBS o Streamlabs. Los viewers juegan desde el chat y consultan su progreso en la web.

[Portal para viewers](https://stream-companions.developeronly4g.workers.dev/) · [Código del portal](cloud/) · [Descargas](https://github.com/Only4Dev/StreamCompanions/releases) · [Historial de cambios en inglés](CHANGELOG.md) · [Guía de publicación](RELEASING.es.md)

[Política de privacidad](PRIVACY.md) · [Política de firma de código](CODE_SIGNING.md) · [Evidencia de distribución](RELEASE_ASSURANCE.md)

## Configuración para streamers

1. Descarga el ZIP para Windows x64, extrae todos los archivos y abre `Stream Companions.exe`.
   El ZIP ya incluye el catálogo completo de sprites y el runtime.
2. En **Conexiones**, vincula Twitch o Kick para crear tu comunidad. Si haces multistream, puedes vincular la segunda plataforma ahí mismo.
3. Pulsa **Iniciar juego**. En **Fuentes**, copia los enlaces de encuentros y compañeros en dos fuentes de navegador. Para la fuente nueva de compañeros y batallas, usa **1920 × 550** y cambia su tamaño desde una esquina para mantener la proporción.
4. Prueba un encuentro y una invocación desde **Fuentes** antes del directo. Pulsa **Detener juego** para dejar el panel abierto sin encuentros ni invocaciones activas.

### Configuración de Twitch

Pulsa **Conectar Twitch** y aprueba la autorización en Twitch.

### Configuración de Kick

Pulsa **Conectar Kick**, aprueba la autorización en Kick y vuelve a la app. La app se reinicia después de crear una comunidad nueva.

La URL anterior `/companions` conserva **1920 × 1080**. Copia el enlace nuevo desde **Fuentes** para usar el formato compacto.

## Cómo jugar

- Usa `!poke join` para entrar a una comunidad. **Twitch** requiere seguir primero el canal. **Kick** acepta el comando directamente.
- Usa `!catch` durante un encuentro. Invoca una captura con `!summon nombre` o `!summonshiny nombre`, y retírala con `!summon out`.
- Usa `!web` para abrir el portal. Puedes iniciar sesión con **Twitch o Kick**. Si usas ambas, vincúlalas en **Cuentas vinculadas** para compartir tu progreso en esa comunidad.

## Desarrollo local

Usa Node.js 24 o posterior y Git.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd start
```

Para cargar el catálogo completo en desarrollo, ejecuta `npm.cmd run import:pmd`. La importación guarda recursos y créditos en `pmd/`. [SpriteCollab y sus créditos](https://github.com/PMDCollab/SpriteCollab)

Después de importar los sprites, genera la carpeta portable con `npm.cmd run dist:folder`. El resultado queda en `dist/win-unpacked/` e incluye el runtime, el catálogo, los créditos y la licencia de SpriteCollab.

### Checklist del piloto

- [ ] Confirma que cada canal que vas a usar aparece conectado y que las dos fuentes se ven en OBS.
- [ ] Prueba el registro, una captura y una invocación con una cuenta de viewer.
- [ ] Si usas ambas plataformas, vincula las cuentas de prueba y confirma que comparten la colección en el portal.
- [ ] Desconecta y reconecta internet. Comprueba que se recupera la sincronización sin duplicar progreso.

[Reportar un problema o contribuir](CONTRIBUTING.md)

## Datos y créditos

El progreso se guarda en SQLite en la app del streamer y se sincroniza con el portal. **Desvincular** conserva el progreso. **Eliminar mis datos** borra la cuenta, sus conexiones y los datos del juego.

La [licencia MIT](LICENSE) cubre el código y la documentación originales sobre los que Only4Dev tiene derechos. Consulta los [avisos de terceros](THIRD_PARTY_NOTICES.md) para conocer las licencias de dependencias y recursos, y el estado de las contribuciones anteriores.

Stream Companions es un proyecto fan no oficial y no comercial mantenido por [Only4Dev](https://github.com/Only4Dev). Los nombres, personajes, diseños, marcas, sprites, imágenes, sonidos y demás materiales de Pokémon y de terceros conservan sus derechos respectivos. La licencia MIT del proyecto otorga permisos sobre el código que cubre. Los paquetes descargables contienen componentes con otras licencias y recursos cuyo permiso de redistribución aún no se ha verificado.

## Limitaciones conocidas

El portal público usa el plan gratuito de Cloudflare Workers con una base de datos D1. Si hay mucho tráfico y se agota una cuota, el inicio de sesión, el portal o la sincronización pueden quedar temporalmente indisponibles. [Límites de Workers](https://developers.cloudflare.com/workers/platform/limits/) · [Cuotas de D1](https://developers.cloudflare.com/d1/platform/pricing/)

[<img src="cloud/public/assets/kofi-cup.png" width="32" alt="Ko-fi"> **Regálame un café**](https://ko-fi.com/onlydev)

Un aporte voluntario para apoyar mi trabajo como desarrollador. No otorga funciones adicionales ni ventajas en el juego.
