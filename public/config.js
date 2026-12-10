/**
 * Configuración de desarrollo.
 *
 * En el contenedor, nginx reemplaza /config.js por un archivo generado con
 * las variables de entorno de Cloud Run. En desarrollo, este archivo deja la
 * configuración vacía para que Vite use los valores de .env.
 */
window.__CHANGING_CONFIG__ = {};
