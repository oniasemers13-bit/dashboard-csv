// =============================================================
// dashboard.js - Lógica del Dashboard CSV
// =============================================================

let datosGlobales = null;
let graficaActual = null;

const dropArea     = document.getElementById('dropArea');
const inputArchivo = document.getElementById('inputArchivo');
const cargando     = document.getElementById('cargando');

// =============================================================
// DRAG & DROP
// =============================================================

dropArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropArea.classList.add('activo');
});

dropArea.addEventListener('dragleave', () => {
    dropArea.classList.remove('activo');
});

dropArea.addEventListener('drop', (e) => {
    e.preventDefault();
    dropArea.classList.remove('activo');
    const archivo = e.dataTransfer.files[0];
    if (archivo) procesarArchivo(archivo);
});

document.getElementById('btnSeleccionar').addEventListener('click', (e) => {
    e.stopPropagation();
    inputArchivo.click();
});

dropArea.addEventListener('click', (e) => {
    if (e.target.id === 'btnSeleccionar' || e.target === inputArchivo) return;
    inputArchivo.click();
});

inputArchivo.addEventListener('change', () => {
    const archivo = inputArchivo.files[0];
    if (archivo) procesarArchivo(archivo);
});

// =============================================================
// SUBIR ARCHIVO
// =============================================================

function procesarArchivo(archivo) {
    dropArea.style.display = 'none';
    cargando.style.display = 'block';

    const formData = new FormData();
    formData.append('archivo', archivo);

    fetch('/upload', {
        method: 'POST',
        body: formData
    })
    .then(res => {
        if (!res.ok) return res.json().then(e => { throw new Error(e.error || 'Error del servidor') });
        return res.json();
    })
    .then(datos => {
        if (datos.error) throw new Error(datos.error);
        datosGlobales = datos;
        mostrarDashboard(datos);
    })
    .catch(err => {
        alert('Error: ' + err.message);
        dropArea.style.display = 'block';
        cargando.style.display = 'none';
    });
}

// =============================================================
// MOSTRAR DASHBOARD
// =============================================================

function mostrarDashboard(datos) {
    cargando.style.display = 'none';
    mostrarResumen(datos);
    mostrarTipos(datos);
    mostrarEstadisticas(datos);
    mostrarPreview(datos);
    mostrarControlesGrafica(datos);
}

// =============================================================
// RESUMEN
// =============================================================

function mostrarResumen(datos) {
    const seccion    = document.getElementById('seccionResumen');
    const contenedor = document.getElementById('tarjetasResumen');

    const items = [
        { valor: datos.filas,    label: 'Filas' },
        { valor: datos.columnas, label: 'Columnas' },
        { valor: Object.keys(datos.estadisticas).length, label: 'Col. Numéricas' },
        { valor: datos.columnas - Object.keys(datos.estadisticas).length, label: 'Col. Texto/Fecha' }
    ];

    contenedor.innerHTML = items.map(i => `
        <div class="tarjeta">
            <div class="tarjeta-valor">${i.valor}</div>
            <div class="tarjeta-label">${i.label}</div>
        </div>
    `).join('');

    seccion.style.display = 'block';
}

// =============================================================
// TIPOS
// =============================================================

function mostrarTipos(datos) {
    const seccion = document.getElementById('seccionTipos');
    const tabla   = document.getElementById('tablaTipos');

    const filas = datos.nombres_columnas.map(col => {
        const tipo  = datos.tipos[col] || 'Texto';
        const clase = tipo === 'Numérica' ? 'badge-numerica'
                    : tipo === 'Fecha'    ? 'badge-fecha'
                    : 'badge-texto';
        return `<tr><td>${col}</td><td><span class="badge ${clase}">${tipo}</span></td></tr>`;
    }).join('');

    tabla.innerHTML = `<thead><tr><th>Columna</th><th>Tipo</th></tr></thead><tbody>${filas}</tbody>`;
    seccion.style.display = 'block';
}

// =============================================================
// ESTADÍSTICAS
// =============================================================

function mostrarEstadisticas(datos) {
    const seccion = document.getElementById('seccionEstadisticas');
    const tabla   = document.getElementById('tablaEstadisticas');
    const stats   = datos.estadisticas;

    if (!stats || Object.keys(stats).length === 0) {
        seccion.style.display = 'none';
        return;
    }

    const filas = Object.entries(stats).map(([col, s]) => `
        <tr>
            <td><strong>${col}</strong></td>
            <td>${s.media}</td>
            <td>${s.mediana}</td>
            <td>${s.minimo}</td>
            <td>${s.maximo}</td>
            <td>${s.conteo}</td>
            <td>${s.unicos}</td>
        </tr>
    `).join('');

    tabla.innerHTML = `
        <thead><tr>
            <th>Columna</th><th>Media</th><th>Mediana</th>
            <th>Mínimo</th><th>Máximo</th><th>Conteo</th><th>Únicos</th>
        </tr></thead>
        <tbody>${filas}</tbody>
    `;
    seccion.style.display = 'block';
}

// =============================================================
// PREVIEW
// =============================================================

let previewCompleto = [];   // Primeras 20 filas (lo que se ve por defecto)
let todasLasFilas   = [];   // TODAS las filas del CSV (para buscar)

// Reconstruye las filas completas a partir de datos.datos, que viene
// organizado por columna: { col1: [v1, v2, ...], col2: [v1, v2, ...] }
function reconstruirFilas(datos) {
    const columnas = datos.nombres_columnas;
    const totalFilas = datos.filas;
    const filas = [];

    for (let i = 0; i < totalFilas; i++) {
        const fila = {};
        columnas.forEach(col => {
            fila[col] = datos.datos[col][i];
        });
        filas.push(fila);
    }
    return filas;
}

function mostrarPreview(datos) {
    const seccion = document.getElementById('seccionPreview');
    const preview = datos.preview;

    if (!preview || preview.length === 0) {
        seccion.style.display = 'none';
        return;
    }

    previewCompleto = preview;
    todasLasFilas   = reconstruirFilas(datos);

    renderizarTabla(previewCompleto);
    seccion.style.display = 'block';

    // Buscador: si hay texto, busca en TODO el CSV (todasLasFilas).
    // Si está vacío, vuelve a mostrar solo el preview de 20 filas.
    const buscador = document.getElementById('inputBuscador');
    buscador.value = '';
    buscador.addEventListener('input', () => {
        const texto = buscador.value.toLowerCase().trim();

        if (texto === '') {
            renderizarTabla(previewCompleto);
            return;
        }

        const filtradas = todasLasFilas.filter(fila =>
            Object.values(fila).some(v => String(v).toLowerCase().includes(texto))
        );
        renderizarTabla(filtradas);
    });
}

function renderizarTabla(filas) {
    const tabla = document.getElementById('tablaPreview');

    if (filas.length === 0) {
        tabla.innerHTML = `<tbody><tr><td colspan="100" style="text-align:center;padding:1rem;color:#a0aec0;">No se encontraron resultados</td></tr></tbody>`;
        return;
    }

    const columnas    = Object.keys(filas[0]);
    const encabezados = columnas.map(c => `<th>${c}</th>`).join('');
    const rows = filas.map(fila =>
        `<tr>${columnas.map(c => `<td>${fila[c] ?? ''}</td>`).join('')}</tr>`
    ).join('');

    tabla.innerHTML = `<thead><tr>${encabezados}</tr></thead><tbody>${rows}</tbody>`;
}

// =============================================================
// CONTROLES GRÁFICA
// =============================================================
// IMPORTANTE: Columna X puede ser cualquier tipo (texto, fecha o número).
// Columna Y SOLO puede ser una columna numérica, porque es el eje que
// se grafica como magnitud (altura de barra, posición en línea, etc.)
// El backend ya calcula datos.tipos[col] === 'Numérica' para cada columna.
// =============================================================

function mostrarControlesGrafica(datos) {
    const seccion = document.getElementById('seccionGrafica');
    const selectX = document.getElementById('selectX');
    const selectY = document.getElementById('selectY');
    const selectFiltroX = document.getElementById('selectFiltroX');

    // Columna X: todas las columnas son válidas
    const opcionesX = datos.nombres_columnas.map(c =>
        `<option value="${c}">${c}</option>`
    ).join('');
    selectX.innerHTML = opcionesX;

    // Columna Y: filtrar solo columnas numéricas
    const columnasNumericas = datos.nombres_columnas.filter(
        c => datos.tipos[c] === 'Numérica'
    );

    if (columnasNumericas.length === 0) {
        selectY.innerHTML = `<option value="">No hay columnas numéricas</option>`;
        selectY.disabled = true;
    } else {
        selectY.innerHTML = columnasNumericas.map(c =>
            `<option value="${c}">${c}</option>`
        ).join('');
        selectY.disabled = false;
    }

    // Llenar el filtro de valores según la columna X actual
    actualizarFiltroX(datos, selectX.value);

    // Cada vez que cambie la columna X, recalcular los valores únicos disponibles
    selectX.addEventListener('change', () => {
        actualizarFiltroX(datos, selectX.value);
    });

    seccion.style.display = 'block';
}

// Llena el select "Filtrar valor de X" con los valores únicos
// de la columna X seleccionada (más la opción "Todos")
function actualizarFiltroX(datos, columnaX) {
    const selectFiltroX = document.getElementById('selectFiltroX');
    const valores = datos.datos[columnaX] || [];

    const unicos = [...new Set(valores.map(v => String(v)))].sort();

    const opciones = unicos.map(v =>
        `<option value="${v}">${v}</option>`
    ).join('');

    selectFiltroX.innerHTML = `<option value="">Todos</option>${opciones}`;
}

// =============================================================
// PALETAS DE COLORES
// =============================================================

const paletas = {
    morado:     { fondo: '#667eea', borde: '#764ba2' },
    rojo:       { fondo: '#fc8181', borde: '#e53e3e' },
    verde:      { fondo: '#68d391', borde: '#276749' },
    multicolor: null
};

function obtenerColores(etiquetas, paletaNombre) {
    if (paletaNombre === 'multicolor') {
        return etiquetas.map((_, i) => `hsl(${(i * 47) % 360}, 65%, 60%)`);
    }
    return etiquetas.map(() => paletas[paletaNombre].fondo);
}

function obtenerBordes(etiquetas, paletaNombre) {
    if (paletaNombre === 'multicolor') {
        return etiquetas.map((_, i) => `hsl(${(i * 47) % 360}, 55%, 45%)`);
    }
    return etiquetas.map(() => paletas[paletaNombre].borde);
}

// =============================================================
// CALCULAR MEDIA, MEDIANA, MODA
// =============================================================

function calcularMedia(valores) {
    const suma = valores.reduce((a, b) => a + b, 0);
    return round2(suma / valores.length);
}

function calcularMediana(valores) {
    const sorted = [...valores].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 !== 0
        ? round2(sorted[mid])
        : round2((sorted[mid - 1] + sorted[mid]) / 2);
}

function calcularModa(valores) {
    const freq = {};
    valores.forEach(v => freq[v] = (freq[v] || 0) + 1);
    const max = Math.max(...Object.values(freq));
    const modas = Object.keys(freq).filter(k => freq[k] === max);
    return modas.join(', ');
}

function round2(n) {
    return Math.round(n * 100) / 100;
}

// =============================================================
// GENERAR GRÁFICA
// =============================================================

document.getElementById('btnGraficar').addEventListener('click', generarGrafica);

function generarGrafica() {
    if (!datosGlobales) return;

    const colX        = document.getElementById('selectX').value;
    const colY         = document.getElementById('selectY').value;
    const valorFiltroX = document.getElementById('selectFiltroX').value;
    const tipo         = document.getElementById('selectTipo').value;
    const paleta       = document.getElementById('selectColor').value;
    const datos        = datosGlobales.datos;

    // Validación de seguridad: confirmar que la columna Y sigue siendo numérica
    // (por si el HTML fue manipulado o el select quedó deshabilitado)
    if (!colY || datosGlobales.tipos[colY] !== 'Numérica') {
        alert('La columna Y debe ser una columna numérica para poder graficar.');
        return;
    }

    // Construir los índices de fila que cumplen el filtro de X (o todos si no hay filtro)
    const indices = datos[colX]
        .map((v, i) => ({ v: String(v), i }))
        .filter(item => valorFiltroX === '' || item.v === valorFiltroX)
        .map(item => item.i);

    if (indices.length === 0) {
        alert('No hay datos para ese filtro.');
        return;
    }

    const etiquetas = indices.map(i => String(datos[colX][i]));
    const valores   = indices.map(i => parseFloat(String(datos[colY][i]).replace(',', '.')) || 0);

    const fondos  = obtenerColores(etiquetas, paleta);
    const bordes  = obtenerBordes(etiquetas, paleta);

    if (graficaActual) {
        graficaActual.destroy();
        graficaActual = null;
    }

    const canvas = document.getElementById('miGrafica');
    const ctx    = canvas.getContext('2d');

    const esDispersion = tipo === 'scatter';
    const esPastel     = tipo === 'pie';

    const dataset = esDispersion
        ? {
            label: `${colX} vs ${colY}`,
            data: etiquetas.map((x, i) => ({ x: parseFloat(x) || 0, y: valores[i] })),
            backgroundColor: fondos[0] + '88',
            pointRadius: 6
          }
        : {
            label: colY,
            data: valores,
            backgroundColor: esPastel ? fondos : fondos[0],
            borderColor: esPastel ? bordes : bordes[0],
            borderWidth: 2,
            fill: false,
            tension: 0.3
          };

    // Líneas de media y mediana (solo en bar y line)
    const media   = calcularMedia(valores);
    const mediana = calcularMediana(valores);

    graficaActual = new Chart(ctx, {
        type: tipo,
        data: {
            labels: esDispersion ? undefined : etiquetas,
            datasets: [dataset]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: { position: 'top' },
                title: { display: true, text: `${colY} por ${colX}` }
            }
        }
    });

    // Mostrar tarjetas de estadísticas
    mostrarStatsGrafica(valores);
}

// =============================================================
// MOSTRAR STATS DEBAJO DE LA GRÁFICA
// =============================================================

function mostrarStatsGrafica(valores) {
    const media   = calcularMedia(valores);
    const mediana = calcularMediana(valores);
    const moda    = calcularModa(valores);

    document.getElementById('valorMedia').textContent   = media;
    document.getElementById('valorMediana').textContent = mediana;
    document.getElementById('valorModa').textContent    = moda;
    document.getElementById('statsGrafica').style.display = 'grid';
}

// =============================================================
// EXPORTAR PNG
// =============================================================

document.getElementById('btnExportar').addEventListener('click', () => {
    if (!graficaActual) {
        alert('Primero genera una gráfica');
        return;
    }

    const nombre = prompt('¿Con qué nombre quieres guardar la imagen?', 'grafica');
    if (!nombre) return;

    const canvas = document.getElementById('miGrafica');
    const link   = document.createElement('a');
    link.download = nombre.endsWith('.png') ? nombre : nombre + '.png';
    link.href     = canvas.toDataURL('image/png');
    link.click();
}
);

// =============================================================
// EXPORTAR TABLA A CSV
// =============================================================

document.getElementById('btnExportarCSV').addEventListener('click', () => {
    if (!previewCompleto || previewCompleto.length === 0) {
        alert('No hay datos para exportar');
        return;
    }

    const nombre = prompt('¿Con qué nombre quieres guardar el CSV?', 'datos_exportados');
    if (!nombre) return;

    const columnas = Object.keys(previewCompleto[0]);
    const encabezado = columnas.join(',');
    const filas = previewCompleto.map(fila =>
        columnas.map(c => `"${String(fila[c] ?? '').replace(/"/g, '""')}"`).join(',')
    );

    const csvTexto = [encabezado, ...filas].join('\n');
    const blob = new Blob([csvTexto], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = nombre.endsWith('.csv') ? nombre : nombre + '.csv';
    link.click();
});