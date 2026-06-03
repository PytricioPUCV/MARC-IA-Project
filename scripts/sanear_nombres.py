import os
import unicodedata

def normalizar_nombre(nombre):
    """Elimina tildes y caracteres especiales, dejando solo ASCII seguro."""
    nombre_limpio = unicodedata.normalize('NFKD', nombre).encode('ASCII', 'ignore').decode('ASCII')
    return nombre_limpio

def sanear_directorio(directorio_raiz):
    archivos_modificados = 0
    carpetas_modificadas = 0
    
    # Recorrer de abajo hacia arriba (bottom-up) para renombrar archivos antes que las carpetas
    # que los contienen, evitando que las rutas se rompan.
    for root, dirs, files in os.walk(directorio_raiz, topdown=False):
        for name in files:
            nuevo_nombre = normalizar_nombre(name)
            if nuevo_nombre != name:
                ruta_vieja = os.path.join(root, name)
                ruta_nueva = os.path.join(root, nuevo_nombre)
                os.rename(ruta_vieja, ruta_nueva)
                archivos_modificados += 1
                
        for name in dirs:
            nuevo_nombre = normalizar_nombre(name)
            if nuevo_nombre != name:
                ruta_vieja = os.path.join(root, name)
                ruta_nueva = os.path.join(root, nuevo_nombre)
                os.rename(ruta_vieja, ruta_nueva)
                carpetas_modificadas += 1

    print(f"\n[OK] Saneamiento completado.")
    print(f"- Archivos renombrados: {archivos_modificados}")
    print(f"- Carpetas renombradas: {carpetas_modificadas}")

if __name__ == "__main__":
    sanear_directorio("documentos")
