# Construcción GeoGebra · Módulo 1 (Pitágoras)

**Archivo:** `public/contenido/geogebra/pitagoras-catetos.ggb` (configurado en `public/contenido/actividades.json` → `exploracion.geogebra`).

![Construcción en GeoGebra](imagenes/geogebra-pitagoras-catetos.png)

## Qué puede hacer el estudiante
- Mover los deslizadores **Cateto a** y **Cateto b** (de 1 a 6 m, en pasos de 0,1).
- Ver cómo cambian la hipotenusa **c** y los tres cuadrados construidos sobre los lados, con sus áreas (a², b², c²) y la suma a² + b².
- Anotar en la plataforma los valores que lee (a, b, c). La plataforma calcula a² + b² y c² **con los valores que anotó el estudiante**, para que discuta las diferencias por redondeo.

## Cómo se creó
El archivo lo generó GeoGebra mismo (Math Apps 5.4.916.2, paquete oficial distribuido como `node-geogebra`). Los comandos se ejecutaron dentro de la aplicación y luego se exportó el `.ggb`. Nada del XML se escribió a mano. El procedimiento es reproducible con `scripts/geogebra/crear-pitagoras.mjs` y `scripts/geogebra/crear-ggb.html`.

| Objeto | Comando | Para qué |
|---|---|---|
| `a`, `b` | `Slider(1, 6, 0.1, …)` | Catetos modificables |
| `O`, `A`, `B` | `(0, 0)`, `(a, 0)`, `(0, b)` | Vértices; el ángulo recto está en O (fijo) |
| `tri` | `Polygon({O, A, B})` | Triángulo rectángulo |
| `c` | `Distance(A, B)` | Hipotenusa |
| `recto` | `Angle(A, O, B)` | Marca del ángulo recto |
| `cuadA`, `cuadB`, `cuadC` | `Polygon({…})` de 4 vértices | Cuadrados sobre cada lado (azul, verde, naranja) |
| `texto1`…`texto5` | `Text(…)` dinámicos | c, a², b², a² + b², c² |

**Comprobación hecha dentro de GeoGebra al crearla:** con (a, b) = (2, 3), (1, 6), (4,5; 2,5) y (6, 6), c² = a² + b² (13; 37; 26,5; 72). Valores iniciales: a = 3 y b = 5, que no forman una terna pitagórica ni coinciden con datos de las pruebas A y B.

**Limitación conocida:** GeoGebra muestra los decimales con punto (5.83), mientras la plataforma usa coma. La plataforma acepta ambos al anotar.

## Cómo se muestra en la plataforma
- Se usa el cargador oficial `https://www.geogebra.org/apps/deployggb.js` con el parámetro `filename`. Es una incrustación de la aplicación: **no se usa la API** para leer ni guardar lo que hace el estudiante.
- Si GeoGebra no carga en 25 s (sin internet o bloqueado por la red del colegio), aparece el explorador propio (`src/componentes/ExploradorTriangulo.tsx`), que muestra la misma relación sin conexión.
- En pantallas de menos de 600 px se ofrece primero el explorador propio, que es más fácil de manejar con el dedo, con un botón para cargar GeoGebra.

## Si se prefiere un material publicado en geogebra.org
1. Abrir el `.ggb` en https://www.geogebra.org/classic con la cuenta institucional.
2. Guardarlo como material (definir quién puede verlo).
3. En el panel docente → Actividades → «ID o enlace del material GeoGebra», pegar el enlace. Registrar el cambio.

## Licencia
GeoGebra permite copiar, distribuir y transmitir sus aplicaciones con fines no comerciales (https://www.geogebra.org/license). La integración profunda mediante la API se rige por un acuerdo aparte; por eso la plataforma solo incrusta la construcción.
