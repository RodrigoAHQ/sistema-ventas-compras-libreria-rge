/* =====================================================================
   Librería Bazar RGE - Generador de datos de prueba (seed)
   Genera seed_libreria_rge.sql de forma DETERMINISTA (semilla fija):
   cada ejecución produce exactamente el mismo archivo.

   Uso (desde esta carpeta):   node generar_seed.js
   Requisitos: Node.js 18+ (sin dependencias externas).

   Reglas que respeta (ver CATALOGO_SEED.md):
   - Ventas: total entre S/ 10.00 y S/ 50.00, de 1 a 5 líneas, precio de venta vigente.
   - Compras: total entre S/ 150.00 y S/ 350.00, de 2 a 6 líneas, cantidades mayoristas al precio de compra.
   - Stock inicial 0; los eventos se procesan en orden cronológico y el stock nunca baja de 0.
   - Correlativos consecutivos por tipo y serie (ventas y compras independientes).
   - Precios con IGV incluido: IGV = Total - ROUND(Total / 1.18, 2); Subtotal = Total - IGV.
   ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------------- utilidades
function mulberry32(semilla) {
  return function () {
    semilla |= 0; semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261125);
const entero = (min, max) => min + Math.floor(rnd() * (max - min + 1));
const elegir = (lista) => lista[Math.floor(rnd() * lista.length)];
const ponderado = (pares) => { // [[valor, peso], ...]
  const total = pares.reduce((s, p) => s + p[1], 0);
  let r = rnd() * total;
  for (const [v, w] of pares) { if ((r -= w) < 0) return v; }
  return pares[pares.length - 1][0];
};
const barajar = (lista) => {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const cent = (x) => Math.round(x * 100); // trabajar en céntimos evita errores de redondeo
const soles = (c) => (c / 100).toFixed(2);
const q = (s) => (s === null || s === undefined ? 'NULL' : `N'${String(s).replace(/'/g, "''")}'`);
const pad = (n, w) => String(n).padStart(w, '0');
const fechaSql = (d) => `'${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)} ${pad(d.getHours(), 2)}:${pad(d.getMinutes(), 2)}:00'`;

function igvDe(totalCent) { // precios con IGV incluido
  const base = Math.round(totalCent / 1.18);
  return { subtotal: base, igv: totalCent - base };
}

function rucConDigito(base10) { // dígito verificador módulo 11 (igual que la API)
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((s, p, i) => s + p * Number(base10[i]), 0);
  let d = 11 - (suma % 11);
  if (d === 10) d = 0;
  if (d === 11) d = 1;
  return base10 + d;
}

// ---------------------------------------------------------------- catálogo
const usuarios = [
  { id: 1, usuario: 'admin', nombre: 'Rosa Elena Quispe Mendoza', rol: 'Administrador', clave: 'Admin#2026', variableHash: 'RGE_SEED_ADMIN_HASH' },
  { id: 2, usuario: 'cvasquez', nombre: 'Carlos Alberto Vásquez Ruiz', rol: 'Vendedor', clave: 'Vendedor#2026', variableHash: 'RGE_SEED_CVASQUEZ_HASH' },
  { id: 3, usuario: 'lparedes', nombre: 'Lucía Milagros Paredes Rojas', rol: 'Vendedor', clave: 'Vendedor#2026', variableHash: 'RGE_SEED_LPAREDES_HASH' },
  { id: 4, usuario: 'jhuaman', nombre: 'Jorge Luis Huamán Castillo', rol: 'Compras', clave: 'Almacen#2026', variableHash: 'RGE_SEED_JHUAMAN_HASH' },
];

const categorias = [
  ['Cuadernos', ['Cuadriculados', 'Rayados', 'Dibujo y blocks']],
  ['Lápices y colores', ['Lápices', 'Colores', 'Crayones', 'Plumones']],
  ['Escritura', ['Lapiceros', 'Borradores y tajadores', 'Correctores', 'Reglas y escuadras']],
  ['Papelería', ['Papel bond', 'Cartulinas y papeles de color', 'Sobres']],
  ['Arte y manualidades', ['Témperas', 'Pegamentos', 'Plastilinas', 'Tijeras']],
  ['Organización y archivo', ['Folders', 'Archivadores', 'Clips y grapas']],
  ['Forros y protección', ['Forros', 'Micas', 'Etiquetas']],
  ['Libros', ['Preuniversitarios', 'Plan lector', 'Literatura peruana']],
  ['Servicios', ['Fotocopias', 'Impresiones', 'Anillados']],
];

const marcas = ['Standford', 'Layconsa', 'Justus', 'Artesco', 'Tai Loy', 'Vinifan', 'Editorial San Marcos',
  'Editorial Lumbreras', 'Ediciones Rubiños', 'Editorial Coveñas', 'Corefo', 'PEISA', 'Fondo Editorial PUCP', 'Librería Bazar RGE'];

const unidades = [['Unidad', 'UND'], ['Paquete', 'PAQ'], ['Caja', 'CJA'], ['Docena', 'DOC'], ['Resma', 'RSM'],
  ['Ciento', 'CTO'], ['Servicio', 'SERV'], ['Rollo', 'RLL'], ['Pliego', 'PLG'], ['Juego', 'JGO']];

const formasPago = ['Efectivo', 'Yape', 'Plin', 'Tarjeta de débito/crédito', 'Transferencia bancaria'];

// [sku, nombre, marca, categoría, subcategoría, unidad, compra, venta, vence, atributos, descripción]
const P = [
  ['LIB-0001', 'Cuaderno cuadriculado A4 100 hojas', 'Standford', 'Cuadernos', 'Cuadriculados', 'UND', 4.90, 6.90, null, { 'Tamaño': 'A4' }, 'Cuaderno escolar espiralado, hojas cuadriculadas de 5 mm.'],
  ['LIB-0002', 'Cuaderno rayado A4 100 hojas', 'Standford', 'Cuadernos', 'Rayados', 'UND', 4.90, 6.90, null, { 'Tamaño': 'A4' }, 'Cuaderno escolar espiralado, hojas rayadas.'],
  ['LIB-0003', 'Cuaderno cuadriculado A4 80 hojas', 'Layconsa', 'Cuadernos', 'Cuadriculados', 'UND', 3.80, 5.50, null, { 'Tamaño': 'A4' }, 'Cuaderno engrapado de 80 hojas cuadriculadas.'],
  ['LIB-0004', 'Cuaderno rayado A5 50 hojas', 'Layconsa', 'Cuadernos', 'Rayados', 'UND', 1.90, 2.80, null, { 'Tamaño': 'A5' }, 'Cuaderno pequeño de 50 hojas rayadas.'],
  ['LIB-0005', 'Cuaderno cuadriculado A4 100 hojas tapa dura', 'Justus', 'Cuadernos', 'Cuadriculados', 'UND', 6.20, 8.90, null, { 'Tamaño': 'A4' }, 'Cuaderno cosido con tapa dura.'],
  ['LIB-0006', 'Cuaderno de dibujo A4 20 hojas', 'Justus', 'Cuadernos', 'Dibujo y blocks', 'UND', 3.10, 4.50, null, { 'Tamaño': 'A4' }, 'Hojas blancas gruesas para dibujo.'],
  ['LIB-0007', 'Block de cartulina canson A4 20 hojas', 'Layconsa', 'Cuadernos', 'Dibujo y blocks', 'UND', 4.20, 5.90, null, { 'Tamaño': 'A4' }, 'Block de cartulina canson para trabajos de arte.'],
  ['LIB-0008', 'Lápiz grafito 2B', 'Artesco', 'Lápices y colores', 'Lápices', 'UND', 0.60, 0.90, null, {}, 'Lápiz de grafito 2B para escritura y dibujo.'],
  ['LIB-0009', 'Lápices grafito HB caja x12', 'Artesco', 'Lápices y colores', 'Lápices', 'CJA', 6.00, 8.50, null, {}, 'Caja de 12 lápices HB.'],
  ['LIB-0010', 'Colores largos x12', 'Artesco', 'Lápices y colores', 'Colores', 'CJA', 6.40, 8.90, null, { 'Color': 'Surtido', 'Tamaño': 'Largo' }, 'Caja de 12 colores largos.'],
  ['LIB-0011', 'Colores largos x24', 'Artesco', 'Lápices y colores', 'Colores', 'CJA', 11.80, 16.50, null, { 'Color': 'Surtido', 'Tamaño': 'Largo' }, 'Caja de 24 colores largos.'],
  ['LIB-0012', 'Crayones gruesos x12', 'Artesco', 'Lápices y colores', 'Crayones', 'CJA', 3.20, 4.60, null, { 'Color': 'Surtido' }, 'Crayones gruesos para nivel inicial.'],
  ['LIB-0013', 'Plumones gruesos x12', 'Artesco', 'Lápices y colores', 'Plumones', 'CJA', 7.00, 9.90, null, { 'Color': 'Surtido' }, 'Plumones de punta gruesa, tinta al agua.'],
  ['LIB-0014', 'Plumón para pizarra acrílica azul', 'Artesco', 'Lápices y colores', 'Plumones', 'UND', 1.80, 2.60, null, { 'Color': 'Azul' }, 'Plumón recargable para pizarra acrílica.'],
  ['LIB-0015', 'Lapicero tinta seca azul', 'Artesco', 'Escritura', 'Lapiceros', 'UND', 0.65, 1.00, null, { 'Color': 'Azul' }, 'Lapicero de punta fina.'],
  ['LIB-0016', 'Lapicero tinta seca negro', 'Artesco', 'Escritura', 'Lapiceros', 'UND', 0.65, 1.00, null, { 'Color': 'Negro' }, 'Lapicero de punta fina.'],
  ['LIB-0017', 'Lapicero tinta seca rojo', 'Artesco', 'Escritura', 'Lapiceros', 'UND', 0.65, 1.00, null, { 'Color': 'Rojo' }, 'Lapicero de punta fina.'],
  ['LIB-0018', 'Borrador blanco grande', 'Artesco', 'Escritura', 'Borradores y tajadores', 'UND', 0.55, 0.80, null, {}, 'Borrador blanco que no mancha.'],
  ['LIB-0019', 'Tajador con depósito', 'Artesco', 'Escritura', 'Borradores y tajadores', 'UND', 1.00, 1.50, null, {}, 'Tajador plástico con depósito.'],
  ['LIB-0020', 'Corrector líquido tipo lapicero', 'Artesco', 'Escritura', 'Correctores', 'UND', 1.90, 2.90, null, {}, 'Corrector de punta metálica.'],
  ['LIB-0021', 'Regla de plástico 30 cm', 'Artesco', 'Escritura', 'Reglas y escuadras', 'UND', 1.00, 1.50, null, { 'Tamaño': '30 cm' }, 'Regla transparente graduada.'],
  ['LIB-0022', 'Juego de escuadras 3 piezas', 'Artesco', 'Escritura', 'Reglas y escuadras', 'JGO', 2.60, 3.90, null, { 'Material': 'Plástico' }, 'Escuadra 45°, escuadra 60° y transportador.'],
  ['LIB-0023', 'Papel bond A4 75 g resma 500 hojas', 'Tai Loy', 'Papelería', 'Papel bond', 'RSM', 17.50, 22.90, null, { 'Tamaño': 'A4', 'Material': '75 g' }, 'Resma de papel bond blanco.'],
  ['LIB-0024', 'Papel bond A4 80 g paquete 100 hojas', 'Tai Loy', 'Papelería', 'Papel bond', 'PAQ', 4.20, 5.80, null, { 'Tamaño': 'A4', 'Material': '80 g' }, 'Paquete de 100 hojas bond.'],
  ['LIB-0025', 'Cartulina escolar 50 x 65 cm', 'Tai Loy', 'Papelería', 'Cartulinas y papeles de color', 'PLG', 0.55, 0.80, null, { 'Color': 'Surtido' }, 'Pliego de cartulina de colores.'],
  ['LIB-0026', 'Papel lustre paquete x10', 'Tai Loy', 'Papelería', 'Cartulinas y papeles de color', 'PAQ', 1.60, 2.50, null, { 'Color': 'Surtido' }, 'Paquete de 10 pliegos de papel lustre.'],
  ['LIB-0027', 'Sobre manila A4', 'Tai Loy', 'Papelería', 'Sobres', 'UND', 0.35, 0.50, null, { 'Tamaño': 'A4' }, 'Sobre manila tamaño A4.'],
  ['LIB-0028', 'Témperas x7 colores 15 ml', 'Artesco', 'Arte y manualidades', 'Témperas', 'CJA', 4.40, 6.50, '2028-03-31', { 'Color': 'Surtido' }, 'Set de 7 témperas escolares.'],
  ['LIB-0029', 'Témpera blanca 250 ml', 'Artesco', 'Arte y manualidades', 'Témperas', 'UND', 3.30, 4.90, '2027-12-31', { 'Color': 'Blanco' }, 'Témpera escolar en frasco.'],
  ['LIB-0030', 'Goma escolar 250 g', 'Artesco', 'Arte y manualidades', 'Pegamentos', 'UND', 3.20, 4.80, '2027-09-30', {}, 'Goma blanca escolar.'],
  ['LIB-0031', 'Silicona líquida 100 ml', 'Artesco', 'Arte y manualidades', 'Pegamentos', 'UND', 2.50, 3.60, '2027-06-30', {}, 'Silicona líquida transparente.'],
  ['LIB-0032', 'Plastilina x12 barras', 'Artesco', 'Arte y manualidades', 'Plastilinas', 'CJA', 2.30, 3.50, '2028-01-31', { 'Color': 'Surtido' }, 'Caja de 12 barras de plastilina.'],
  ['LIB-0033', 'Tijera escolar punta roma', 'Artesco', 'Arte y manualidades', 'Tijeras', 'UND', 2.60, 3.90, null, { 'Material': 'Acero y plástico' }, 'Tijera escolar segura.'],
  ['LIB-0034', 'Folder manila A4', 'Tai Loy', 'Organización y archivo', 'Folders', 'UND', 0.40, 0.60, null, { 'Tamaño': 'A4' }, 'Folder de cartulina manila.'],
  ['LIB-0035', 'Folder plástico con fastener A4', 'Vinifan', 'Organización y archivo', 'Folders', 'UND', 0.90, 1.40, null, { 'Color': 'Azul', 'Material': 'Plástico' }, 'Folder plástico con fastener metálico.'],
  ['LIB-0036', 'Archivador de palanca lomo ancho A4', 'Standford', 'Organización y archivo', 'Archivadores', 'UND', 5.80, 8.20, null, { 'Tamaño': 'A4' }, 'Archivador de cartón con palanca.'],
  ['LIB-0037', 'Clips metálicos N.° 2 caja x100', 'Tai Loy', 'Organización y archivo', 'Clips y grapas', 'CJA', 1.40, 2.20, null, {}, 'Caja de 100 clips.'],
  ['LIB-0038', 'Grapas 26/6 caja x1000', 'Tai Loy', 'Organización y archivo', 'Clips y grapas', 'CJA', 2.10, 3.20, null, {}, 'Caja de 1000 grapas.'],
  ['LIB-0039', 'Forro de plástico rollo 2 m', 'Vinifan', 'Forros y protección', 'Forros', 'RLL', 2.40, 3.50, null, { 'Material': 'Vinilo' }, 'Rollo de forro transparente.'],
  ['LIB-0040', 'Forros para cuaderno A4 paquete x10', 'Vinifan', 'Forros y protección', 'Forros', 'PAQ', 3.50, 5.20, null, { 'Tamaño': 'A4', 'Material': 'Vinilo' }, 'Forros listos para cuaderno A4.'],
  ['LIB-0041', 'Micas A4 paquete x10', 'Vinifan', 'Forros y protección', 'Micas', 'PAQ', 3.00, 4.50, null, { 'Tamaño': 'A4' }, 'Micas transparentes para documentos.'],
  ['LIB-0042', 'Etiquetas escolares x24', 'Vinifan', 'Forros y protección', 'Etiquetas', 'PAQ', 1.40, 2.20, null, {}, 'Etiquetas adhesivas para cuadernos.'],
  ['LIB-0043', 'Razonamiento Matemático – preuniversitario', 'Editorial San Marcos', 'Libros', 'Preuniversitarios', 'UND', 26.00, 35.00, null, { 'Autor': 'Equipo académico', 'Editorial': 'San Marcos', 'Edición': '2026' }, 'Teoría y problemas resueltos.'],
  ['LIB-0044', 'Aritmética – teoría y práctica', 'Editorial Lumbreras', 'Libros', 'Preuniversitarios', 'UND', 29.00, 38.00, null, { 'Autor': 'Equipo académico', 'Editorial': 'Lumbreras', 'Edición': '2026' }, 'Libro preuniversitario de aritmética.'],
  ['LIB-0045', 'Compendio de Álgebra', 'Ediciones Rubiños', 'Libros', 'Preuniversitarios', 'UND', 22.00, 29.90, null, { 'Autor': 'Equipo académico', 'Editorial': 'Rubiños', 'Edición': '2025' }, 'Compendio de álgebra con ejercicios.'],
  ['LIB-0046', 'Comprensión lectora 3.er grado', 'Editorial Coveñas', 'Libros', 'Plan lector', 'UND', 13.50, 18.90, null, { 'Editorial': 'Coveñas', 'Edición': '2026' }, 'Cuaderno de comprensión lectora para primaria.'],
  ['LIB-0047', 'Plan lector: Cuentos peruanos', 'Corefo', 'Libros', 'Plan lector', 'UND', 16.00, 22.50, null, { 'Editorial': 'Corefo', 'Edición': '2026' }, 'Selección de cuentos para plan lector.'],
  ['LIB-0048', 'Tradiciones peruanas (selección)', 'PEISA', 'Libros', 'Literatura peruana', 'UND', 15.90, 21.90, null, { 'Autor': 'Ricardo Palma', 'Editorial': 'PEISA' }, 'Selección de tradiciones de Ricardo Palma.'],
  ['LIB-0049', 'Antología de poesía peruana', 'Fondo Editorial PUCP', 'Libros', 'Literatura peruana', 'UND', 17.50, 23.90, null, { 'Editorial': 'Fondo Editorial PUCP' }, 'Antología de poetas peruanos.'],
  ['SRV-0001', 'Fotocopia B/N A4 (10 hojas)', 'Librería Bazar RGE', 'Servicios', 'Fotocopias', 'SERV', 0.65, 1.00, null, {}, 'Servicio de fotocopiado blanco y negro, por bloque de 10 hojas.'],
  ['SRV-0002', 'Impresión a color A4', 'Librería Bazar RGE', 'Servicios', 'Impresiones', 'SERV', 0.65, 1.00, null, {}, 'Impresión láser a color por hoja.'],
  ['SRV-0003', 'Anillado hasta 100 hojas', 'Librería Bazar RGE', 'Servicios', 'Anillados', 'SERV', 2.40, 3.50, null, {}, 'Anillado con tapa transparente.'],
];

// Ids de catálogo
const subcats = [];
categorias.forEach(([cat, subs], i) => subs.forEach((s) => subcats.push({ id: subcats.length + 1, idCategoria: i + 1, cat, nombre: s })));
const idCat = (n) => categorias.findIndex((c) => c[0] === n) + 1;
const idSub = (c, s) => subcats.find((x) => x.cat === c && x.nombre === s).id;
const idMarca = (n) => marcas.indexOf(n) + 1;
const idUnidad = (a) => unidades.findIndex((u) => u[1] === a) + 1;

const productos = P.map((p, i) => ({
  id: i + 1, codigo: p[0], nombre: p[1], idMarca: idMarca(p[2]), idCategoria: idCat(p[3]), idSubcategoria: idSub(p[3], p[4]),
  idUnidad: idUnidad(p[5]), compra: cent(p[6]), venta: cent(p[7]), vence: p[8], atributos: p[9], descripcion: p[10],
  servicio: p[0].startsWith('SRV'), libro: p[3] === 'Libros', stock: 0, stockMinimo: 0,
}));
const fisicos = productos.filter((p) => !p.servicio);

// Clientes (DATOS FICTICIOS)
const personas = ['María Fernanda Quispe Huamán', 'José Antonio Rodríguez Salazar', 'Ana Lucía Gutiérrez Vega', 'Luis Miguel Chávez Torres',
  'Carmen Rosa Flores Díaz', 'Pedro Pablo Sánchez Ramos', 'Karina Isabel Mendoza León', 'Jorge Enrique Castillo Rivera',
  'Sofía Alejandra Ruiz Pérez', 'Miguel Ángel Vargas Cruz'];
const empresas = [
  ['20', 'Inversiones Educativas Norte Andino S.A.C.', 'Av. América Sur 1250, Trujillo'],
  ['20', 'Academia Preuniversitaria Ciencia Total E.I.R.L.', 'Jr. Pizarro 845, Trujillo'],
  ['20', 'Servicios Gráficos Chimú S.R.L.', 'Av. España 2130, Trujillo'],
  ['20', 'Corporación Escolar La Esperanza S.A.C.', 'Av. Larco 1580, Víctor Larco Herrera'],
  ['20', 'Distribuciones y Oficinas Moche E.I.R.L.', 'Calle Los Pinos 320, La Esperanza'],
  ['10', 'Tello Ramírez Rosa Amelia', 'Mz. B Lt. 12, Urb. El Golf, Trujillo'], // persona natural con negocio
];
const clientes = [];
personas.forEach((n, i) => clientes.push({
  id: clientes.length + 1, tipo: 'DNI', doc: String(entero(40000000, 79999999)), nombre: n,
  direccion: i % 3 === 0 ? `Calle ${elegir(['Bolívar', 'Ayacucho', 'Grau', 'Independencia', 'Orbegoso'])} ${entero(100, 999)}, Trujillo` : null,
  telefono: i % 2 === 0 ? `9${entero(10000000, 99999999)}` : null,
}));
empresas.forEach(([pref, n, dir]) => clientes.push({
  id: clientes.length + 1, tipo: 'RUC', doc: rucConDigito(pref + String(entero(10000000, 99999999))), nombre: n, direccion: dir,
  telefono: `044-${entero(200000, 299999)}`,
}));
const clientesDni = clientes.filter((c) => c.tipo === 'DNI');
const clientesRuc = clientes.filter((c) => c.tipo === 'RUC');

// Proveedores (DATOS FICTICIOS)
const proveedores = [
  ['Distribuidora Escolar del Norte S.A.C.', 'Av. César Vallejo 1420, Trujillo'],
  ['Comercial Útiles Liberteños E.I.R.L.', 'Jr. Bolognesi 556, Trujillo'],
  ['Papelera y Suministros Andinos S.A.C.', 'Av. Argentina 2650, Cercado de Lima'],
  ['Importaciones Arte y Color S.R.L.', 'Jr. Paruro 1140, Cercado de Lima'],
  ['Ediciones y Libros Pacífico S.A.C.', 'Av. Arequipa 3320, Lince, Lima'],
  ['Inversiones Plásticos Escolares E.I.R.L.', 'Calle Las Gardenias 210, El Porvenir'],
].map(([n, d], i) => ({
  id: i + 1, ruc: rucConDigito('20' + String(entero(10000000, 99999999))), razon: n, direccion: d,
  telefono: i < 2 || i === 5 ? `044-${entero(200000, 299999)}` : `01-${entero(4000000, 4999999)}`,
}));
// Qué proveedor suele vender cada producto (por marca/categoría)
function proveedorDe(p) {
  if (p.libro) return 5;
  if (p.idMarca === idMarca('Vinifan')) return 6;
  if (p.idCategoria === idCat('Arte y manualidades') || p.idCategoria === idCat('Lápices y colores')) return 4;
  if (p.idCategoria === idCat('Papelería')) return 3;
  return p.id % 2 === 0 ? 1 : 2; // útiles generales: dos distribuidoras de Trujillo
}

// ---------------------------------------------------------------- calendario
const DIAS = [];
for (let d = new Date(2026, 8, 1); d <= new Date(2026, 10, 24); d.setDate(d.getDate() + 1)) {
  if (d.getDay() !== 0) DIAS.push(new Date(d)); // sin domingos
}
const conHora = (dia, h, m) => { const d = new Date(dia); d.setHours(h, m, 0, 0); return d; };
const horaAzar = (dia, desde = 8, hasta = 19) => conHora(dia, entero(desde, hasta), entero(0, 59));

// ---------------------------------------------------------------- eventos
// Compras: en los primeros días de septiembre se abastece todo el catálogo (se usan los turnos que hagan
// falta; los que sobran se descartan), luego 9 en octubre y 9 en noviembre.
const eventos = [];
const diasMes = (m) => DIAS.filter((d) => d.getMonth() === m);
const sep = diasMes(8), oct = diasMes(9), nov = diasMes(10);
[0, 1, 2, 3, 4].forEach((i) => [[8, 5], [8, 50], [9, 35]].forEach(([h, m]) =>
  eventos.push({ tipo: 'COMPRA', fecha: conHora(sep[i], h, m), inicial: true })));
const repartir = (dias, n) => Array.from({ length: n }, (_, i) => dias[Math.min(dias.length - 1, Math.floor((i + 0.5) * dias.length / n))]);
repartir(oct, 9).forEach((d) => eventos.push({ tipo: 'COMPRA', fecha: horaAzar(d, 8, 11) }));
repartir(nov, 9).forEach((d) => eventos.push({ tipo: 'COMPRA', fecha: horaAzar(d, 8, 11) }));
// Una compra (de octubre) se registra por error y se anula ese mismo día.
const compraAnulada = eventos.filter((e) => e.tipo === 'COMPRA' && e.fecha.getMonth() === 9)[4];
compraAnulada.anulada = true;

// Ventas: 1 a 3 por día hábil (desde el mediodía del primer día, cuando ya hay stock).
DIAS.forEach((d, i) => {
  const n = i === 0 ? 1 : ponderado([[1, 30], [2, 45], [3, 25]]);
  for (let k = 0; k < n; k++) eventos.push({ tipo: 'VENTA', fecha: i === 0 ? conHora(d, 12, 30) : horaAzar(d, 10, 19) });
});
eventos.sort((a, b) => a.fecha - b.fecha || (a.tipo === 'COMPRA' ? -1 : 1));

// ---------------------------------------------------------------- simulación
const CANT_MAYORISTA = [6, 10, 12, 20, 24, 30, 36, 48, 50, 60, 72, 100, 120, 144, 200];
const ventas = [], compras = [];
const correlativo = { 'VENTA-B': 0, 'VENTA-F': 0, 'COMPRA-B': 0, 'COMPRA-F': 0 };
// Compras iniciales agrupadas por proveedor (así cada compra trae productos de un mismo distribuidor).
const pendientesInicio = barajar(fisicos).sort((a, b) => proveedorDe(a) - proveedorDe(b)).map((p) => p.id);

/** Compra con exactamente estos productos (se busca una combinación de cantidades mayoristas en rango). */
function armarCompraFija(ids) {
  for (let intento = 0; intento < 5000; intento++) {
    const lineas = ids.map((id) => {
      const p = productos[id - 1];
      const opciones = CANT_MAYORISTA.filter((c) => c * p.compra <= 35000 && (!p.libro || c <= 12));
      const cant = elegir(opciones);
      return { p, cant, precio: p.compra, sub: cant * p.compra };
    });
    const total = lineas.reduce((s, l) => s + l.sub, 0);
    if (total >= 15000 && total <= 35000) return lineas;
  }
  return null;
}

function armarCompra(prioridad) {
  for (let intento = 0; intento < 5000; intento++) {
    const n = entero(2, 6);
    const ids = [...new Set([...prioridad.slice(0, n), ...barajar(fisicos.map((p) => p.id))])].slice(0, n);
    const lineas = ids.map((id) => {
      const p = productos[id - 1];
      const opciones = CANT_MAYORISTA.filter((c) => c * p.compra <= 35000 && (!p.libro || c <= 12));
      const cant = elegir(opciones.length ? opciones : [6]);
      return { p, cant, precio: p.compra, sub: cant * p.compra };
    });
    const total = lineas.reduce((s, l) => s + l.sub, 0);
    if (total >= 15000 && total <= 35000) return lineas;
  }
  throw new Error('No se pudo armar una compra dentro del rango');
}

function armarVenta() {
  const disponibles = productos.filter((p) => p.servicio || p.stock > 0);
  for (let intento = 0; intento < 5000; intento++) {
    const n = ponderado([[1, 15], [2, 30], [3, 30], [4, 15], [5, 10]]);
    const elegidos = barajar(disponibles).slice(0, n);
    const lineas = elegidos.map((p) => {
      const maxPorStock = p.servicio ? 10 : Math.min(10, p.stock);
      let cant = p.libro ? 1 : ponderado([[1, 30], [2, 25], [3, 15], [4, 10], [5, 8], [6, 4], [8, 4], [10, 4]]);
      cant = Math.min(cant, maxPorStock);
      return { p, cant, precio: p.venta, sub: cant * p.venta };
    });
    const total = lineas.reduce((s, l) => s + l.sub, 0);
    if (total >= 1000 && total <= 5000) return lineas;
  }
  throw new Error('No se pudo armar una venta dentro del rango');
}

for (const ev of eventos) {
  if (ev.tipo === 'COMPRA') {
    let lineas = null;
    if (ev.inicial) {
      if (!pendientesInicio.length) continue; // turno sobrante: no hay compra
      // Hasta 6 productos pendientes (primero los del mismo proveedor); si no entran en el rango, se prueba con menos.
      const prov = proveedorDe(productos[pendientesInicio[0] - 1]);
      const mismos = pendientesInicio.filter((id) => proveedorDe(productos[id - 1]) === prov);
      let ids = [...mismos, ...pendientesInicio.filter((id) => !mismos.includes(id))].slice(0, 6);
      while (!lineas && ids.length >= 1) {
        lineas = armarCompraFija(ids.length === 1 ? [ids[0], ...barajar(fisicos.map((p) => p.id)).filter((x) => x !== ids[0]).slice(0, 1)] : ids);
        if (!lineas) ids = ids.slice(0, -1);
      }
      if (!lineas) throw new Error('No se pudo armar una compra inicial');
      lineas.forEach((l) => { const i = pendientesInicio.indexOf(l.p.id); if (i >= 0) pendientesInicio.splice(i, 1); });
    } else { // reponer lo que tiene menos stock
      lineas = armarCompra(barajar(fisicos.filter((p) => p.stock < 25).map((p) => p.id)).slice(0, 6));
    }
    const tipo = rnd() < 0.7 ? 'F' : 'B';
    const total = lineas.reduce((s, l) => s + l.sub, 0);
    const idProv = proveedorDe(lineas[0].p);
    const c = {
      id: compras.length + 1, tipo, serie: tipo + '001', numero: ++correlativo['COMPRA-' + tipo], fecha: ev.fecha,
      idProveedor: idProv, nroProv: `${tipo === 'F' ? 'F' : 'B'}${pad(entero(1, 9), 3)}-${pad(entero(1000, 99999), 8)}`,
      idFormaPago: formasPago.indexOf(ponderado([['Transferencia bancaria', 60], ['Efectivo', 25], ['Tarjeta de débito/crédito', 15]])) + 1,
      total, ...igvDe(total), lineas, usuario: rnd() < 0.8 ? 4 : 1, anulada: !!ev.anulada,
    };
    if (c.anulada) {
      c.motivo = 'Compra registrada por error: la mercadería no fue recibida.';
      c.fechaAnulacion = new Date(ev.fecha.getTime() + 3 * 3600 * 1000);
      c.usuarioAnulacion = 1;
    } else {
      lineas.forEach((l) => { l.p.stock += l.cant; });
    }
    compras.push(c);
  } else if (ev.tipo === 'VENTA') {
    const lineas = armarVenta();
    const tipo = ventas.length % 5 === 4 ? 'F' : 'B'; // 1 de cada 5 ventas es factura (20 %)
    const total = lineas.reduce((s, l) => s + l.sub, 0);
    const cliente = tipo === 'F' ? elegir(clientesRuc) : (rnd() < 0.4 ? elegir(clientesDni) : null);
    const v = {
      id: ventas.length + 1, tipo, serie: tipo + '001', numero: ++correlativo['VENTA-' + tipo], fecha: ev.fecha,
      idCliente: cliente ? cliente.id : null,
      idFormaPago: formasPago.indexOf(ponderado([['Efectivo', 35], ['Yape', 30], ['Plin', 15], ['Tarjeta de débito/crédito', 12], ['Transferencia bancaria', 8]])) + 1,
      total, ...igvDe(total), lineas, usuario: ponderado([[2, 45], [3, 45], [1, 10]]), anulada: false,
    };
    lineas.forEach((l) => { if (!l.p.servicio) l.p.stock -= l.cant; });
    if (lineas.some((l) => !l.p.servicio && l.p.stock < 0)) throw new Error('Stock negativo');
    ventas.push(v);
  } else if (ev.tipo === 'ANULAR_VENTA') {
    const v = ev.venta;
    v.anulada = true;
    v.fechaAnulacion = ev.fecha;
    v.usuarioAnulacion = 1;
    v.motivo = ev.motivo;
    v.lineas.forEach((l) => { if (!l.p.servicio) l.p.stock += l.cant; });
  }

  // Programar 3 anulaciones de venta (unas horas después) en septiembre, octubre y noviembre.
  if (ev.tipo === 'VENTA') {
    const v = ventas[ventas.length - 1];
    const idsAnular = [12, 60, 110];
    if (idsAnular.includes(v.id)) {
      const motivo = ['Cliente desistió de la compra.', 'Error en la cantidad registrada.', 'Producto devuelto por falla de fábrica.'][idsAnular.indexOf(v.id)];
      const anulacion = { tipo: 'ANULAR_VENTA', fecha: new Date(v.fecha.getTime() + 2 * 3600 * 1000), venta: v, motivo };
      const idx = eventos.findIndex((e) => e.fecha > anulacion.fecha);
      eventos.splice(idx === -1 ? eventos.length : idx, 0, anulacion);
    }
  }
}

// Stock mínimo: valores normales entre 10 y 30; los 3 físicos con menos stock (> 0) quedan bajo su mínimo.
fisicos.forEach((p) => { p.stockMinimo = p.libro ? entero(2, 4) : entero(5, 15); });
fisicos.filter((p) => p.stock > 0).sort((a, b) => a.stock - b.stock).slice(0, 3)
  .forEach((p) => { p.stockMinimo = p.stock + entero(5, 12); });

// ---------------------------------------------------------------- controles internos
const fueraVenta = ventas.filter((v) => v.total < 1000 || v.total > 5000).length;
const fueraCompra = compras.filter((c) => c.total < 15000 || c.total > 35000).length;
if (fueraVenta || fueraCompra) throw new Error(`Fuera de rango: ventas ${fueraVenta}, compras ${fueraCompra}`);
if (fisicos.some((p) => p.stock < 0)) throw new Error('Stock final negativo');
if (pendientesInicio.length) throw new Error('Productos sin compra inicial: ' + pendientesInicio.join(','));
const bajos = fisicos.filter((p) => p.stock < p.stockMinimo).length;
if (bajos < 3) throw new Error('Menos de 3 productos con stock bajo');

// ---------------------------------------------------------------- SQL
const out = [];
const w = (s = '') => out.push(s);
function insertar(tabla, columnas, filas, identidad = true) {
  if (!filas.length) return;
  if (identidad) w(`SET IDENTITY_INSERT ${tabla} ON;`);
  for (let i = 0; i < filas.length; i += 500) {
    w(`INSERT INTO ${tabla} (${columnas.join(', ')}) VALUES`);
    w(filas.slice(i, i + 500).map((f) => `  (${f.join(', ')})`).join(',\n') + ';');
  }
  if (identidad) w(`SET IDENTITY_INSERT ${tabla} OFF;`);
  w();
}

const minV = Math.min(...ventas.map((v) => v.total)), maxV = Math.max(...ventas.map((v) => v.total));
const minC = Math.min(...compras.map((c) => c.total)), maxC = Math.max(...compras.map((c) => c.total));

w(`/* =====================================================================
   Librería Bazar RGE - Datos de prueba (seed)
   ARCHIVO GENERADO por generar_seed.js (semilla fija). No editar a mano:
   modificar el generador y volver a ejecutarlo.

   Requisito: base creada con database/01_esquema.sql.
   Ejecutar con database/Configurar-Semilla.ps1 -Tipo Demo en una base de pruebas.

   ATENCIÓN: reemplaza TODOS los datos de la base. Si ya hay ventas o compras,
   se detiene; para forzarlo cambie @Limpiar a 1.

   Usuarios de prueba: admin, cvasquez, lparedes y jhuaman.
   Cada contraseña se define al cargar los datos.

   Clientes, proveedores, DNI y RUC son FICTICIOS (RUC con dígito verificador
   válido, inventados): no corresponden a personas ni empresas reales.

   Precios con IGV incluido: Total = suma de detalles;
   IGV = Total - ROUND(Total / 1.18, 2); Subtotal = Total - IGV.

   Contenido: ${ventas.length} ventas (${ventas.filter((v) => v.anulada).length} anuladas), ${compras.length} compras (${compras.filter((c) => c.anulada).length} anulada),
   ventas entre S/ ${soles(minV)} y S/ ${soles(maxV)}, compras entre S/ ${soles(minC)} y S/ ${soles(maxC)}.
   ===================================================================== */
USE LibreriaRGE;
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;

${usuarios.map((u) => 'DECLARE @Hash' + u.id + " NVARCHAR(255) = '$(" + u.variableHash + ")';").join('\n')}
IF EXISTS (
    SELECT 1 FROM (VALUES ${usuarios.map((u) => '(@Hash' + u.id + ')').join(', ')}) AS h(Valor)
    WHERE LEN(h.Valor) <> 60 OR h.Valor NOT LIKE '$2[aby]$%'
)
    THROW 50001, 'Se requiere un hash BCrypt para cada usuario de prueba.', 1;

DECLARE @Limpiar BIT = 0;   -- 1 = borrar los datos existentes aunque haya ventas/compras

IF @Limpiar = 0 AND (EXISTS (SELECT 1 FROM Venta) OR EXISTS (SELECT 1 FROM Compra))
BEGIN
    RAISERROR('La base ya tiene ventas o compras. Para reemplazarlas por los datos de prueba, ponga @Limpiar = 1.', 16, 1);
    RETURN;
END

BEGIN TRY
BEGIN TRANSACTION;

-- ---------------------------------------------------------------- limpieza (orden inverso de las FK)
DELETE FROM DetalleVenta;  DELETE FROM Venta;
DELETE FROM DetalleCompra; DELETE FROM Compra;
DELETE FROM ProductoAtributo; DELETE FROM Producto;
DELETE FROM Subcategoria; DELETE FROM Categoria;
DELETE FROM Marca; DELETE FROM UnidadMedida; DELETE FROM FormaPago;
DELETE FROM Cliente; DELETE FROM Proveedor;
DELETE FROM Serie; DELETE FROM Configuracion; DELETE FROM Usuario;
${['DetalleVenta', 'Venta', 'DetalleCompra', 'Compra', 'ProductoAtributo', 'Producto', 'Subcategoria', 'Categoria', 'Marca', 'UnidadMedida', 'FormaPago', 'Cliente', 'Proveedor', 'Serie', 'Usuario']
  .map((t) => `DBCC CHECKIDENT ('${t}', RESEED, 0) WITH NO_INFOMSGS;`).join('\n')}
`);

w('-- ---------------------------------------------------------------- roles y usuarios');
w('-- (no hay tabla de roles: el rol es Usuario.Rol = Administrador | Vendedor | Compras)');
insertar('Usuario', ['IdUsuario', 'NombreUsuario', 'NombreCompleto', 'Clave', 'Rol', 'Activo', 'IntentosFallidos', 'FechaCreacion'],
  usuarios.map((u) => [u.id, q(u.usuario), q(u.nombre), `@Hash${u.id}`, q(u.rol), 1, 0, "'2026-08-25 09:00:00'"]));

w('-- ---------------------------------------------------------------- categorías');
insertar('Categoria', ['IdCategoria', 'Nombre', 'Activo'], categorias.map((c, i) => [i + 1, q(c[0]), 1]));
w('-- ---------------------------------------------------------------- subcategorías');
insertar('Subcategoria', ['IdSubcategoria', 'IdCategoria', 'Nombre', 'Activo'], subcats.map((s) => [s.id, s.idCategoria, q(s.nombre), 1]));
w('-- ---------------------------------------------------------------- marcas (peruanas)');
insertar('Marca', ['IdMarca', 'Nombre', 'Activo'], marcas.map((m, i) => [i + 1, q(m), 1]));
w('-- ---------------------------------------------------------------- unidades de medida');
insertar('UnidadMedida', ['IdUnidad', 'Nombre', 'Abreviatura', 'Activo'], unidades.map((u, i) => [i + 1, q(u[0]), q(u[1]), 1]));

w('-- ---------------------------------------------------------------- productos (stock = resultado final de compras - ventas)');
insertar('Producto', ['IdProducto', 'Codigo', 'Nombre', 'Descripcion', 'PrecioCompra', 'PrecioVenta', 'Stock', 'StockMinimo', 'FechaVencimiento',
  'TipoProducto', 'AfectoIgv', 'IdCategoria', 'IdSubcategoria', 'IdMarca', 'IdUnidad', 'Activo', 'FechaRegistro'],
productos.map((p) => [p.id, q(p.codigo), q(p.nombre), q(p.descripcion), soles(p.compra), soles(p.venta), p.servicio ? 0 : p.stock,
  p.stockMinimo, p.vence ? `'${p.vence}'` : 'NULL', q(p.servicio ? 'SERVICIO' : 'FISICO'), 1, p.idCategoria, p.idSubcategoria,
  p.idMarca, p.idUnidad, 1, "'2026-08-25 10:00:00'"]));

w('-- ---------------------------------------------------------------- atributos');
const atributos = [];
productos.forEach((p) => Object.entries(p.atributos).forEach(([k, v]) => atributos.push([atributos.length + 1, p.id, q(k), q(v)])));
insertar('ProductoAtributo', ['IdProductoAtributo', 'IdProducto', 'Clave', 'Valor'], atributos);

w('-- ---------------------------------------------------------------- formas de pago');
insertar('FormaPago', ['IdFormaPago', 'Descripcion', 'Activo'], formasPago.map((f, i) => [i + 1, q(f), 1]));

w('-- ---------------------------------------------------------------- clientes (FICTICIOS)');
insertar('Cliente', ['IdCliente', 'TipoDocumento', 'NumeroDocumento', 'Nombre', 'Direccion', 'Telefono', 'Activo'],
  clientes.map((c) => [c.id, q(c.tipo), q(c.doc), q(c.nombre), q(c.direccion), q(c.telefono), 1]));

w('-- ---------------------------------------------------------------- proveedores (FICTICIOS)');
insertar('Proveedor', ['IdProveedor', 'Ruc', 'RazonSocial', 'Telefono', 'Direccion', 'Activo'],
  proveedores.map((p) => [p.id, `'${p.ruc}'`, q(p.razon), q(p.telefono), q(p.direccion), 1]));

w('-- ---------------------------------------------------------------- configuración');
insertar('Configuracion', ['Clave', 'Valor'], [
  ["'IGV'", "'18'"], ["'EmpresaNombre'", q('Librería Bazar RGE')], ["'EmpresaRuc'", `'${rucConDigito('2060' + '1234567'.slice(0, 6))}'`],
  ["'EmpresaDireccion'", q('Av. España 1234, Trujillo, La Libertad')], ["'EmpresaTelefono'", q('044-245678')],
], false);

w('-- ---------------------------------------------------------------- series (último correlativo = último emitido)');
insertar('Serie', ['IdSerie', 'Ambito', 'TipoComprobante', 'Serie', 'UltimoNumero', 'Activo'], [
  [1, "'VENTA'", "'B'", "'B001'", correlativo['VENTA-B'], 1],
  [2, "'VENTA'", "'F'", "'F001'", correlativo['VENTA-F'], 1],
  [3, "'COMPRA'", "'B'", "'B001'", correlativo['COMPRA-B'], 1],
  [4, "'COMPRA'", "'F'", "'F001'", correlativo['COMPRA-F'], 1],
]);

w('-- ---------------------------------------------------------------- compras y detalles');
insertar('Compra', ['IdCompra', 'TipoComprobante', 'Serie', 'Numero', 'NroDocumentoProveedor', 'Fecha', 'IdProveedor', 'IdFormaPago', 'PorcentajeIgv',
  'Subtotal', 'Igv', 'Total', 'Estado', 'MotivoAnulacion', 'IdUsuarioCreacion', 'FechaCreacion', 'IdUsuarioAnulacion', 'FechaAnulacion'],
compras.map((c) => [c.id, `'${c.tipo}'`, `'${c.serie}'`, c.numero, q(c.nroProv), fechaSql(c.fecha), c.idProveedor, c.idFormaPago, '18.00',
  soles(c.subtotal), soles(c.igv), soles(c.total), q(c.anulada ? 'Anulado' : 'Emitido'), q(c.motivo ?? null), c.usuario, fechaSql(c.fecha),
  c.anulada ? c.usuarioAnulacion : 'NULL', c.anulada ? fechaSql(c.fechaAnulacion) : 'NULL']));
const detCompra = [];
compras.forEach((c) => c.lineas.forEach((l) => detCompra.push([detCompra.length + 1, c.id, l.p.id, l.cant, soles(l.precio), soles(l.sub)])));
insertar('DetalleCompra', ['IdDetalleCompra', 'IdCompra', 'IdProducto', 'Cantidad', 'PrecioUnitario', 'SubTotal'], detCompra);

w('-- ---------------------------------------------------------------- ventas y detalles');
insertar('Venta', ['IdVenta', 'TipoComprobante', 'Serie', 'Numero', 'Fecha', 'IdCliente', 'IdFormaPago', 'PorcentajeIgv', 'Subtotal', 'Igv', 'Total',
  'Estado', 'MotivoAnulacion', 'IdUsuarioCreacion', 'FechaCreacion', 'IdUsuarioAnulacion', 'FechaAnulacion'],
ventas.map((v) => [v.id, `'${v.tipo}'`, `'${v.serie}'`, v.numero, fechaSql(v.fecha), v.idCliente ?? 'NULL', v.idFormaPago, '18.00',
  soles(v.subtotal), soles(v.igv), soles(v.total), q(v.anulada ? 'Anulado' : 'Emitido'), q(v.motivo ?? null), v.usuario, fechaSql(v.fecha),
  v.anulada ? v.usuarioAnulacion : 'NULL', v.anulada ? fechaSql(v.fechaAnulacion) : 'NULL']));
const detVenta = [];
ventas.forEach((v) => v.lineas.forEach((l) => detVenta.push([detVenta.length + 1, v.id, l.p.id, l.cant, soles(l.precio), soles(l.sub)])));
insertar('DetalleVenta', ['IdDetalleVenta', 'IdVenta', 'IdProducto', 'Cantidad', 'PrecioUnitario', 'SubTotal'], detVenta);

w(`-- ---------------------------------------------------------------- ajuste final
-- El stock de Producto ya se insertó con el valor final de la simulación
-- (compras emitidas - ventas emitidas) y las series con el último número usado.
-- verificar_seed.sql recalcula ambos desde los comprobantes.

COMMIT TRANSACTION;
PRINT 'Datos de prueba cargados: ${ventas.length} ventas, ${compras.length} compras, ${productos.length} productos.';
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH
GO`);

fs.writeFileSync(path.join(__dirname, 'seed_libreria_rge.sql'), '﻿' + out.join('\n') + '\n', 'utf8');

console.log(`seed_libreria_rge.sql generado:
  ${usuarios.length} usuarios, ${categorias.length} categorías, ${subcats.length} subcategorías, ${marcas.length} marcas, ${unidades.length} unidades,
  ${productos.length} productos (${productos.filter((p) => p.servicio).length} servicios), ${atributos.length} atributos, ${formasPago.length} formas de pago,
  ${clientes.length} clientes, ${proveedores.length} proveedores,
  ${compras.length} compras (${detCompra.length} detalles, ${compras.filter((c) => c.anulada).length} anulada), total S/ ${soles(minC)} - S/ ${soles(maxC)},
  ${ventas.length} ventas (${detVenta.length} detalles, ${ventas.filter((v) => v.anulada).length} anuladas, ${ventas.filter((v) => v.tipo === 'F').length} facturas), total S/ ${soles(minV)} - S/ ${soles(maxV)},
  ${bajos} productos con stock bajo; series: ${JSON.stringify(correlativo)}`);
