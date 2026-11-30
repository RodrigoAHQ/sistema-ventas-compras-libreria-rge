// Producción: la API publica también el frontend (mismo servidor), por eso basta una ruta relativa.
// Si algún día la API se publica en otro servidor, poner aquí su URL completa, por ejemplo
// 'https://api.libreriarge.pe/api', y agregar el dominio del frontend en Cors:Origenes de la API.
export const environment = {
  production: true,
  apiUrl: '/api',
};
