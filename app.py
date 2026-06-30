# =============================================================
# app.py - Servidor Flask principal
# =============================================================

from flask import Flask, request, jsonify, render_template
from analizador import analizar_csv
import os

app = Flask(__name__)

# Almacenamiento temporal en memoria
datos_globales = {}

# -------------------------------------------------------------
# Ruta principal
# -------------------------------------------------------------
@app.route('/')
def index():
    return render_template('index.html')

# -------------------------------------------------------------
# POST /upload - Recibe y analiza el CSV
# -------------------------------------------------------------
@app.route('/upload', methods=['POST'])
def upload():
    if 'archivo' not in request.files:
        return jsonify({'error': 'No se envió ningún archivo'}), 400

    archivo = request.files['archivo']

    if archivo.filename == '':
        return jsonify({'error': 'Nombre de archivo vacío'}), 400

    try:
        contenido = archivo.read()
        resultado = analizar_csv(contenido)
        datos_globales['resultado'] = resultado
        return jsonify(resultado)
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

# -------------------------------------------------------------
# GET /data - Devuelve datos procesados
# -------------------------------------------------------------
@app.route('/data', methods=['GET'])
def get_data():
    if 'resultado' not in datos_globales:
        return jsonify({'error': 'No hay datos cargados'}), 404
    return jsonify(datos_globales['resultado'])

# -------------------------------------------------------------
# Iniciar servidor
# -------------------------------------------------------------
if __name__ == '__main__':
    app.run(debug=True, port=5000)