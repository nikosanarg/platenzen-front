import Image from 'next/image';
import styled from 'styled-components';
import { nombrePais } from '@/lib/paises';

/**
 * Bandera de un país como imagen, igual en todos los dispositivos. El emoji de bandera no
 * sirve: Windows no lo dibuja y muestra las dos letras del código ("AR").
 *
 * Las imágenes (`public/assets/banderas/<código>.webp`, 48×36) salen de flag-icons (MIT,
 * licencia al lado), rasterizadas: algunas SVG con escudo pesaban más de 80 KB para verse a 20 px.
 */
const Img = styled(Image)`
  display: inline-block;
  width: 1.25em;
  height: auto;
  margin-right: 0.35em;
  vertical-align: -0.12em;
  border-radius: 2px;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.12);
`;

export default function Bandera({ codigo }: { codigo: string }) {
  const nombre = nombrePais(codigo);
  return (
    <Img
      src={`/assets/banderas/${codigo.toLowerCase()}.webp`}
      alt={nombre}
      title={nombre}
      width={48}
      height={36}
      unoptimized
    />
  );
}
