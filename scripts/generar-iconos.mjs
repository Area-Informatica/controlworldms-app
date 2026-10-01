/**
 * Genera el ícono de la app, el ícono adaptativo de Android, la imagen de la pantalla
 * de carga y el favicon a partir de un dibujo vectorial.
 *
 *   npm run iconos
 *
 * Para usar el logo de la empresa: reemplace GLIFO por el SVG del logo (en blanco sobre
 * transparente, dentro de un cuadro de 64×64) y vuelva a ejecutar el script. El mismo
 * dibujo se usa en la pantalla de ingreso (src/components/ui/marca.tsx).
 */
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const DESTINO = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'images');

// Colores de marca: primary-600 y primary-500 de la web.
const FONDO = '#00796e';
const FONDO_CLARO = '#009486';

/** Lista de verificación, en un cuadro de 64×64. `tinta` colorea los vistos y las líneas. */
const glifo = (papel, tinta, tintaSuave) => `
  <rect x="10" y="8" width="44" height="50" rx="8" fill="${papel}"/>
  <rect x="22" y="3" width="20" height="11" rx="5" fill="${papel}" stroke="${tinta}" stroke-width="3"/>
  <path d="M19 27l4 4 7-8" stroke="${tinta}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <path d="M36 28h10" stroke="${tintaSuave}" stroke-width="4" stroke-linecap="round"/>
  <path d="M19 43l4 4 7-8" stroke="${tinta}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <path d="M36 44h10" stroke="${tintaSuave}" stroke-width="4" stroke-linecap="round"/>`;

/** SVG de 1024×1024 con el glifo centrado ocupando `proporcion` del lado. */
function lienzo({ fondo, proporcion, papel = '#ffffff', tinta = FONDO_CLARO, tintaSuave = '#99dfdb', esquinas = 0 }) {
  const lado = 1024 * proporcion;
  const escala = lado / 64;
  const margen = (1024 - lado) / 2;

  return Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="${FONDO_CLARO}"/>
          <stop offset="1" stop-color="${FONDO}"/>
        </linearGradient>
      </defs>
      ${fondo ? `<rect width="1024" height="1024" rx="${esquinas}" fill="${fondo === 'degradado' ? 'url(#g)' : fondo}"/>` : ''}
      <g transform="translate(${margen} ${margen}) scale(${escala})">${glifo(papel, tinta, tintaSuave)}</g>
    </svg>`);
}

const archivos = [
  // Ícono general (iOS lo recorta con sus propias esquinas: va sin transparencia).
  ['icon.png', lienzo({ fondo: 'degradado', proporcion: 0.6 }), 1024],
  // Android adaptativo: el sistema recorta el primer plano, por eso el dibujo va más chico.
  ['android-icon-foreground.png', lienzo({ fondo: null, proporcion: 0.42 }), 1024],
  ['android-icon-background.png', lienzo({ fondo: 'degradado', proporcion: 0, papel: 'none', tinta: 'none', tintaSuave: 'none' }), 1024],
  // Ícono monocromo (íconos con tema de Android 13+): solo la silueta.
  ['android-icon-monochrome.png', lienzo({ fondo: null, proporcion: 0.42, tinta: 'none', tintaSuave: 'none' }), 1024],
  // Pantalla de carga: glifo sobre el color de marca definido en app.json.
  ['splash-icon.png', lienzo({ fondo: null, proporcion: 0.8, tinta: FONDO, tintaSuave: '#66cfc9' }), 1024],
  ['favicon.png', lienzo({ fondo: 'degradado', proporcion: 0.66, esquinas: 220 }), 48],
];

await mkdir(DESTINO, { recursive: true });

for (const [nombre, svg, lado] of archivos) {
  await sharp(svg).resize(lado, lado).png().toFile(join(DESTINO, nombre));
  console.log(`✓ ${nombre}`);
}
