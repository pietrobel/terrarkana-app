import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import JSZip from 'jszip';
import { buildCharacterModel } from './characterBuilder';
import { checkAccessoryIntersections } from './dressingSystem';
import { FANTASY_PORTRAITS_JPG } from '../data/fantasyPortraits';
import {
  renderCharacterPortraitDataURL,
  type PortraitResolution,
} from './portraitRenderer';
import type {
  CharacterCustomization,
  CharacterProfile,
  GLBVerificationResult,
} from '../types/character';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function exportObjectToGLBBuffer(
  object: THREE.Object3D,
  animations: THREE.AnimationClip[] = [],
): Promise<ArrayBuffer> {
  const exporter = new GLTFExporter();
  return new Promise((resolve, reject) => {
    exporter.parse(
      object,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(result);
        } else {
          reject(new Error('Esportazione binaria GLB non restituita dal parser.'));
        }
      },
      (err) => {
        reject(err instanceof Error ? err : new Error(String(err)));
      },
      {
        binary: true,
        animations,
        onlyVisible: true,
      },
    );
  });
}

export async function verifyGLBBuffer(
  buffer: ArrayBuffer,
  filename: string,
): Promise<GLBVerificationResult> {
  const loader = new GLTFLoader();
  return new Promise((resolve) => {
    loader.parse(
      buffer,
      '',
      (gltf) => {
        let meshes = 0;
        gltf.scene.traverse((child) => {
          if (child instanceof THREE.Mesh) meshes += 1;
        });
        const animations = gltf.animations.map((a) => a.name);
        resolve({
          filename,
          valid: meshes > 0 && buffer.byteLength > 0,
          bytes: buffer.byteLength,
          meshes,
          animations,
          message: `GLB verificato con Three.js GLTFLoader (${meshes} mesh, ${animations.length} animazioni).`,
        });
      },
      (error) => {
        resolve({
          filename,
          valid: false,
          bytes: buffer.byteLength,
          meshes: 0,
          animations: [],
          message: `Verifica fallita: ${String(error)}`,
        });
      },
    );
  });
}

export async function exportVerifiedSingleGLB(
  object: THREE.Object3D,
  filename: string,
  animations: THREE.AnimationClip[] = [],
): Promise<GLBVerificationResult> {
  const finalName = filename.endsWith('.glb') ? filename : `${filename}.glb`;
  const buffer = await exportObjectToGLBBuffer(object, animations);
  const report = await verifyGLBBuffer(buffer, finalName);
  if (report.valid) {
    triggerDownload(new Blob([buffer], { type: 'model/gltf-binary' }), finalName);
  }
  return report;
}

function getExportFolderName(profile: CharacterProfile): string {
  const num = String(profile.index).padStart(2, '0');
  const niceName =
    profile.id === 'viandante_grigio'
      ? 'Viandante_Grigio'
      : profile.id === 'donna_laodice'
        ? 'Donna_Laodice'
        : profile.name.replace(/\s+/g, '_');
  return `${num}_${niceName}`;
}

export function exportCharacterJSON(
  profile: CharacterProfile,
  customization: CharacterCustomization,
  portraitSize: PortraitResolution = 512,
): void {
  const baseName = profile.id;
  const folderName = getExportFolderName(profile);
  const payload = {
    application: 'Sommaterra – Terrarkana 3D Character Creator',
    exportedAt: new Date().toISOString(),
    id: profile.id,
    index: profile.index,
    name: customization.customName?.trim() || profile.name,
    canonicalName: profile.name,
    role: profile.role,
    category: profile.category,
    description: profile.description,
    assets: {
      model: `${baseName}.glb`,
      portrait: `${baseName}.png`,
      portrait2D: `${baseName}.jpg`,
      info: 'character-info.json',
      folder: `Sommaterra_Characters/${folderName}`,
      portraitFormat: `PNG RGBA trasparente ${portraitSize}x${portraitSize}`,
    },
    coordinateSystem: { up: 'Y', forward: '+Z', origin: 'foot_base_y0' },
    animationIds: ['Idle', 'Walk', 'Run', 'Talk', 'Greeting', 'Turn'],
    character: profile,
    customization,
  };
  triggerDownload(
    new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }),
    `${baseName}_info.json`,
  );
}

export function exportCanvasPNG(canvas: HTMLCanvasElement, filename: string): void {
  canvas.toBlob((blob) => {
    if (!blob) return;
    triggerDownload(blob, filename.endsWith('.png') ? filename : `${filename}.png`);
  }, 'image/png');
}

function dataURLToBlob(dataURL: string): Blob {
  const [header, base64] = dataURL.split(',');
  const mime = header.match(/:(.*?);/)?.[1] || 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

const CATEGORY_LABEL: Record<string, string> = {
  protagonisti: 'Protagonista di Terrarkana',
  principale: 'Personaggio del gioco principale',
  preludio: 'Personaggio del Preludio',
};

export async function exportAllCharactersZIP(
  profiles: CharacterProfile[],
  customizations: Record<string, CharacterCustomization>,
  onProgress?: (current: number, total: number, name: string) => void,
  portraitSize: PortraitResolution = 512,
): Promise<GLBVerificationResult[]> {
  const zip = new JSZip();
  const rootFolder = zip.folder('Sommaterra_Characters') ?? zip;
  const fantasyFolder = rootFolder.folder('Ritratti_Fantasy_2D');
  const reports: GLBVerificationResult[] = [];

  rootFolder.file(
    'README_TERRARKANA.txt',
    [
      'SOMMATTERRA – TERRARKANA 3D CHARACTER CREATOR - PACCHETTO 13 PERSONAGGI',
      '=======================================================================',
      '',
      'Struttura delle cartelle (Fase 11):',
      'Sommaterra_Characters/',
      '  01_Nira/ ... 13_Donna_Laodice/',
      '    - character.glb : Modello 3D binario verificato con materiali PBR, ancoraggi e 6 animazioni.',
      `    - portrait.png : Ritratto 2D trasparente (${portraitSize}x${portraitSize} RGBA) renderizzato dal modello 3D.`,
      '    - character-info.json : Metadati completi (nome, ruolo, altezza, palette, ancoraggi, vestizione, controlli).',
      '  Ritratti_Fantasy_2D/',
      '    - <id>.jpg : Ritratti illustrati 2D fantasy (JPEG opzionali, tutti i 13 personaggi).',
      '',
      'Specifiche tecniche compatibili con Three.js e Blender:',
      '- Sistema coordinate: Y-Up, fronte verso +Z.',
      '- Punto di origine: (0, 0, 0) alla base esatta dei piedi/zampe.',
      '- Animazioni incluse: Idle, Walk, Run, Talk, Greeting, Turn.',
      '- Protagonisti (01-03): Nira, Aren, Timo.',
      '- Gioco principale (04-10): Eldrin, Ilde, Ismara, Nereo, Pelagio, Aurelia, Viandante Grigio (con cappuccio / Aurel senza cappuccio).',
      '- Preludio (11-13): Tessa, Ermete, Donna Laodice.',
      '- Regola barba: presente solo su Eldrin, Nereo, Pelagio ed Ermete.',
    ].join('\n'),
  );

  for (let i = 0; i < profiles.length; i++) {
    const profile = profiles[i];
    const cust = customizations[profile.id];
    onProgress?.(i + 1, profiles.length, profile.name);

    const folderName = getExportFolderName(profile);
    const baseName = profile.id;
    const folder = rootFolder.folder(folderName);
    if (!folder) continue;

    const built = buildCharacterModel(profile, cust, 2);
    try {
      const clips = Object.values(built.clips);
      const buffer = await exportObjectToGLBBuffer(built.root, clips);
      const report = await verifyGLBBuffer(buffer, `Sommaterra_Characters/${folderName}/character.glb`);
      reports.push(report);
      folder.file('character.glb', buffer);

      // Always render a fresh transparent portrait directly from the live 3D customization
      const pngUrl = renderCharacterPortraitDataURL(profile, cust, { size: portraitSize });
      if (pngUrl) {
        folder.file('portrait.png', dataURLToBlob(pngUrl));
      }

      // Store illustrated 2D fantasy JPEG portrait cleanly in Ritratti_Fantasy_2D/
      const fantasyUrl = FANTASY_PORTRAITS_JPG[profile.id];
      let hasFantasyJpg = false;
      if (fantasyUrl && fantasyFolder) {
        try {
          const resp = await fetch(fantasyUrl);
          if (resp.ok) {
            fantasyFolder.file(`${baseName}.jpg`, await resp.blob());
            hasFantasyJpg = true;
          }
        } catch {
          // Ignore fetch failure
        }
      }

      const intersections = checkAccessoryIntersections(built.root, profile, cust);
      const categoryLabel = CATEGORY_LABEL[profile.category ?? 'principale'] ?? 'Terrarkana';
      const characterInfo = {
        id: profile.id,
        index: profile.index,
        name: cust.customName?.trim() || profile.name,
        canonicalName: profile.name,
        role: profile.role,
        category: profile.category,
        categoryLabel,
        ageLabel: profile.ageLabel,
        height: cust.proportions.height,
        canonical: profile.canonical,
        faction: profile.faction,
        description: profile.description,
        traits: profile.traits,
        palette: cust.palette,
        materials: {
          shader: 'MeshStandardMaterial (PBR)',
          flatShading: cust.flatShading,
          textured: true,
        },
        clothing: {
          outfit: cust.outfit,
          cloak: cust.cloak,
          showCloak: cust.showCloak,
          headwear: cust.headwear,
          hairStyle: cust.hairStyle,
          beard: cust.beard,
        },
        accessories: {
          prop: cust.prop,
          showProp: cust.showProp,
          satchel: Boolean(profile.satchel),
          backpack: Boolean(profile.backpack),
          scrollTube: Boolean(profile.scrollTube),
          keyRing: Boolean(profile.keyRing),
          showGlasses: cust.showGlasses,
        },
        anchors: built.root.userData.anchors ?? {},
        dressingConfig: cust.dressingConfig ?? {},
        accessoryTransforms: cust.accessoryTransforms ?? {},
        qualityLevel: cust.qualityLevel,
        assets: {
          folder: `Sommaterra_Characters/${folderName}`,
          model: 'character.glb',
          portrait: 'portrait.png',
          ...(hasFantasyJpg ? { portrait2D: `../Ritratti_Fantasy_2D/${baseName}.jpg` } : {}),
          info: 'character-info.json',
          portraitResolution: { width: portraitSize, height: portraitSize, alpha: true },
        },
        stats: built.stats,
        animations: ['Idle', 'Walk', 'Run', 'Talk', 'Greeting', 'Turn'],
        intersections,
        verification: report,
        customization: cust,
      };
      folder.file('character-info.json', JSON.stringify(characterInfo, null, 2));
    } finally {
      built.dispose();
    }
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(zipBlob, `Sommaterra_Characters_13_${portraitSize}px.zip`);
  return reports;
}
