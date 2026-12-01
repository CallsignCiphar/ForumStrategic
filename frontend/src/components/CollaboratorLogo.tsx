import type {ReactNode} from 'react';
import {logoPlacement, type LogoFrame} from '@psf/site-content';

export function CollaboratorLogo({width, height, frame, children}: {
  width: number | null; height: number | null; frame?: LogoFrame; children: ReactNode;
}) {
  return (
    <span className="relative block w-full aspect-[3/1] overflow-hidden">
      <span className="absolute block" style={logoPlacement(width, height, frame)}>{children}</span>
    </span>
  );
}
