# IdeaLab · MCP del dashboard

Conector remoto para Claude (escritorio, web, celular y tareas programadas) que lee el dashboard
«Rentabilidad Meta Ads» y deja informes en **Analítica**.

## Herramientas
- `ventas_excel` — ventas del libro VEN 2026 por producto, país y día (sin teléfonos).
- `leer_informes` — últimos informes de Luis (Excel), Paula (Vexxa) o José (Espi).
- `publicar_informe` — deja un informe en la pestaña del agente.
- `tareas_equipo` — tareas compartidas del equipo.

No puede apagar anuncios, cambiar presupuestos ni tocar gastos: el servidor solo le deja esas cuatro cosas.

## Puesta en marcha
1. En Vercel: importar el repo `davidguinan/idealab` con **Root Directory = `mcp`**.
2. Variable de entorno `IDEALAB_MCP_CLAVE` = la clave que muestra la función `configurarMcp`
   del Apps Script «IdeaLab servidor» (también está en Propiedades del script → MCP_CLAVE). Volver a desplegar.
3. En Claude → Configuración → Conectores → Agregar conector personalizado:
   `https://<proyecto>.vercel.app/api/mcp?k=<la misma clave>`
