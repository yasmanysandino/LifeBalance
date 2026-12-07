# LifeBalance · Meta Semanal
Proyecto React 18 + TypeScript + Vite, interfaz móvil inspirada en el mockup aprobado.

## StackBlitz
1. Descomprime el ZIP. Abre https://stackblitz.com/ y crea un proyecto Vite + React + TypeScript.
2. Sustituye sus archivos por los de esta carpeta, conservando las rutas `src/` y `public/`. También puedes importar un repositorio GitHub con estos archivos.
3. En la terminal: `npm install` y `npm run dev`. Para compilar: `npm run build`.
4. Abre el preview en una pestaña nueva y usa las herramientas de dispositivo móvil del navegador.

## Uso
- Inicio: meta, anillo (toca para alternar fijo previsto / neto real), tarifas, plan y total.
- Meta: cambia objetivos y tarifas.
- Plan: edita actividades por semana; optimización sin madrugadas laborales, priorizando domingo libre.
- Ingresos: registra movimientos reales incluyendo trabajo fijo y gastos. No se contabiliza automáticamente como ingreso real lo planificado.
- Progreso: resumen neto semanal, mes del lunes seleccionado y balance personal.
- Menú: configuración y exportación JSON.

El plan inicial usa 5 Walmart, 4 Amazon tarde entre semana y doble bloque sábado: $600 delivery + $900 fijo. Miércoles por la tarde libre. La maqueta original mostraba 5 tardes por error (serían $1,575 en total).

Datos en localStorage, por navegador y origen. Sin Supabase ni autenticación todavía. Manifest e iconos incluidos para instalación cuando se publique; no incluye funcionamiento offline garantizado. No publicar datos sensibles. Las tarifas son estimaciones, no reservas reales. La optimización no valida duración de bloques ni horas de sueño. Para Vercel usar preset Vite, comando `npm run build`, salida `dist`.
