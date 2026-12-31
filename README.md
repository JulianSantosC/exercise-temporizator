# Entre Series

Temporizador personal para descansar entre series de ejercicio. Empieza un entrenamiento, ingresa cuántas series harás e inicia el temporizador cada vez que termines una serie.

- Duración inicial de 3 minutos, con pausa, reanudación y reinicio.
- Dos avisos con el tono Pulso grave por defecto. En Ajustes puedes elegir otros tonos, repetir el aviso de 1 a 5 veces o cargar un audio de hasta 3 segundos y 10 MB.
- Con 9 series, la página pregunta si terminaste al completar el octavo descanso. También puedes finalizar en cualquier momento.
- El resumen incluye el tiempo total y los intervalos desde cada aviso hasta el siguiente inicio o el fin del entrenamiento. La sesión se cierra al cumplirse una hora desde la última interacción con el entrenamiento.

La sesión, los ajustes y el audio personalizado viven en la memoria de la pestaña. Si recargas o cierras la página se pierden. La cuenta regresiva y el historial usan marcas de tiempo para recuperarse cuando la pestaña queda en segundo plano. Si el sistema suspende la pestaña o restringe el audio, el navegador puede retrasar el aviso hasta que la página vuelva a ejecutarse.

## Desarrollo

Usa Node.js 22.12 o posterior de la rama 22 y npm 10 o superior. Desde la raíz:

```sh
npm ci
npm run dev:web
```

La web está en http://localhost:3000. Para iniciar la API por separado, ejecuta `npm run dev:api` y comprueba http://localhost:3001/health. `npm run build` compila ambas aplicaciones.

| Carpeta | Responsabilidad |
| --- | --- |
| `app/web/src/app` | Entrada de Next.js y estilos. |
| `app/web/src/features/workout` | Estado del entrenamiento, temporizador, avisos y resumen. |
| `app/backend/src/modules/health/transport/http/controllers` | Endpoint de salud del servicio NestJS. |

El temporizador y el historial funcionan en el navegador aunque la API esté suspendida. El backend queda como base para futuras operaciones de servidor. En esta versión el endpoint de salud es su único módulo y la aplicación funciona sin Neon, Kysely ni capas de persistencia.

## Despliegue

- **Vercel.** Importa el repositorio, elige Next.js y configura `app/web` como directorio raíz. Conserva los comandos de instalación y compilación detectados por Vercel para npm Workspaces. [Monorepos en Vercel](https://vercel.com/docs/monorepos)
- **Render.** Crea un Web Service de Node con la raíz del repositorio. Usa `npm ci --include=dev && npm run build -w @entre-series/backend` como comando de compilación, `npm run start:api` como comando de arranque y `/health` como ruta de salud. Nest escucha el puerto de la variable `PORT`. [Monorepos en Render](https://render.com/docs/monorepo-support)
