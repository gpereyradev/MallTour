import type { Mall, Zone } from './domain'
import { catalogPhotos } from './catalog-photos'

type Entry = [id: string, name: string, district: string, address: string, source: string, position: Mall['location']]
const real = (slug: string) => 'https://www.realplaza.com/' + slug
const plaza = (slug: string) => 'https://www.mallplaza.com/pe/' + slug
const parque = 'https://www.parauco.com/portafolio'
const cenco = (slug: string) => 'https://cencomalls.pe/' + slug + '/como-llegar'
const plazaCenter = 'https://www.infobae.com/peru/2026/04/29/plaza-center-en-que-se-diferencian-de-los-centros-comerciales-y-que-establecimientos-priorizan/'

const byZone: Record<Zone, Entry[]> = {
  'Lima Norte': [
    ['mallplaza-comas', 'Mallplaza Comas', 'Comas', 'Av. Los Ángeles 602', plaza('comas'), [-11.937097, -77.065172]],
    ['plaza-norte', 'Plaza Norte', 'Independencia', 'Av. Tomás Valle 1400', 'https://plazanorte.pe/', [-12.006267, -77.058814]],
    ['megaplaza-independencia', 'MegaPlaza Independencia', 'Independencia', 'Av. Alfredo Mendiola 3698', 'https://independencia.megaplaza.com.pe/', [-11.995220, -77.066413]],
    ['royal-plaza', 'Royal Plaza', 'Independencia', 'Av. Carlos Alberto Izaguirre 287', 'https://www.dormeson.com/propiedades/royal-plaza/', [-11.990617, -77.062674]],
    ['real-plaza-pro', 'Real Plaza Pro', 'Comas', 'Av. Alfredo Mendiola 7042', real('pro'), [-11.940098, -77.069754]],
    ['plaza-center-smp', 'Plaza Center San Martín de Porres', 'San Martín de Porres', 'Av. Alfredo Mendiola 1879', plazaCenter, [-12.009894, -77.062271]],
    ['plaza-center-puente-piedra', 'Plaza Center Puente Piedra', 'Puente Piedra', 'Av. Juan Lecaros 202', plazaCenter, [-11.863473, -77.072731]],
  ],
  'Lima Sur': [
    ['mall-del-sur', 'Mall del Sur', 'San Juan de Miraflores', 'Av. Pedro Miotta 1011', 'https://malldelsur.pe/', [-12.154872, -76.982269]],
    ['mallplaza-atocongo', 'Mallplaza Premium Outlet Atocongo', 'San Juan de Miraflores', 'Av. Circunvalación 1801', 'https://gestion.pe/economia/mercados/mallplaza-inaugura-primera-fase-de-su-outlet-premium-en-atocongo-con-marcas-internacionales-noticia/', [-12.147417, -76.980984]],
    ['cenco-lima-sur', 'Cenco Lima Sur', 'Chorrillos', 'Av. Prolongación Paseo de la República 355', cenco('limasur'), [-12.172932, -77.013045]],
    ['real-plaza-guardia-civil', 'Real Plaza Guardia Civil', 'Chorrillos', 'Av. Guardia Civil Sur 1035', real('guardia-civil'), [-12.172492, -76.992768]],
    ['megaplaza-chorrillos', 'MegaPlaza Chorrillos', 'Chorrillos', 'Alameda Sur, cuadra 5', 'https://chorrillos.megaplaza.com.pe/', [-12.196706, -77.011967]],
    ['megaplaza-ves-1', 'MegaPlaza Villa El Salvador I', 'Villa El Salvador', 'Av. Lima 2500', parque, [-12.231071, -76.910798]],
    ['megaplaza-ves-2', 'MegaPlaza Villa El Salvador II', 'Villa El Salvador', 'Av. 1.º de Mayo con Av. Mariano Pastor Sevilla', parque, [-12.197496, -76.964538]],
    ['outlet-arauco-lurin', 'Outlet Arauco Lurín', 'Lurín', 'Panamericana Sur, km 32', 'https://lurin.outletarauco.pe/', [-12.286618, -76.874827]],
    ['real-plaza-villa-maria', 'Real Plaza Villa María', 'Villa María del Triunfo', 'Av. Pachacútec, cruce con Av. 26 de Noviembre', real('villa-maria'), [-12.180502, -76.942362]],
    ['plaza-center-ves', 'Plaza Center Villa El Salvador', 'Villa El Salvador', 'Av. Solidaridad', 'https://mapcarta.com/es/W430075294', [-12.202732, -76.933155]],
    ['plaza-center-lurin', 'Plaza Center Lurín', 'Lurín', 'Antigua Panamericana Sur, km 36.5', plazaCenter, [-12.274494, -76.873812]],
  ],
  'Lima Este': [
    ['mall-aventura-santa-anita', 'Mall Aventura Santa Anita', 'Santa Anita', 'Av. Carretera Central 111', 'https://mallaventura.pe/santa-anita', [-12.056291, -76.971054]],
    ['mall-aventura-sjl', 'Mall Aventura San Juan de Lurigancho', 'San Juan de Lurigancho', 'Av. Lurigancho 997', 'https://mallaventura.pe/san-juan-de-lurigancho', [-12.016257, -76.999232]],
    ['real-plaza-puruchuco', 'Real Plaza Puruchuco', 'Ate', 'Av. Nicolás Ayllón 4770', real('puruchuco'), [-12.040852, -76.932244]],
    ['real-plaza-santa-clara', 'Real Plaza Santa Clara', 'Ate', 'Av. La Estrella, Santa Clara', real('santa-clara'), [-12.015297, -76.885244]],
    ['parque-agustino', 'Parque Agustino', 'El Agustino', 'Jr. Áncash 2151', 'https://www.deperu.com/cajeros-bancos/agencia-centro-comercial-parque-agustino-en-el-agustino-21362/', [-12.040606, -77.002083]],
    ['parque-la-molina', 'Parque La Molina', 'La Molina', 'Av. La Universidad 2448', 'https://www.parquelamolina.com/', [-12.076068, -76.935648]],
    ['cenco-la-molina', 'Cenco La Molina', 'La Molina', 'Av. Raúl Ferrero 1355', cenco('lamolina'), [-12.091872, -76.951286]],
    ['plaza-center-la-molina', 'Plaza Center La Molina', 'La Molina', 'Av. Raúl Ferrero 1205', plazaCenter, [-12.091290, -76.950170]],
  ],
  'Lima Centro': [
    ['real-plaza-centro-civico', 'Real Plaza Centro Cívico', 'Cercado de Lima', 'Av. Garcilaso de la Vega 1337', real('centro-civico'), [-12.056506, -77.037503]],
    ['la-rambla-brasil', 'La Rambla Brasil', 'Breña', 'Av. Brasil 778', 'https://larambla.pe/brasil/preguntas-frecuentes/', [-12.066939, -77.047381]],
    ['plaza-santa-catalina', 'Plaza Santa Catalina', 'La Victoria', 'Av. Carlos Villarán 500', 'https://www.dormeson.com/propiedades/plaza-santa-catalina/', [-12.089523, -77.019992]],
  ],
  'Lima Moderna': [
    ['larcomar', 'Larcomar', 'Miraflores', 'Malecón de la Reserva 610', 'https://www.larcomar.com/', [-12.13222, -77.03055]],
    ['jockey-plaza', 'Jockey Plaza', 'Santiago de Surco', 'Av. Javier Prado Este 4200', 'https://www.jockeyplaza.com.pe/', [-12.086058, -76.976381]],
    ['jockey-premium-outlet', 'Jockey Premium Outlet', 'Santiago de Surco', 'Javier Prado Este con Panamericana Sur', 'https://jockeypremiumoutlet.com/', [-12.093548, -76.978012]],
    ['real-plaza-salaverry', 'Real Plaza Salaverry', 'Jesús María', 'Av. Gral. Felipe Salaverry 2370', real('salaverry'), [-12.089885, -77.052716]],
    ['la-rambla-san-borja', 'La Rambla San Borja', 'San Borja', 'Av. Javier Prado Este 2050', 'https://larambla.pe/san-borja/preguntas-frecuentes/', [-12.08949, -77.00479]],
    ['plaza-san-miguel', 'Plaza San Miguel', 'San Miguel', 'Av. La Marina 2000', 'https://www.plazasanmiguel.com.pe/', [-12.076940, -77.082718]],
    ['real-plaza-primavera', 'Real Plaza Primavera', 'San Borja', 'Av. Angamos Este 2681', real('primavera'), [-12.110117, -77.001654]],
    ['mallplaza-angamos', 'Mallplaza Angamos', 'Surquillo', 'Av. Angamos Este 1803', plaza('angamos'), [-12.111506, -77.011822]],
    ['open-plaza-la-marina', 'Open Plaza La Marina', 'San Miguel', 'Av. La Marina 2355', 'https://corporativo.mallplaza.com/portfolio/open-la-marina/', [-12.079656, -77.08869]],
    ['caminos-del-inca', 'Caminos del Inca', 'Santiago de Surco', 'Calle Monterrey 170', 'https://caminos.pe/', [-12.113297, -76.991511]],
    ['risso', 'Centro Comercial Risso', 'Lince', 'Av. Arenales con Jr. Risso', 'https://ccrisso.com/tiendas/', [-12.0864, -77.034809]],
    ['the-square', 'The Square', 'Santiago de Surco', 'Av. Primavera con calle Aldebarán', 'https://accep.org.pe/2026/12/02/the-square-nuevo-centro-comercial-abre-en-surco-con-cerca-de-50-marcas/', null],
    ['el-polo', 'Centro Comercial El Polo', 'Santiago de Surco', 'Av. El Polo 670–740', 'https://www.ccelpolo.com/', [-12.101381, -76.970924]],
  ],
  'Callao': [
    ['mallplaza-bellavista', 'Mallplaza Bellavista', 'Bellavista', 'Av. Óscar R. Benavides 3866', plaza('bellavista'), [-12.056009, -77.102464]],
    ['minka', 'Minka', 'Callao', 'Av. Argentina 3093', 'https://www.minka.com.pe/', [-12.047628, -77.112024]],
    ['outlet-arauco-faucett', 'Outlet Arauco Faucett', 'Callao', 'Av. Elmer Faucett 3443', 'https://faucett.outletarauco.pe/', [-12.019273, -77.108545]],
    ['open-plaza-canta-callao', 'Open Plaza Canta Callao', 'Callao', 'Av. Canta Callao 799', 'https://mallplaza.com/pe/open-canta-callao/index.html', [-11.998295, -77.112972]],
  ],
}

export const malls: Mall[] = (Object.entries(byZone) as [Zone, Entry[]][]).flatMap(([zone, entries]) => entries.map(
  ([id, name, district, address, source, location]) => ({ id, name, zone, district, address, source, location, photo: catalogPhotos[id] }),
))
export const mallById = new Map(malls.map(mall => [mall.id, mall]))
