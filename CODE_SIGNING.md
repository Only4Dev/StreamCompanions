# Política de firma de código

Las publicaciones actuales de Windows se distribuyen como ZIP con el ejecutable principal sin firma Authenticode. El actualizador comprueba el tamaño y el SHA-256 del ZIP publicado por GitHub antes de extraerlo. Esa comprobación detecta diferencias con el archivo publicado.

Cuando exista una identidad de firma aprobada para el proyecto, el proceso de publicación deberá firmar los binarios de Windows bajo control del proyecto con una identidad de confianza, añadir un sello de tiempo, verificar las firmas y empaquetar el ZIP final después de firmar. La clave privada deberá permanecer en el proveedor de firma o hardware autorizado. [Guía de Microsoft para Smart App Control](https://learn.microsoft.com/windows/apps/develop/smart-app-control/code-signing-for-smart-app-control)

Cada release debe indicar su estado de firma. Una atestación de compilación identifica quién produjo el artefacto y desde qué código. Authenticode aporta al sistema operativo la identidad del firmante del ejecutable. [Atestaciones de GitHub](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/use-artifact-attestations)
