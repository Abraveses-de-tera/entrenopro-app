# CGM Performance · Cuaderno de Entrenamiento y Panel de Entrenador

Aplicación web progresiva (**PWA**) separada estrictamente por roles (**RBAC**) con **Firebase Authentication** y **Cloud Firestore**, diseñada con enfoque *mobile-first* para el entrenamiento diario en gimnasio y gestión centralizada desde el panel de entrenador.

---

## Arquitectura Separada (Admin / Cliente)

- **App Cliente (`index.html` + `js/client-app.js` + `js/firebase-client.js`)**:
  - Acceso exclusivo para clientes mediante **usuario y contraseña** (sin solicitar correo real).
  - Rutina asignada en tiempo real desde Firestore, cronómetro automático de descanso, teclado numérico táctil de gimnasio, calculadora de discos y gráficas SVG de progreso.
  - Reproductor ligero bajo demanda (*lazy loading* estricto): los vídeos se cargan únicamente al pulsar **"Ver técnica"** usando los enlaces sincronizados desde el Excel maestro del entrenador.
  - Sin código, rutas ni botones de administración o importación en su bundle.

- **Panel Entrenador (`admin.html` + `js/admin-app.js` + `js/firebase-admin.js`)**:
  - Acceso restringido para el entrenador verificado en Firebase (`admins` + `firestore.rules`).
  - Gestión completa de clientes (altas sin cerrar la sesión del entrenador, cambio de contraseña, bajas/reactivación) y asignación de rutinas.
  - Constructor visual de rutinas y lectura local de PDFs con **PDF.js**.
  - Importador idempotente desde un único **Excel maestro** (`.xlsx` / `.csv`) para actualizar ejercicios y enlaces de vídeo sin duplicar ni romper rutinas activas.

---

## Despliegue

Proyecto 100 % estático compatible con **GitHub Pages** y **Firebase Hosting** (`firestore.rules` desplegadas en `cgmapp-1900b`).
