import { useState } from 'react';

/** Foto de un edificio con su placa, como la señalética del campus. */
export default function BuildingCard({ buildingImage, apiBase }) {
  const [failed, setFailed] = useState(false);

  if (!buildingImage || failed) return null;

  const { building, image_url: url, image_alt: description } = buildingImage;
  const src = url.startsWith('/') ? `${apiBase}${url}` : url;

  return (
    <figure className="building-card">
      {/* La descripción ya está en el pie, así que la foto no la repite. */}
      <img src={src} alt="" onError={() => setFailed(true)} loading="lazy" />
      <figcaption>
        <span className="building-card-code">{building}</span>
        <span>{description}</span>
      </figcaption>
    </figure>
  );
}
