/* Infinite Leads · Demostración: usuarios y carteras FICTICIOS.
   Las empresas, personas, teléfonos y correos son inventados. Las calles son reales para que el mapa y las rutas funcionen.
   Las fechas se calculan a partir de hoy, así la agenda siempre está viva. */
(function () {
  const pad = n => String(n).padStart(2, '0'), ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const FEST = ['01-01', '01-06', '05-01', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25'];
  const mas = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const labor = d => d.getDay() % 6 !== 0 && !FEST.includes(ymd(d).slice(5));
  const habil = (d, n) => { let x = d; const s = Math.sign(n) || 1; let k = Math.abs(n); while (k > 0) { x = mas(x, s); if (labor(x)) k--; } return x; };
  const min = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; }, hm = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const azar = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '').slice(0, 26);

  // Horarios por tipo de negocio (minutos desde las 0:00; clave = día de la semana, 0 = domingo)
  const H = (lv, s, d) => { const o = {}; [1, 2, 3, 4, 5].forEach(x => o[x] = lv); if (s) o[6] = s; if (d) o[0] = d; return {d: o}; };
  const P = (a, b) => [min(a), min(b)];
  const HOR = {
    com: H([P('09:30', '13:45'), P('16:30', '20:15')], [P('10:00', '14:00')]),
    ofi: H([P('09:00', '14:00'), P('16:00', '18:30')]),
    sal: H([P('09:00', '20:00')]),
    res: H([P('11:30', '16:30'), P('19:30', '23:30')], [P('12:00', '23:30')], [P('12:00', '17:00')]),
    caf: H([P('07:30', '20:30')], [P('08:30', '14:00')]),
    hot: H([[0, 1440]], [[0, 1440]], [[0, 1440]]),
    tal: H([P('08:30', '13:30'), P('15:30', '19:00')]),
    gim: H([P('07:00', '22:30')], [P('09:00', '14:00')]),
    pan: H([P('07:00', '14:30'), P('17:00', '20:30')], [P('08:00', '14:30')]),
  };
  // Sector: [horario, nombres posibles, cargos]
  const S = {
    'Restaurantes': ['res', ['Mesón El Olivar Viejo', 'Restaurante La Alacena de Inés', 'Casa Tomillo', 'Restaurante Brasa y Sal', 'Taberna Los Cántaros', 'Restaurante El Limonar', 'Asador Las Encinas', 'Restaurante Mar Adentro 12', 'La Cocina de Remedios', 'Arrocería Grano Fino', 'Restaurante Patio de Luna', 'Mesón Tres Cucharas', 'Asador El Horno de Blas', 'Restaurante Raíz y Hoja', 'Mesón La Parra de Elvira', 'Restaurante Cuchara de Palo', 'Casa Benita', 'Restaurante Salitre y Romero', 'Asador Dos Brasas', 'Restaurante La Higuera Blanca', 'Taberna Pan Caliente'], ['Propietario', 'Gerente', 'Jefa de sala']],
    'Cafeterías': ['caf', ['Cafetería Molienda', 'Café Dos Tazas', 'Cafetería Pan y Nube', 'Café La Cucharilla', 'Cafetería El Recreo de Lola', 'Café Número Siete', 'Cafetería Canela en Rama', 'Café Media Mañana', 'Cafetería Buenos Días', 'Café Taza Grande', 'Cafetería La Magdalena', 'Café Entre Horas', 'Cafetería Flor de Azúcar', 'Café Plaza Chica'], ['Propietaria', 'Encargado']],
    'Bares y pubs': ['caf', ['Bar La Persiana', 'Bar Los Gemelos del Barrio', 'Bar El Taburete', 'Cervecería Espuma Fina', 'Bar La Parada de Curro', 'Bar Cuatro Esquinas 21'], ['Propietario', 'Encargada']],
    'Hoteles': ['hot', ['Hotel Jardín de Levante', 'Hotel Boutique La Galería 9', 'Hotel Puerta del Alba', 'Hotel Mirador de Poniente', 'Hotel Casa Celinda', 'Hotel Plaza Serena'], ['Directora', 'Jefe de mantenimiento', 'Director']],
    'Panaderías y pastelerías': ['pan', ['Panadería Masa Madre Ortega', 'Pastelería Azahar Dulce', 'Horno La Espiga Dorada', 'Obrador Hermanas Vela', 'Pastelería El Merengue', 'Horno de Santa Brígida', 'Panadería Miga Tierna', 'Obrador El Rebojo', 'Horno Tío Paco', 'Pastelería Nata y Limón'], ['Propietaria', 'Encargado de obrador']],
    'Farmacias': ['com', ['Farmacia Lda. Elena Prado', 'Farmacia Ronda 24', 'Farmacia Marín Cuesta', 'Farmacia Plaza Nueva Salud', 'Farmacia Ldo. Hugo Serrano'], ['Titular', 'Farmacéutica adjunta']],
    'Dentistas': ['sal', ['Clínica Dental Sonríe 32', 'Centro Dental Alcántara', 'Dental Nervión Norte', 'Clínica Dental Marfil', 'Odontología Vega y Ruiz', 'Clínica Dental Arco Blanco'], ['Gerente', 'Directora médica']],
    'Clínicas': ['sal', ['Clínica Fisiovital Centro', 'Centro Médico Los Tilos', 'Policlínica Santa Aurora', 'Clínica Podológica Paso Firme'], ['Gerente', 'Administradora']],
    'Talleres mecánicos': ['tal', ['Talleres Hermanos Quirós', 'Taller Motor Sur 3', 'Auto Taller La Biela', 'Talleres Rueda Libre', 'Mecánica Ramiro e Hijos', 'Talleres Cigüeñal', 'Taller El Pistón'], ['Propietario', 'Jefe de taller']],
    'Asesorías y gestorías': ['ofi', ['Asesoría Cálculo y Norma', 'Gestoría Puente Alto', 'Asesores Balance Claro', 'Gestoría Cifuentes', 'Asesoría Fiscal Roble', 'Gestoría Pilar Montes'], ['Socia', 'Gerente']],
    'Inmobiliarias': ['ofi', ['Inmobiliaria Llave Azul', 'Inmobiliaria Cuatro Vientos', 'Fincas Portal Mayor', 'Inmobiliaria Nido Urbano', 'Fincas Monteclaro'], ['Gerente', 'Directora de oficina']],
    'Peluquerías y barberías': ['com', ['Peluquería Tijera de Plata', 'Salón Nuria Campos', 'Barbería El Sillón Rojo', 'Peluquería Rizos & Co.', 'Barbería Navaja Fina'], ['Propietaria', 'Propietario']],
    'Ferreterías y bricolaje': ['com', ['Ferretería El Tornillo Feliz', 'Ferretería Hermanos Lozano', 'Suministros La Tuerca', 'Ferretería Casa Anselmo'], ['Propietario', 'Encargado']],
    'Gimnasios': ['gim', ['Gimnasio Pulso Activo', 'Centro Deportivo Kilómetro 10', 'Gimnasio Fuerza Norte', 'Estudio Pilates Equilibra'], ['Gerente', 'Directora']],
    'Moda y calzado': ['com', ['Calzados Paso Ligero', 'Boutique Lino y Seda', 'Moda Infantil Pequeños Pasos', 'Zapatería Hijos de Urbano', 'Boutique Vestidor 14'], ['Propietaria', 'Encargada']],
    'Ópticas': ['com', ['Óptica Mirada Clara', 'Óptica Veinte Veinte', 'Óptica Lentes del Carmen'], ['Gerente', 'Óptica titular']],
    'Veterinarios': ['sal', ['Clínica Veterinaria Huellas', 'Veterinaria Cuatro Patas Sur', 'Centro Veterinario El Arca'], ['Directora', 'Veterinario titular']],
    'Supermercados': ['sal', ['Supermercado La Cesta Diaria', 'Autoservicio Hermanos Parra', 'Supermercado Barrio Fresco', 'Autoservicio La Despensa'], ['Gerente', 'Encargada']],
    'Abogados': ['ofi', ['Bufete Ledesma y Asociados', 'Abogados Toga 7', 'Despacho Jurídico Almenara'], ['Socio director', 'Abogada']],
    'Almacenes y logística': ['tal', ['Logística Ruta Diez', 'Almacenes Cortijo Nuevo', 'Transportes y Almacenaje Brisa', 'Distribuciones Hermanos Nadal', 'Logística Puerto Seco'], ['Jefe de almacén', 'Gerente', 'Directora de operaciones']],
    'Carnicerías': ['pan', ['Carnicería Selecta Ramos', 'Carnicería El Buen Corte', 'Charcutería La Montanera'], ['Propietario', 'Propietaria']],
    'Academias e idiomas': ['sal', ['Academia Aula Abierta', 'Idiomas Babel 21', 'Academia Número Primo'], ['Directora', 'Coordinador']],
  };
  const ELLA = {Propietario: 'Propietaria', Encargado: 'Encargada', Director: 'Directora', Socio: 'Socia', Farmacéutico: 'Farmacéutica', Abogado: 'Abogada', Óptico: 'Óptica', Administrador: 'Administradora', Coordinador: 'Coordinadora', Veterinario: 'Veterinaria', Jefe: 'Jefa'};
  const cargo = (c, n) => { const ella = /a$|^(Inés|Beatriz|Raquel|Ana)$/.test(n.split(' ')[0]); return Object.entries(ELLA).reduce((t, [m, f]) => ella ? t.replace(new RegExp(`^${m}(?=\\s|$)`), f) : t.replace(new RegExp(`^${f}(?=\\s|$)`), m), c).replace(/^(Director)a? médic[oa]/, ella ? 'Directora médica' : 'Director médico').replace(/adjunt[oa]/, ella ? 'adjunta' : 'adjunto'); };
  const NOM = ['Lucía Herrera', 'Antonio Pascual', 'Marina Cano', 'Sergio Vidal', 'Rosa Montero Gil', 'Andrés Bravo', 'Inés Carmona', 'Joaquín Rey', 'Patricia León', 'Manuel Ortega', 'Silvia Campos', 'Rafael Soto', 'Beatriz Lara', 'Óscar Peña', 'Cristina Mora', 'Julián Prieto', 'Teresa Aguilar', 'Víctor Salas', 'Eva Rincón', 'Gonzalo Ferrer', 'Noelia Duarte', 'Francisco Gallego', 'Ana Belén Ríos', 'Emilio Castaño', 'Raquel Cabrera', 'Tomás Iglesias', 'Mónica Pastor', 'Ignacio Valle', 'Lorena Fuentes', 'David Arroyo'];

  // Zonas: [calle, población, lat, lon]. Un día de visitas = una zona.
  const Z = {
    granada: [['Camino de Ronda', 'Granada', 37.1712, -3.6083], ['Calle Recogidas', 'Granada', 37.1712, -3.6035], ['Calle San Antón', 'Granada', 37.1712, -3.5992], ['Avenida de Dílar', 'Granada', 37.1590, -3.5975], ['Calle Palencia', 'Granada', 37.1600, -3.5990]],
    sevA: [['Calle Feria', 'Sevilla', 37.3985, -5.9905], ['Calle Sierpes', 'Sevilla', 37.3908, -5.9946], ['Calle San Luis', 'Sevilla', 37.3990, -5.9880]], sevB: [['Avenida Eduardo Dato', 'Sevilla', 37.3842, -5.9760], ['Calle Luis Montoto', 'Sevilla', 37.3886, -5.9775], ['Avenida Kansas City', 'Sevilla', 37.3935, -5.9700]], sevC: [['Calle San Jacinto', 'Sevilla', 37.3832, -6.0052], ['Avenida República Argentina', 'Sevilla', 37.3785, -6.0035], ['Calle Asunción', 'Sevilla', 37.3775, -6.0000]], sevD: [['Avenida de España', 'Dos Hermanas', 37.2865, -5.9245], ['Calle Nuestra Señora de Valme', 'Dos Hermanas', 37.2840, -5.9215]],
    palA: [['Avinguda de Jaume III', 'Palma', 39.5716, 2.6437], ['Carrer de Blanquerna', 'Palma', 39.5803, 2.6478], ['Carrer de Sant Miquel', 'Palma', 39.5735, 2.6520]], palB: [["Carrer d'Aragó", 'Palma', 39.5790, 2.6630], ['Carrer de Manacor', 'Palma', 39.5708, 2.6630], ['Carrer de Nicolau de Pacs', 'Palma', 39.5762, 2.6612]], palC: [['Gran Via Asima', 'Palma', 39.6020, 2.6610], ['Carrer Gremi de Fusters', 'Palma', 39.6045, 2.6640]], inca: [['Carrer Major', 'Inca', 39.7212, 2.9105], ["Avinguda d'Alcúdia", 'Inca', 39.7235, 2.9160]], mana: [['Avinguda de Salvador Juan', 'Manacor', 39.5680, 3.2065], ['Passeig Ferrocarril', 'Manacor', 39.5725, 3.2050]],
    valA: [['Calle Colón', 'Valencia', 39.4692, -0.3718], ['Calle de Cirilo Amorós', 'Valencia', 39.4675, -0.3690], ['Gran Vía Marqués del Turia', 'Valencia', 39.4655, -0.3690]], valB: [['Avenida del Puerto', 'Valencia', 39.4655, -0.3480], ['Avenida Blasco Ibáñez', 'Valencia', 39.4755, -0.3500]], valC: [['Avinguda al Vedat', 'Torrent', 39.4345, -0.4670], ['Carrer Gómez Ferrer', 'Torrent', 39.4375, -0.4640]], valD: [['Calle Mayor', 'Paterna', 39.5035, -0.4410], ["Carrer Ciutat de Llíria", 'Paterna', 39.5300, -0.4585]], valE: [['Camí Reial', 'Sagunto', 39.6790, -0.2770], ['Avinguda País Valencià', 'Sagunto', 39.6815, -0.2735]], valF: [['Carrer Major de Santa Caterina', 'Alzira', 39.1510, -0.4350], ['Avinguda dels Sants Patrons', 'Alzira', 39.1520, -0.4395]],
  };
  const AV = (m, t, v) => ({1: [1, ...m, ...t], 2: [1, ...m, ...t], 3: [1, ...m, ...t], 4: [1, ...m, ...t], 5: v, 6: [0, '', '', '', ''], 0: [0, '', '', '', '']});

  // Lo que vende cada uno
  const V = {
    alarmas: {act: ['Alarma sin cuota alta', 'Cámaras y acceso desde el móvil'], comp: ['Sin alarma', 'Alarma antigua, sin aviso a central', 'Contrato con otra compañía hasta el verano'], campo: 'notes', imp: [29, 59], uni: '€ al mes',
      duda: ['Le preocupa la permanencia. Quiere ver el contrato antes de decidir.', 'Entraron a robar en el local de al lado en otoño. Muy receptivo.', 'Quiere ver las cámaras desde el móvil cuando está fuera.'], no: ['Acaba de renovar con otra compañía por dos años.', 'El local es alquilado y el dueño no quiere obra.']},
    seguros: {act: ['Multirriesgo comercio', 'Responsabilidad civil', 'Multirriesgo y baja laboral'], comp: ['Póliza del banco', 'Su corredor de siempre', 'Póliza sin revisar desde hace años'], campo: 'notes', imp: [380, 1450], uni: '€ al año',
      duda: ['No sabe si su póliza cubre la parada de actividad. Me pasa copia esta semana.', 'Paga dos pólizas que se solapan. Hay margen para ahorrar.', 'Quiere comparar coberturas, no solo precio.'], no: ['Lo lleva un familiar que es corredor.', 'No vence hasta noviembre. Prefiere que no le llamemos antes.']},
    telecos: {act: ['Fibra y 4 líneas', 'Centralita en la nube', 'Luz y gas', 'Fibra, móviles y luz'], comp: ['Movistar', 'Vodafone', 'Orange', 'MásMóvil'], ener: ['Endesa', 'Iberdrola', 'Naturgy', 'Gesa'], imp: [95, 640], uni: '€ al mes',
      duda: ['Tiene líneas que no usa. Le envío el estudio con el ahorro línea a línea.', 'La fibra se cae los fines de semana. Es lo que más le duele.', 'Quiere una sola factura para los dos locales.', 'Pide que no haya corte al cambiar de operador.'], no: ['Permanencia hasta octubre. Volver en septiembre.', 'Lo gestiona la central de la cadena, no el local.']},
    hosteleria: {act: ['Lavavajillas industrial', 'Cámara frigorífica', 'Contrato de mantenimiento', 'Cocina y campana'], comp: ['Proveedor local', 'Compra por internet', 'Maquinaria de segunda mano'], campo: 'notes', imp: [900, 14800], uni: '€',
      duda: ['El lavavajillas tiene nueve años y ya lo ha reparado dos veces.', 'Abre segundo local en primavera y quiere equiparlo entero.', 'Le interesa pagar a plazos.', 'Necesita el montaje en lunes, que cierra.'], no: ['Renovó la cocina el año pasado.', 'Traspasa el negocio en primavera.']},
  };

  const U = {
    gratis: {sem: 11, nombre: 'Laura Gómez Rivas', empresa: 'Autónoma', sector: 'Alarmas', tel: '600 000 101', plan: 'gratis', v: 'alarmas', zonas: ['granada'], pref: '958 000', pos: [37.1700, -3.6020, 'Camino de Ronda, Granada'], sel: [0, 2, 29],
      sec: ['Peluquerías y barberías', 'Cafeterías', 'Farmacias', 'Moda y calzado', 'Talleres mecánicos', 'Restaurantes'], et: {'Importados': 3, 'Por visitar': 5, 'Cita': 3, 'Visitado': 2, 'Interesado': 2, 'Propuesta': 1, 'Ganado': 1, 'No interesado': 1}, dur: 30, modo: 'walk', rad: 2,
      av: AV(['09:30', '14:00'], ['16:30', '19:00'], [1, '09:30', '14:00', '', '']), uso: [38, 9, 0], alta: 24, bloq: []},
    starter: {sem: 23, nombre: 'Javier Molina Torres', empresa: 'Molina Seguros', sector: 'Seguros', tel: '600 000 102', plan: 'starter', v: 'seguros', zonas: ['sevA', 'sevB', 'sevC', 'sevD'], pref: '954 000', pos: [37.3886, -5.9823, 'Centro, Sevilla'], sel: [0, 36, 42, 60],
      sec: ['Restaurantes', 'Talleres mecánicos', 'Farmacias', 'Peluquerías y barberías', 'Ferreterías y bricolaje', 'Panaderías y pastelerías', 'Cafeterías', 'Moda y calzado', 'Asesorías y gestorías', 'Gimnasios'], et: {'Importados': 6, 'Por visitar': 8, 'Cita': 9, 'Visitado': 4, 'Interesado': 5, 'Propuesta': 4, 'Ganado': 4, 'No interesado': 2}, dur: 45, modo: 'moto', rad: 5,
      av: AV(['09:00', '14:00'], ['16:30', '19:30'], [1, '09:00', '14:30', '', '']), uso: [312, 27, 41], alta: 96, bloq: [['Reunión con la compañía', 1, '09:00', '10:00', 1], ['Renovaciones y papeleo', 5, '12:30', '14:30', 1]]},
    pro: {sem: 37, nombre: 'Carmen Ruiz Salvá', empresa: 'Ruiz Telecom y Energía', sector: 'Telecos y energía', tel: '600 000 103', plan: 'pro', v: 'telecos', zonas: ['palA', 'palB', 'palC', 'inca', 'mana'], pref: '971 000', pos: [39.5755, 2.6530, 'Plaça d’Espanya, Palma'], sel: [0, 6, 36, 42, 61],
      sec: ['Hoteles', 'Restaurantes', 'Dentistas', 'Asesorías y gestorías', 'Talleres mecánicos', 'Inmobiliarias', 'Clínicas', 'Almacenes y logística', 'Supermercados', 'Veterinarios', 'Cafeterías', 'Gimnasios', 'Abogados', 'Ópticas', 'Academias e idiomas'], et: {'Importados': 8, 'Por visitar': 12, 'Cita': 15, 'Visitado': 5, 'Interesado': 8, 'Propuesta': 7, 'Ganado': 9, 'No interesado': 4}, dur: 45, modo: 'car', rad: 10,
      av: AV(['09:00', '14:00'], ['16:00', '19:00'], [1, '09:00', '15:00', '', '']), uso: [1184, 63, 226], alta: 210, bloq: [['Reunión comercial', 1, '09:00', '10:00', 1], ['Preparar propuestas', 3, '16:00', '17:00', 1]]},
    jefa: {sem: 41, nombre: 'Marta Soler Ibáñez', empresa: 'Levante Hostelería Equipos', sector: 'Equipamiento de hostelería', tel: '600 000 104', plan: 'team', v: 'hosteleria', zonas: ['valA', 'valB'], pref: '963 000', pos: [39.4699, -0.3763, 'Plaça de l’Ajuntament, Valencia'], sel: [0, 2, 6],
      sec: ['Hoteles', 'Restaurantes', 'Cafeterías', 'Supermercados'], et: {'Importados': 7, 'Por visitar': 6, 'Cita': 6, 'Visitado': 2, 'Interesado': 3, 'Propuesta': 3, 'Ganado': 4, 'No interesado': 1}, dur: 45, modo: 'car', rad: 5,
      av: AV(['09:00', '14:00'], ['16:00', '18:30'], [1, '09:00', '14:00', '', '']), uso: [940, 31, 210], alta: 180, bloq: [['Reunión de equipo', 1, '09:00', '10:30', 1], ['Seguimiento con fábrica', 4, '12:30', '13:30', 1]]},
    pablo: {sem: 53, evita: ['jefa'], nombre: 'Pablo Navarro Gil', empresa: 'Levante Hostelería Equipos', sector: 'Equipamiento de hostelería', tel: '600 000 105', plan: 'gratis', v: 'hosteleria', zonas: ['valC', 'valD'], pref: '961 000', pos: [39.4850, -0.4500, 'Zona oeste, Valencia'], sel: [0, 1, 2],
      sec: ['Restaurantes', 'Bares y pubs', 'Panaderías y pastelerías', 'Cafeterías', 'Carnicerías'], et: {'Importados': 2, 'Por visitar': 9, 'Cita': 11, 'Visitado': 3, 'Interesado': 4, 'Propuesta': 4, 'Ganado': 3, 'No interesado': 2}, dur: 40, modo: 'car', rad: 10,
      av: AV(['09:00', '14:00'], ['16:00', '19:00'], [1, '09:00', '14:00', '', '']), uso: [1310, 44, 167], alta: 150, bloq: [['Reunión de equipo', 1, '09:00', '10:30', 1]]},
    nerea: {sem: 67, evita: ['jefa', 'pablo'], nombre: 'Nerea Blasco Martí', empresa: 'Levante Hostelería Equipos', sector: 'Equipamiento de hostelería', tel: '600 000 106', plan: 'gratis', v: 'hosteleria', zonas: ['valE', 'valF'], pref: '962 000', pos: [39.6800, -0.2780, 'Sagunto'], sel: [0, 2, 6],
      sec: ['Restaurantes', 'Hoteles', 'Cafeterías', 'Panaderías y pastelerías', 'Supermercados'], et: {'Importados': 2, 'Por visitar': 7, 'Cita': 9, 'Visitado': 2, 'Interesado': 5, 'Propuesta': 3, 'Ganado': 5, 'No interesado': 1}, dur: 40, modo: 'car', rad: 10,
      av: AV(['09:00', '14:00'], ['16:00', '19:00'], [1, '09:00', '14:00', '', '']), uso: [1075, 38, 143], alta: 120, bloq: [['Reunión de equipo', 1, '09:00', '10:30', 1]]},
  };

  function crear(id) {
    const u = U[id], r = azar(u.sem), hoy = new Date(), v = V[u.v], el = a => a[Math.floor(r() * a.length)], ent = (a, b) => a + Math.floor(r() * (b - a + 1));
    const cola = {}, usados = new Set(); (u.evita || []).forEach(x => crear(x).datos['il-leads'].forEach(l => usados.add(l.name)));
    let nc = 0, tl = ent(100, 300), persona = ent(0, NOM.length - 1);
    const fec = (d, h) => `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()} ${h}`, leads = [], faltan = {};
    const dinero = () => { const x = ent(v.imp[0], v.imp[1]); return v.imp[1] > 2000 ? Math.round(x / 50) * 50 : x; }, fm = n => n.toLocaleString('es-ES');
    function empresa(zona) {
      let sec, nombre;
      for (let i = 0; i < 60 && !nombre; i++) { sec = u.sec[(nc + i) % u.sec.length]; const c = cola[sec] ||= [...S[sec][1]].filter(x => !usados.has(x)).sort(() => r() - .5); nombre = c.pop(); }
      if (!nombre) { sec = u.sec[nc % u.sec.length]; const base = S[sec][1][nc % S[sec][1].length]; nombre = `${base} ${['II', 'Centro', 'Sur', 'Norte'][Math.floor(nc / 7) % 4]}`; while (usados.has(nombre)) nombre += ' 2'; }
      usados.add(nombre); nc++; const z = Z[zona], [calle, pob, la, lo] = z[Math.floor(r() * z.length)], n = S[sec], per = NOM[persona++ % NOM.length], sg = slug(nombre);
      const cam = 90 + persona % 900;
      return {k: `demo:${id}:${nc}`, name: nombre, sec: [sec], addr: `${calle} ${ent(3, 96)}, ${pob}`, tel: `${u.pref} ${tl++}`, mail: `hola@${sg}.example`, web: `https://${sg}.example`, hours: '', oh: HOR[n[0]],
        lat: +(la + (r() - .5) * .0028).toFixed(6), lon: +(lo + (r() - .5) * .0028).toFixed(6), km: 0, status: 'pendiente', visit: null, heat: '', stage: 'Por visitar', savedAt: '', log: [], next: {text: '', date: ''},
        contact: {name: per, role: cargo(el(n[2]), per), phone: `600 000 ${pad(Math.floor(cam / 10)).slice(-2)}${cam % 10}`, email: `${slug(per.split(' ')[0])}@${sg}.example`}, size: String(ent(2, 24)), interest: el(v.act), spend: String(u.v === 'hosteleria' ? ent(90, 480) : u.v === 'seguros' ? ent(35, 160) : dinero()),
        provTel: u.v === 'telecos' ? el(v.comp) : '', provEnergy: u.v === 'telecos' ? el(v.ener) : '', notes: u.v === 'telecos' ? '' : el(v.comp), _z: zona, _p: dinero()};
    }
    const add = (l, d, type, result, text = '') => l.log.push({date: fec(d, hm(ent(9 * 60 + 30, 13 * 60) / 5 * 5 | 0)), type, result, text});
    const et = (l, d, a, b) => l.log.push({date: fec(d, '13:30'), type: 'estado', result: `${a} → ${b}`, text: ''});
    const visitado = (l, d) => { l.status = 'visitada'; l.visit = {date: ymd(d), time: hm(el([600, 645, 690, 735, 1005, 1050]))}; };
    const zona = i => u.zonas[i % u.zonas.length];
    let i = 0, orden = 0;
    for (const [etapa, n] of Object.entries(u.et)) for (let j = 0; j < n; j++) {
      const l = empresa(zona(etapa === 'Cita' ? 0 : i++)); l.stage = etapa; leads.push(l);
      const alta = habil(hoy, -ent(22, Math.min(u.alta, 60))); l.savedAt = fec(alta, '10:12');
      if (etapa === 'Importados') {
        l.src = 'importado'; l.log.push({date: fec(habil(hoy, -3), '18:05'), type: 'import', result: 'Importado', text: 'De mi Excel de clientes'});
        faltan[l.name] = {tel: l.tel, mail: l.mail, web: l.web, addr: l.addr, lat: l.lat, lon: l.lon};
        l.contact = {name: l.contact.name}; l.interest = l.spend = l.size = l.provTel = l.provEnergy = l.notes = ''; l.oh = null; l.web = ''; if (j % 2) l.mail = ''; else l.tel = ''; if (j % 3 === 2) { l.addr = ''; l.lat = l.lon = null; }
      }
      if (etapa === 'Por visitar') {
        l.heat = el(['', '', 0, 1]); if (j % 3 === 0) { add(l, habil(hoy, -ent(1, 5)), 'llamada', 'No contesta'); l.next = {text: 'Volver a llamar', date: ymd(habil(hoy, ent(1, 4)))}; }
        if (j % 4 === 1) { const d = habil(hoy, -ent(2, 6)); add(l, d, 'visita', 'No estaba', `${l.contact.role} fuera. Mejor a primera hora.`); }
        if (j % 4 === 2) add(l, habil(hoy, -ent(2, 8)), 'nota', '', 'Me la recomienda un cliente de la misma calle.');
      }
      if (etapa === 'Cita') { l.heat = el([1, 1, 2]); const d = habil(hoy, -ent(1, 6)); add(l, d, 'llamada', 'Cita conseguida', el([`Hablo con ${l.contact.name}. Me pide que lleve números concretos.`, `${l.contact.name} tiene media hora. Le interesa: ${l.interest.toLowerCase()}.`, 'Confirma por teléfono. Pregunta si hay permanencia.'])); et(l, d, 'Por visitar', 'Cita'); }
      if (etapa === 'Visitado') { const d = habil(hoy, -ent(1, 5)); visitado(l, d); l.heat = 1; add(l, d, 'nota', '', `Atiende una empleada. Decide ${l.contact.name}, que vuelve la semana que viene.`); et(l, d, 'Cita', 'Visitado'); l.next = {text: `Llamar a ${l.contact.name}`, date: ymd(habil(hoy, ent(2, 6)))}; }
      if (etapa === 'Interesado') { const d = habil(hoy, -ent(2, 8)); visitado(l, d); l.heat = el([1, 2, 2]); add(l, d, 'visita', j % 2 ? 'Interesado' : 'Pide propuesta', el(v.duda)); et(l, d, 'Cita', 'Interesado'); const o = j === 0 ? hoy : j === 1 ? habil(hoy, -1) : habil(hoy, ent(1, 5)); l.next = {text: j % 2 ? 'Llamar para resolver dudas' : 'Preparar y enviar propuesta', date: ymd(o)}; }
      if (etapa === 'Propuesta') { const d = habil(hoy, -ent(9, 16)), e = habil(hoy, -ent(3, 7)); visitado(l, d); l.heat = el([1, 2]); add(l, d, 'visita', 'Pide propuesta', el(v.duda)); et(l, d, 'Cita', 'Interesado'); add(l, e, 'nota', '', `Propuesta enviada: ${l.interest.toLowerCase()}, ${fm(l._p)} ${v.uni}.`); et(l, e, 'Interesado', 'Propuesta'); l.next = {text: 'Llamar para cerrar', date: ymd(j === 0 ? hoy : habil(hoy, ent(1, 6)))}; }
      if (etapa === 'Ganado') { const g = j < (hoy.getDate() > 5 ? 2 : 1) ? new Date(hoy.getFullYear(), hoy.getMonth(), Math.max(1, hoy.getDate() - j * 4)) : habil(hoy, -ent(12, 50)), d = habil(g, -ent(8, 14)), e = habil(g, -4); visitado(l, d); l.heat = 2; add(l, d, 'visita', 'Pide propuesta', el(v.duda)); add(l, e, 'nota', '', `Propuesta enviada: ${l.interest.toLowerCase()}, ${fm(l._p)} ${v.uni}.`); et(l, e, 'Interesado', 'Propuesta'); add(l, g, 'nota', '', `Firmado: ${l.interest.toLowerCase()} por ${fm(l._p)} ${v.uni}.`); et(l, g, 'Propuesta', 'Ganado'); l.next = {text: 'Llamada de satisfacción', date: ymd(habil(hoy, ent(15, 40)))}; }
      if (etapa === 'No interesado') { const d = habil(hoy, -ent(4, 20)); add(l, d, j % 2 ? 'llamada' : 'visita', 'No interesado', el(v.no)); et(l, d, 'Por visitar', 'No interesado'); l.heat = 0; }
    }
    // Agenda: una zona por día, dentro de sus horarios, con el negocio abierto y tiempo para llegar
    const lun = mas(hoy, -((hoy.getDay() + 6) % 7));
    const blocks = u.bloq.map(([title, dow, from, to], n) => ({id: `b${id}${n}`, title, date: ymd(mas(lun, dow - 1 - 28)), from, to, allDay: false, weekly: true, skip: []}));
    if (u.bloq.length) { const d = habil(hoy, 4); blocks.push({id: `b${id}x`, title: 'Médico', date: ymd(d), from: '16:00', to: '17:30', allDay: false, weekly: false, skip: []}); }
    const exc = u.bloq.length ? [{date: ymd(habil(hoy, 9)), type: 'off', f1: '', t1: '', f2: '', t2: ''}, {date: ymd(habil(hoy, 7)), type: 'on', f1: '10:00', t1: '15:00', f2: '', t2: ''}] : [];
    FEST.forEach(f => { for (const y of [hoy.getFullYear(), hoy.getFullYear() + 1]) { const d = `${y}-${f}`; if (d >= ymd(hoy) && d <= ymd(mas(hoy, 45)) && !exc.some(e => e.date === d)) exc.push({date: d, type: 'off', f1: '', t1: '', f2: '', t2: ''}); } });
    let citas = leads.filter(l => l.stage === 'Cita'), d = mas(hoy, -1), nd = 0; const porDia = id === 'gratis' ? 2 : 4;
    while (citas.length && nd < 30) {
      d = habil(d, 1); const f = ymd(d), x = exc.find(e => e.date === f); if (x && x.type === 'off') continue;
      const a = x ? [1, x.f1, x.t1, x.f2, x.t2] : u.av[d.getDay()], zo = zona(nd++), z = Z[zo];
      const occ = blocks.filter(b => b.weekly ? new Date(...b.date.split('-').map((n, i) => i === 1 ? n - 1 : +n)).getDay() === d.getDay() : b.date === f).map(b => [min(b.from), min(b.to)]);
      const libre = [[a[1], a[2]], [a[3], a[4]]].filter(w => w[0] && w[1]); let puestas = 0;
      for (const [w1, w2] of libre) for (let t = min(w1) + 15; t + u.dur <= min(w2) && puestas < porDia && citas.length;) {
        if (occ.some(([p, q]) => t < q + 15 && t + u.dur > p - 15)) { t += 15; continue; }
        const l = citas.find(c => c.oh.d[d.getDay()]?.some(([p, q]) => t >= p && t + u.dur <= q)); if (!l) { t += 15; continue; }
        citas = citas.filter(c => c !== l); const [calle, pob, la, lo] = z[puestas % z.length];
        Object.assign(l, {addr: `${calle} ${ent(3, 96)}, ${pob}`, lat: +(la + (r() - .5) * .0024).toFixed(6), lon: +(lo + (r() - .5) * .0024).toFixed(6), visit: {date: f, time: hm(t)}, status: 'agendada'});
        t += u.dur + 45; t = Math.ceil(t / 15) * 15; puestas++;
      }
    }
    citas.forEach(l => { l.stage = 'Por visitar'; });
    leads.forEach(l => { delete l._z; delete l._p; });
    // En la ruta: lo pendiente y sin cita que le queda cerca (máximo 8), como haría un comercial para un día
    const km = l => Math.hypot((l.lat - u.pos[0]) * 111, (l.lon - u.pos[1]) * 86);
    const vsel = leads.filter(l => l.lat != null && l.stage === 'Por visitar' && km(l) < 12).sort((a, b) => km(a) - km(b)).slice(0, 8).map(l => l.k);
    return {faltan, datos: {'il-leads': leads, 'il-vsel': vsel, 'il-blocks': blocks, 'il-exc': exc, 'il-avail': u.av, 'il-rMin': String(u.dur), 'il-margin': 15, 'il-mode': u.modo, 'il-rad': u.rad, 'il-sel': u.sel, 'il-who': u.nombre, 'il-rStart': u.av[1][1], 'il-rM2': '14:00', 'il-rA1': u.av[1][3] || '16:00', 'il-rEnd': '19:30', 'il-rBack': true, 'il-seen': []}};
  }
  window.IL_DEMO_DATOS = {U, crear, ymd};
})();
