# Teacher UPC

Plataforma para calificar a los docentes de la UPC. Los estudiantes se registran, buscan profesores
por nombre o curso, leen opiniones anónimas, publican la suya (1 a 5 estrellas) y le preguntan a un
asistente de IA (Gemini) qué profesor les conviene.

- **Diseño visual:** `templates/index.html`, `static/styles.css`, `static/script.js`, `static/imagenes/`
- **Lógica del programa:** `app.py` (servidor web), `service/`, `repository/`, `modelo/`, `utils/`
- **Datos:** `docentes.csv`, `estudiantes.csv`, `opiniones.csv`

## Abrir en VS Code (primera vez)

1. Instala Python 3.10 o superior y la extensión **Python** de VS Code.
2. **File > Open Folder** y elige esta carpeta (`teachers_upc`).
3. Copia `.env.example`, renómbralo a **`.env`** y pega tu clave de Gemini en `GEMINI_API_KEY`.
4. En la terminal de VS Code:

   ```powershell
   python -m venv .venv
   .venv\Scripts\activate
   pip install -r requirements-render.txt
   ```

   (`requirements-render.txt` es la versión liviana. Si quieres el analizador de sentimiento local
   con `torch`/`transformers`, usa `pip install -r requirements.txt`; pesa varios GB).
5. **Ctrl+Shift+P > Python: Select Interpreter** y elige el de `.venv`.

## Ejecutar

- Presiona **F5** y elige **"Teachers UPC - Web (app.py)"**, o en la terminal: `python app.py`
- Abre **http://127.0.0.1:5000**
- Usuario de prueba: `carlos@upc.edu.pe` / `1234`

La versión de consola (`main.py`) sigue funcionando igual (opción "Plataforma Docentes - consola" en F5).

## Opiniones

- **Puntaje de 1 a 10 estrellas.**
- En el perfil de cada docente, el botón **Publicar una opinión** abre el formulario: curso que
  llevaste, puntaje, comentario y hasta **3 frases opcionales** de una lista de 20
  ("Explica muy bien", "Es puntual", "Llega tarde"...). La lista está en `modelo/opinion.py` (`ETIQUETAS`).
- Las opiniones se muestran **sin nombre**, con un avatar genérico, sus estrellas, el curso y las frases elegidas.
- **Validación de lenguaje** (`service/moderacion_service.py`): las opiniones con groserías, insultos,
  contenido sexual o íntimo o amenazas **no se publican**. Detecta variantes como "m13rd4", "puuuta" o "p u t a".
  Si hay `GEMINI_API_KEY`, Gemini hace una segunda revisión (se apaga con `MODERACION_IA=no`).
  Si alguna opinión indebida ya estaba guardada en `opiniones.csv`, no se muestra ni cuenta en el puntaje.
- **Análisis de sentimiento**: casi todas las opiniones quedan como positivas o negativas. Si el texto
  no es claro, decide el puntaje (7 a 10 positiva, 1 a 4 negativa); solo un 5 o 6 sin opinión clara queda neutral.
- `opiniones.csv` trae 710 opiniones de prueba (20 a 32 por docente). La copia anterior está en
  `respaldo_opiniones_antiguo.csv`.

## Docentes y fotos

Cada fila de `docentes.csv` tiene `id,nombre,cursos,foto`. Varios cursos se separan con `;`.
La foto debe estar en `static/imagenes/` con el mismo nombre de la columna `foto`.
Si falta, la página muestra un avatar con las iniciales.

`respaldo_docentes_antiguo.csv` guarda la lista anterior de 7 docentes, por si la necesitas.

## Subir a GitHub

1. Crea un repositorio nuevo en GitHub.
2. Sube **el contenido** de esta carpeta (que `app.py` quede en la raíz del repositorio).
   - Con Git: `git init`, `git add .`, `git commit -m "Teacher UPC"`, `git remote add origin <url>`, `git push -u origin main`
   - Arrastrando archivos en la web de GitHub: **no subas el archivo `.env`** (tiene tu clave).
     El `.gitignore` solo lo protege cuando usas Git.

## Publicar en Render (plan gratuito)

**Opción rápida (Blueprint):** en Render ve a **New > Blueprint**, elige tu repositorio y Render leerá
`render.yaml`. Solo te pedirá pegar tu `GEMINI_API_KEY`.

**Opción manual:** **New > Web Service**, conecta el repositorio y configura:

- **Build Command:** `pip install -r requirements-render.txt`
- **Start Command:** `gunicorn app:app --workers 1 --threads 4 --timeout 120`
  (1 solo worker: los datos están en archivos .csv y varios workers los corromperían)
- **Environment:** `GEMINI_API_KEY` = tu clave, `SECRET_KEY` = una frase larga y aleatoria,
  `SENTIMIENTO_BACKEND` = `gemini`

`torch` y `transformers` no caben en los 512 MB del plan gratuito, por eso en Render el análisis de
sentimiento lo hace Gemini con la misma clave.

**Importante:** en el plan gratuito el disco es temporal. Cuando el servicio se reinicia, se duerme por
inactividad o se vuelve a desplegar, los `.csv` vuelven a como están en GitHub, así que **los usuarios y
opiniones nuevos se pierden**. Sirve para una demostración; para guardar datos de forma permanente
hace falta una base de datos.
