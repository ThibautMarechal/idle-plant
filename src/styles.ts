import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * La direction artistique du jeu : la bande dessinée. Contours encrés, aplats vifs et ombrage en trois tons.
 * L'interface prend le même habillage (attribut `data-style="bd"` sur <body>).
 */
export interface ArtStyle {
  id: string;
  /** Retouche de chaque couleur : [saturation ×, éclaircissement 0..1]. */
  tint: [number, number];
  hemi: number;
  sun: number;
  shadowRadius: number;
  /** Contour encré, en fraction de l'écran. */
  outline: number;
}

const BD: ArtStyle = { id: 'bd', tint: [1.22, 0.03], hemi: 1, sun: 1, shadowRadius: 1.2, outline: 0.0085 };
/** Épaisseur du trait autour des plantes : plus fine, pour que les petites feuilles ne se noient pas dans l'encre. */
const FINE = 0.0052;
const flat = new Map<number, THREE.Material>();
const round = new Map<number, THREE.Material>();
const inks = new Map<number, THREE.Color>();
let ramp: THREE.DataTexture | null = null;

export function artStyle(): ArtStyle {
  return BD;
}

/** Couleur d'une matière une fois passée par la palette du style. Partagée : ne pas la modifier. */
export function inkColor(color: number): THREE.Color {
  let c = inks.get(color);
  if (c) return c;
  c = new THREE.Color(color);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, Math.min(1, hsl.s * BD.tint[0]), hsl.l + (1 - hsl.l) * BD.tint[1]);
  inks.set(color, c);
  return c;
}
/** Couleur CSS d'une teinte passée par la palette du style : pour peindre une texture assortie aux matières. */
export function styleCss(color: number): string {
  return '#' + inkColor(color).getHexString();
}
function toonRamp(): THREE.DataTexture {
  if (!ramp) {
    ramp = new THREE.DataTexture(new Uint8Array([20, 20, 20, 255, 150, 150, 150, 255, 255, 255, 255, 255, 255, 255, 255, 255]), 4, 1, THREE.RGBAFormat);
    ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
    ramp.needsUpdate = true;
  }
  return ramp;
}
/** Réglages communs du trait imprimé : force de la trame de points et taille d'une maille, en pixels d'écran. */
const PRINT = { uDots: { value: 0.16 }, uCell: { value: 7 } };
/** Règle la trame sur la densité de l'écran. 0 la supprime (petites images, appareils lents). */
export function setPrint(dots: number, cell = PRINT.uCell.value): void {
  PRINT.uDots.value = dots;
  PRINT.uCell.value = cell;
}
/** Ombres imprimées : une trame de points, comme sur le papier, là où la lumière directe n'arrive pas. */
function printed(m: THREE.Material, glow = 0): THREE.Material {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDots = PRINT.uDots;
    sh.uniforms.uCell = PRINT.uCell;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uDots;\nuniform float uCell;')
      .replace('#include <opaque_fragment>', `
        float direct = dot(reflectedLight.directDiffuse, vec3(0.3333)) / max(0.02, dot(diffuseColor.rgb, vec3(0.3333)));
        vec2 cell = mat2(0.7071, -0.7071, 0.7071, 0.7071) * gl_FragCoord.xy / uCell;
        float dotR = length(fract(cell) - 0.5);
        float shadeAmt = 1.0 - smoothstep(0.02, 0.3, direct);
        outgoingLight *= 1.0 - uDots * shadeAmt * (1.0 - smoothstep(0.26, 0.36, dotR));
        ${glow ? `outgoingLight += diffuseColor.rgb * ${glow.toFixed(2)};` : ''}
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'bd' + glow;
  return m;
}
function toon(params: THREE.MeshToonMaterialParameters, faceted: boolean): THREE.Material {
  const t = new THREE.MeshToonMaterial({ ...params, gradientMap: toonRamp() });
  (t as unknown as { flatShading: boolean }).flatShading = faceted;
  return printed(t);
}
/** Matière portant une texture (pot peint au pinceau). */
export function matMap(map: THREE.Texture): THREE.Material {
  return toon({ map }, false);
}

/**
 * Matière d'une couleur, à facettes. Elle est partagée par tous les objets de cette couleur :
 * la cloner avant de la teinter pour un seul objet.
 */
export function mat(color: number): THREE.Material {
  let m = flat.get(color);
  if (!m) { m = toon({ color: inkColor(color) }, true); m.userData.bake = 'flat'; flat.set(color, m); }
  return m;
}
/** La même, lissée : pour ce qui est rond. */
export function soft(color: number): THREE.Material {
  let m = round.get(color);
  if (!m) { m = toon({ color: inkColor(color) }, false); m.userData.bake = 'soft'; round.set(color, m); }
  return m;
}
let paint: THREE.Material | null = null;
/** Matière des modèles sculptés, dont la couleur est portée par les sommets. */
export function paintMat(): THREE.Material {
  if (!paint) {
    paint = toon({ vertexColors: true }, false);
    paint.userData.outlineParameters = { thickness: FINE };
  }
  return paint;
}

const leafy = new Map<THREE.Material, THREE.Material>();
/**
 * Plante vue de loin, dans la serre : un trait plus fin et vert sombre, et des feuilles qui laissent passer la lumière.
 * Sans cela l'encre et les ombres couvrent les petites feuilles, et tout vire au brun.
 */
export function airy(root: THREE.Group): THREE.Group {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh, m = mesh.material as THREE.Material | undefined;
    if (!mesh.isMesh || !m || !(m as THREE.MeshToonMaterial).isMeshToonMaterial) return;
    let twin = leafy.get(m);
    if (!twin) {
      twin = printed(m.clone(), 0.3);
      twin.userData = { ...m.userData, outlineParameters: { thickness: 0.0026, color: [0.07, 0.15, 0.1] } };
      leafy.set(m, twin); leafy.set(twin, twin);
    }
    mesh.material = twin;
  });
  return root;
}

const faded = new Map<THREE.Material, THREE.Material>();
/** La même matière, salie par les années. */
export function worn(m: THREE.Material): THREE.Material {
  let w = faded.get(m);
  if (!w) { w = printed(m.clone()); (w as THREE.MeshToonMaterial).color.multiply(new THREE.Color(0xb09a7c)); w.userData = { ...m.userData }; faded.set(m, w); }
  return w;
}

const vertexed: Partial<Record<'flat' | 'soft', THREE.Material>> = {};
/** Fond tous les objets fixes d'un groupe en deux ou trois modèles : même image, bien moins d'appels de dessin. */
export function bake(root: THREE.Object3D, far = false): void {
  finish(root);
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), v = new THREE.Vector3();
  const lots = new Map<string, { pos: number[]; nor: number[]; col: number[]; idx: number[] }>(), gone: THREE.Mesh[] = [];
  const visit = (o: THREE.Object3D) => {
    if (o !== root && Object.keys(o.userData).some((k) => LIVE.has(k))) return;
    const mesh = o as THREE.Mesh, mt = mesh.material as THREE.MeshToonMaterial | undefined;
    if (mesh.isMesh && mt && !mesh.children.length && (mt.userData.bake || mt === paint)) {
      const key = (mt === paint ? 'fine' : mt.userData.bake) + (mesh.castShadow ? '1' : '0') + (mesh.receiveShadow ? '1' : '0');
      let lot = lots.get(key);
      if (!lot) { lot = { pos: [], nor: [], col: [], idx: [] }; lots.set(key, lot); }
      const g = mesh.geometry, p = g.getAttribute('position'), n = g.getAttribute('normal'), c = g.getAttribute('color'), base = lot.pos.length / 3;
      m4.multiplyMatrices(inv, mesh.matrixWorld);
      n3.getNormalMatrix(m4);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m4); lot.pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize(); lot.nor.push(v.x, v.y, v.z);
        if (c) lot.col.push(c.getX(i), c.getY(i), c.getZ(i)); else lot.col.push(mt.color.r, mt.color.g, mt.color.b);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) lot.idx.push(base + g.index.getX(i));
      else for (let i = 0; i < p.count; i++) lot.idx.push(base + i);
      gone.push(mesh);
      return;
    }
    o.children.forEach(visit);
  };
  visit(root);
  for (const m of gone) m.removeFromParent();
  for (const [key, lot] of lots) {
    const g = new THREE.BufferGeometry(), kind = key.slice(0, 4);
    g.setAttribute('position', new THREE.Float32BufferAttribute(lot.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(lot.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(lot.col, 3));
    g.setIndex(lot.idx);
    const mm = far ? distant(kind === 'flat') : kind === 'fine' ? paintMat() : (vertexed[kind as 'flat' | 'soft'] ??= toon({ vertexColors: true }, kind === 'flat'));
    const mesh = new THREE.Mesh(g, mm);
    mesh.castShadow = key[4] === '1';
    mesh.receiveShadow = key[5] === '1';
    mesh.userData.raw = true;
    root.add(mesh);
  }
}
const FAR: { flat?: THREE.Material; soft?: THREE.Material } = {};
/** Le paysage au loin : trait fin et sans trame, pour que le regard reste dans la serre. */
function distant(faceted: boolean): THREE.Material {
  const k = faceted ? 'flat' : 'soft';
  if (!FAR[k]) {
    const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp() });
    (m as unknown as { flatShading: boolean }).flatShading = faceted;
    m.userData.outlineParameters = { thickness: 0.0028, color: [0.16, 0.2, 0.32] };
    FAR[k] = m;
  }
  return FAR[k]!;
}
let vapor: THREE.MeshBasicMaterial | null = null;
/** Matière des nuages : couleur posée à plat, qui suit l'heure du jour. */
export function cloudMat(): THREE.MeshBasicMaterial {
  if (!vapor) {
    vapor = new THREE.MeshBasicMaterial({ vertexColors: true });
    vapor.userData.outlineParameters = { thickness: 0.0035, color: [0.4, 0.5, 0.72] };
  }
  return vapor;
}
/** Marques des objets qui bougent ou se cachent : ils restent à part. */
const LIVE = new Set(['live', 'water', 'door', 'ext', 'plot', 'flutter', 'sunray', 'soil', 'drift', 'spin', 'hide']);

const merged = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
const done = new WeakSet<THREE.BufferGeometry>();

/** Fusionne les sommets d'un modèle pour que le contour encré reste continu aux arêtes. */
export function finish<T extends THREE.Object3D>(root: T): T {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mm = mesh.material as THREE.Material;
    if (mm.transparent) mm.userData.outlineParameters = { visible: false };
    if (mesh.userData.raw || done.has(mesh.geometry)) return;
    let g = merged.get(mesh.geometry);
    if (!g) {
      const src = mesh.geometry.clone();
      src.deleteAttribute('uv');
      src.deleteAttribute('normal');
      g = mergeVertices(src, 1e-4);
      g.computeVertexNormals();
      done.add(g);
      merged.set(mesh.geometry, g);
    }
    mesh.geometry = g;
  });
  return root;
}
