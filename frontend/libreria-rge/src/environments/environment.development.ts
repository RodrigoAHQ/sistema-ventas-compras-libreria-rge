// En desarrollo, `ng serve` reenvía /api a https://localhost:7080 (ver proxy.conf.json):
// así no hay problemas de CORS ni de certificado en el navegador.
export const environment = {
  production: false,
  apiUrl: '/api',
};
