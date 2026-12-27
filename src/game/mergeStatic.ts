import * as THREE from 'three';

const TRAITS = ['position', 'normal', 'uv', 'uv1', 'color'];
const reached = new THREE.Matrix4(), toRoot = new THREE.Matrix4(), turn = new THREE.Matrix3();
/** The numbers of an attribute, whatever they are stored as. */
function plain(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): Float32Array {
  const n = a.count * a.itemSize;
  if (a.array instanceof Float32Array && !(a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute && a.array.length === n) return a.array;
  const out = new Float32Array(n);
  for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = a.getComponent(i, c);
  return out;
}

/** Can this mesh be poured together with others without anyone seeing a difference? */
function still(o: THREE.Object3D): o is THREE.Mesh<THREE.BufferGeometry, THREE.Material> {
  const m = o as THREE.Mesh;
  if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || m.children.length) return false;
  // Flames flicker one by one, transparent things are sorted one by one
  if (m.name === 'animated_flame' || Array.isArray(m.material) || m.material.transparent || m.renderOrder !== 0) return false;
  const g = m.geometry, a = g.attributes;
  return !!a.position && !!a.normal && Object.keys(a).every((k) => TRAITS.includes(k)) && !Object.keys(g.morphAttributes).length && g.drawRange.start === 0 && g.drawRange.count === Infinity;
}
/** One mesh for all that share a material within a block of the map. The picture stays the same, the graphics card is
 * called tens of times instead of a thousand. Shared geometries are only read; the new ones belong to `root`.
 * Call it before the first frame, while nothing of `root` is on the card yet. */
export function mergeStatic(root: THREE.Group, block: number): { before: number; after: number } {
  root.updateMatrixWorld(true);
  toRoot.copy(root.matrixWorld).invert();
  const groups = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]>();
  root.traverseVisible((o) => {
    if (!still(o)) return;
    const e = reached.multiplyMatrices(toRoot, o.matrixWorld).elements;
    const kinds = TRAITS.map((k) => o.geometry.attributes[k]?.itemSize ?? 0).join('');
    const key = [o.material.uuid, kinds, o.castShadow, o.receiveShadow, Math.floor(e[12] / block), Math.floor(e[14] / block)].join('|');
    const list = groups.get(key);
    if (list) list.push(o);
    else groups.set(key, [o]);
  });
  let before = 0, after = 0;
  for (const list of groups.values()) {
    before += list.length;
    after++;
    if (list.length < 2) continue;
    const first = list[0], names = TRAITS.filter((k) => first.geometry.attributes[k]);
    let vertices = 0, corners = 0;
    for (const m of list) {
      vertices += m.geometry.attributes.position.count;
      corners += m.geometry.index?.count ?? m.geometry.attributes.position.count;
    }
    const out = names.map((k) => new Float32Array(vertices * first.geometry.attributes[k].itemSize));
    const index = vertices > 65535 ? new Uint32Array(corners) : new Uint16Array(corners);
    let at = 0, corner = 0;
    for (const m of list) {
      const g = m.geometry, count = g.attributes.position.count;
      reached.multiplyMatrices(toRoot, m.matrixWorld);
      turn.getNormalMatrix(reached);
      names.forEach((k, n) => {
        const a = g.attributes[k], size = a.itemSize, to = out[n];
        const from = plain(a), start = at * size;
        if (k === 'position' || k === 'normal') {
          const spot = k === 'position', t: number[] = (spot ? reached : turn).elements, w = spot ? 4 : 3;
          for (let i = 0; i < count * 3; i += 3) {
            const x = from[i], y = from[i + 1], z = from[i + 2];
            let X = t[0] * x + t[w] * y + t[2 * w] * z, Y = t[1] * x + t[w + 1] * y + t[2 * w + 1] * z, Z = t[2] * x + t[w + 2] * y + t[2 * w + 2] * z;
            if (spot) {
              X += t[12];
              Y += t[13];
              Z += t[14];
            } else {
              const long = Math.sqrt(X * X + Y * Y + Z * Z) || 1;
              X /= long;
              Y /= long;
              Z /= long;
            }
            to[start + i] = X;
            to[start + i + 1] = Y;
            to[start + i + 2] = Z;
          }
        } else to.set(from, start);
      });
      const ix = g.index, n = ix?.count ?? count, mirrored = reached.determinant() < 0;
      for (let i = 0; i < n; i++) {
        const j = mirrored ? i - (i % 3) + (2 - (i % 3)) : i;
        index[corner + i] = at + (ix ? ix.getX(j) : j);
      }
      at += count;
      corner += n;
    }
    const g = new THREE.BufferGeometry();
    names.forEach((k, n) => g.setAttribute(k, new THREE.BufferAttribute(out[n], first.geometry.attributes[k].itemSize)));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    const mesh = new THREE.Mesh(g, first.material);
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    mesh.name = 'merged';
    for (const m of list) m.removeFromParent();
    root.add(mesh);
  }
  // Groups left empty would still be walked through in every frame
  const empty = (o: THREE.Object3D): boolean => {
    for (const c of [...o.children]) if (empty(c)) o.remove(c);
    return o.type === 'Group' && !o.children.length && !o.name;
  };
  for (const c of [...root.children]) if (empty(c)) root.remove(c);
  return { before, after };
}
