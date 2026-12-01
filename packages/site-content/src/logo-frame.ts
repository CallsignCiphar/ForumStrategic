/** Framing belongs to a collaborator's page revision. The library image is shared. */
export type LogoFrame = { zoom: number; x: number; y: number };
export const FULL_LOGO: Readonly<LogoFrame> = { zoom: 100, x: 50, y: 50 };
export const LOGO_ZOOM = { min: 50, max: 300 };

/** Position the whole source in a 3:1 card first, then apply the editor's size and alignment. */
export function logoPlacement(width: number | null, height: number | null, frame: LogoFrame = FULL_LOGO) {
  const ratio = width && height ? width / height : 3;
  const widthPercent = Math.min(1, ratio / 3) * frame.zoom;
  const heightPercent = Math.min(1, 3 / ratio) * frame.zoom;
  return {
    width: widthPercent + '%', height: heightPercent + '%',
    left: (100 - widthPercent) * frame.x / 100 + '%',
    top: (100 - heightPercent) * frame.y / 100 + '%',
  };
}
