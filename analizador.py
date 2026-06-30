# =============================================================
# analizador.py - Módulo de análisis CSV sin pandas
# =============================================================

import csv
import io
import chardet
import statistics

# -------------------------------------------------------------
# Detectar encoding del archivo
# -------------------------------------------------------------
def detectar_encoding(contenido_bytes):
    resultado = chardet.detect(contenido_bytes)
    encoding = resultado.get('encoding', 'utf-8')
    return encoding if encoding else 'utf-8'

# -------------------------------------------------------------
# Detectar delimitador del CSV
# -------------------------------------------------------------
def detectar_delimitador(contenido_texto):
    delimitadores = [',', ';', '\t', '|']
    conteos = {d: contenido_texto.count(d) for d in delimitadores}
    return max(conteos, key=conteos.get)

# -------------------------------------------------------------
# Intentar convertir valor a número
# -------------------------------------------------------------
def a_numero(valor):
    try:
        return float(str(valor).replace(',', '.'))
    except Exception:
        return None

# -------------------------------------------------------------
# Detectar tipo de columna
# -------------------------------------------------------------
def detectar_tipo(valores):
    numericos = [a_numero(v) for v in valores if str(v).strip() != '']
    numericos = [n for n in numericos if n is not None]
    if len(numericos) >= len(valores) * 0.8:
        return 'Numérica'
    return 'Texto'

# -------------------------------------------------------------
# Calcular estadísticas de una lista de números
# -------------------------------------------------------------
def calcular_stats(valores):
    nums = [a_numero(v) for v in valores if a_numero(v) is not None]
    if not nums:
        return None
    return {
        'media':   round(statistics.mean(nums), 4),
        'mediana': round(statistics.median(nums), 4),
        'minimo':  round(min(nums), 4),
        'maximo':  round(max(nums), 4),
        'conteo':  len(nums),
        'unicos':  len(set(nums))
    }

# -------------------------------------------------------------
# Función principal: analizar CSV completo
# -------------------------------------------------------------
def analizar_csv(contenido_bytes):
    # Detectar encoding
    encoding = detectar_encoding(contenido_bytes)

    # Decodificar contenido
    try:
        texto = contenido_bytes.decode(encoding)
    except Exception:
        texto = contenido_bytes.decode('latin1')

    # Detectar delimitador
    delimitador = detectar_delimitador(texto)

    # Leer CSV
    lector = csv.DictReader(io.StringIO(texto), delimiter=delimitador)
    filas = [fila for fila in lector]

    if not filas:
        raise ValueError('El archivo CSV está vacío')

    columnas = list(filas[0].keys())

    # Organizar datos por columna
    datos = {col: [fila.get(col, '') for fila in filas] for col in columnas}

    # Detectar tipos
    tipos = {col: detectar_tipo(datos[col]) for col in columnas}

    # Calcular estadísticas solo para numéricas
    estadisticas = {}
    for col in columnas:
        if tipos[col] == 'Numérica':
            stats = calcular_stats(datos[col])
            if stats:
                estadisticas[col] = stats

    # Preview primeras 20 filas
    preview = filas[:20]

    return {
        'filas':           len(filas),
        'columnas':        len(columnas),
        'nombres_columnas': columnas,
        'tipos':           tipos,
        'estadisticas':    estadisticas,
        'preview':         preview,
        'datos':           datos
    }

# -------------------------------------------------------------
# Validar que una columna sea apta para el eje Y de una gráfica
# -------------------------------------------------------------
# Se usa en el endpoint que genera/exporta gráficas en el servidor,
# o como segunda capa de seguridad si el frontend fue manipulado.
#
# tipos: diccionario {nombre_columna: 'Numérica' | 'Texto'} ya calculado
#        por analizar_csv()
# columna: nombre de la columna que el cliente quiere usar como eje Y
#
# Lanza ValueError con un mensaje claro si la columna no es válida.
# -------------------------------------------------------------
def validar_columna_y(tipos, columna):
    if columna not in tipos:
        raise ValueError(f'La columna "{columna}" no existe en el archivo.')

    if tipos[columna] != 'Numérica':
        raise ValueError(
            f'La columna "{columna}" es de tipo {tipos[columna]}. '
            f'El eje Y solo admite columnas numéricas.'
        )

    return True


# -------------------------------------------------------------
# Validar que una columna exista para el eje X (acepta cualquier tipo)
# -------------------------------------------------------------
def validar_columna_x(tipos, columna):
    if columna not in tipos:
        raise ValueError(f'La columna "{columna}" no existe en el archivo.')
    return True


# -------------------------------------------------------------
# Validar el par de columnas (X, Y) antes de generar una gráfica
# -------------------------------------------------------------
def validar_columnas_grafica(tipos, columna_x, columna_y):
    validar_columna_x(tipos, columna_x)
    validar_columna_y(tipos, columna_y)
    return True