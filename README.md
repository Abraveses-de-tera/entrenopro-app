# EntrenoPro · Tracker Universal de Gimnasio (Multi-Usuario)

Aplicación web progresiva (**PWA**) estática, sin servidores ni dependencias pesadas, inspirada en los proyectos de entrenamiento con más estrellas de GitHub (**openGym**, **Workout.cool** y **wger**) y evolucionada desde la base tecnológica de *cgm-workout-app*.

Diseñada desde cero para **cualquier usuario, atleta o entrenador**, sin atarse a una rutina fija determinada.

---

## Características Principales

### 1. Arquitectura Multi-Usuario Real (`js/storage.js`)
- Perfiles ilimitados en un mismo dispositivo (**Mi Perfil**, clientes, atletas o rutinas separadas).
- Aislamiento total de datos por usuario: rutinas, historial de sesiones, récords personales (**PRs**), peso corporal, notas de ajuste de máquinas y ejercicios propios.
- Exportación e importación individual por perfil (`.json`) o copia de seguridad global de todos los perfiles.

### 2. Libertad Total de Rutinas (`js/app.js`)
- **Sesión Libre (Entrenamiento Vacío)**: Empieza a entrenar al instante sin rutina previa y añade ejercicios sobre la marcha.
- **Constructor Visual de Rutinas**: Crea o edita rutinas con cualquier número de días (1, 2, 3, 4, 5, 6+), configura series, repeticiones objetivo y descanso por ejercicio.
- **Importador Tolerante desde PDF (`js/pdf-parser.js`)**: Procesa rutinas en PDF 100% en el navegador usando `PDF.js` local y las abre en el editor para revisar y asociar vídeos automáticamente.
- **Plantillas Base Editables (`js/ejercicios-db.js`)**: *Torso / Pierna (4 días)*, *Empuje / Tirón / Pierna — PPL (3 días)* y *Full Body (3 días)*.
- **Enlace Mágico (`#r=...`)**: Comparte cualquier rutina limpia por WhatsApp o enlace para que otro usuario la importe en su propio perfil en 1 toque, sin compartir tu historial ni tus marcas.

### 3. Experiencia en Sala de Gimnasio
- **Smart Gym Keypad**: Teclado táctil gigante con botones rápidos (`-10`, `-5`, `-2.5`, `+1`, `+2.5`, `+5`, `+10` kg) y presets de repeticiones.
- **Categorías de Serie**: Normal, **Calentamiento** (excluido del tonelaje efectivo), **Serie Pesada (Top Set)**, **Descarga (−20 %)**, **Descendente** y **Al Fallo**.
- **Autocompletado de Cargas Previas**: Recupera automáticamente la última marca que hizo ese perfil en cada ejercicio.
- **Vídeos en Bucle para Móvil**: Catálogo de **103 ejercicios** con guías en vídeo reproducidas en bucle sin barras ni botones intrusivos sobre el ejercicio, más opción de añadir tus propios ejercicios con enlaces de YouTube o Google Drive.
- **Cronómetro Acústico y Háptico**: Cuenta atrás con aviso sonoro en los últimos 3 segundos y campana de fin de descanso mediante *Web Audio API* (100% offline).

### 4. Analíticas y Utilidades (`js/charts.js`)
- **Series Efectivas Semanales por Grupo Muscular** (Pecho, Espalda, Pierna, Hombro, Bíceps, Tríceps, Abdomen).
- **Gráficas SVG de Progresión 1RM** por ejercicio y evolución de **Peso Corporal**.
- **Utilidades rápidas**: Calculadora visual de discos para barra (20, 15, 10 kg o sin barra), Calculadora 1RM con tabla de porcentajes y Calculadora de Serie Descarga (−20 %).

---

## Despliegue en GitHub Pages
Este proyecto es 100 % estático y compatible con GitHub Pages:
1. Sube todo el contenido de la carpeta a un repositorio nuevo de GitHub.
2. En **Settings → Pages**, selecciona la rama `main` y la carpeta raíz (`/root`).
3. La aplicación quedará publicada lista para instalarse como **PWA** en Android e iOS.
