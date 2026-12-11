# Code signing policy

## Estado de la solicitud

Los ZIP públicos actuales contienen el ejecutable principal sin firma Authenticode. Stream Companions está preparando su solicitud a SignPath Foundation y aún no tiene aprobación ni certificado de la fundación. Tras la aprobación y la primera publicación firmada, el proyecto añadirá el crédito solicitado por SignPath: “Free code signing provided by SignPath.io, certificate by SignPath Foundation”. [Condiciones oficiales](https://signpath.org/terms.html)

## Responsabilidades y aprobación

| Rol | Responsable y alcance |
| --- | --- |
| Autor con permiso de escritura | [Only4Dev](https://github.com/Only4Dev), mantenedor del repositorio. La lista de personas autorizadas debe confirmarse antes de activar la firma. |
| Revisión | Only4Dev como responsable propuesto. Un miembro autorizado revisará cada cambio de colaboradores sin permiso de escritura, incluidos los cambios del workflow y de empaquetado. |
| Aprobación de firma | Pendiente de designación formal. Una persona autorizada deberá aprobar manualmente cada solicitud después de verificar el commit, la compilación y el alcance de la firma. |

El acceso de las personas autorizadas requiere MFA en GitHub y SignPath. La configuración efectiva de MFA y los grupos de SignPath están pendientes de confirmación. El equipo cooperará con SignPath en la investigación de reportes sobre los binarios firmados.

## Artefactos y procedencia

El flujo de GitHub Actions genera un ZIP desde un commit identificado. La atestación vincula el ZIP con el repositorio y su ejecución. La firma de Windows se aplicará solo a los binarios propios aprobados, con sello de tiempo, y se verificará antes de empaquetar. El runtime de Electron y los binarios de terceros conservarán sus firmas y procedencia. El producto de los binarios propios deberá identificarse como **Stream Companions** y la versión deberá coincidir con la del paquete. Las restricciones de metadatos en SignPath se configurarán cuando se apruebe el proyecto. [Flujo de Windows](.github/workflows/windows-build.yml) · [Avisos de terceros](THIRD_PARTY_NOTICES.md)

El actualizador comprueba el tamaño y el SHA-256 del ZIP publicado. La procedencia de un artefacto de GitHub Actions y la firma Authenticode se comprueban por separado. El ZIP público de la 1.3.33 se construyó localmente. [Guía de releases](RELEASING.md) · [Atestaciones de GitHub](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations)

## Privacidad y distribución

Consulta qué datos se intercambian con el portal y las plataformas conectadas en la [política de privacidad](PRIVACY.md). La distribución de Windows es portable. La documentación de desinstalación y la presentación de las opciones de privacidad en el proceso de distribución deben revisarse antes de afirmar cumplimiento de las condiciones de SignPath.
