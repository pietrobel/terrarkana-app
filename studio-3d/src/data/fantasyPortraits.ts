import niraPortrait from '../assets/images/nira_fantasy_portrait_1798027622018.jpg';
import arenPortrait from '../assets/images/aren_fantasy_portrait_1798027624723.jpg';
import timoPortrait from '../assets/images/timo_fantasy_portrait_1798027623552.jpg';
import eldrinPortrait from '../assets/images/eldrin_human_portrait_1798111134692.jpg';
import ildePortrait from '../assets/images/ilde_waist_portrait_1798111134911.jpg';
import ismaraPortrait from '../assets/images/ismara_orb_portrait_1798111136461.jpg';
import nereoPortrait from '../assets/images/nereo_sailor_portrait_1798111135251.jpg';
import pelagioPortrait from '../assets/images/pelagio_fantasy_portrait_1798027988758.jpg';
import aureliaPortrait from '../assets/images/aurelia_fantasy_portrait_1798027988354.jpg';
import viandanteGrigioPortrait from '../assets/images/viandante_lantern_portrait_1798111136579.jpg';
import tessaPortrait from '../assets/images/tessa_fantasy_portrait_1798027988831.jpg';
import ermetePortrait from '../assets/images/ermete_keeper_portrait_1798111137874.jpg';
import donnaLaodicePortrait from '../assets/images/donna_laodice_portrait_1798027990376.jpg';

/**
 * Hand-painted 2D fantasy portraits (non-polygonal) for all canonical
 * Terrarkana characters based on their standard design.
 */
export const FANTASY_PORTRAITS_JPG: Record<string, string> = {
  nira: niraPortrait,
  aren: arenPortrait,
  timo: timoPortrait,
  eldrin: eldrinPortrait,
  ilde: ildePortrait,
  ismara: ismaraPortrait,
  nereo: nereoPortrait,
  pelagio: pelagioPortrait,
  aurelia: aureliaPortrait,
  viandante_grigio: viandanteGrigioPortrait,
  tessa: tessaPortrait,
  ermete: ermetePortrait,
  donna_laodice: donnaLaodicePortrait,
  callisto: '/assets/sprites/callisto_ritratto.png',
};

export function hasFantasyPortrait(id: string): boolean {
  return Boolean(FANTASY_PORTRAITS_JPG[id]);
}

export async function downloadFantasyPortraitJPG(
  id: string,
  index: number,
): Promise<boolean> {
  const url = FANTASY_PORTRAITS_JPG[id];
  if (!url) return false;
  try {
    const res = await fetch(url);
    if (!res.ok) return false;
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objUrl;
    link.download = `${id}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(objUrl), 2000);
    return true;
  } catch {
    return false;
  }
}
