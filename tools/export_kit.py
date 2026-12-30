"""Turn a modeller's piece set into the game's kit.json, the same shape as the cloister's and the churchyard's,
so that unpack() in src/game/cloisterView.ts reads it. The file is checked first (tools/kit_check.py) and nothing
is written while there is an error.

The file:  x east, -y south, z up, metres; one collection dil_<family>_<name> per piece; materials by their names.
The game:  x east, y up, z south. A turn, not a mirror, so the faces keep their winding.

Writes kit.json (geometry and shading) and info.json (size, triangles, hinge points and heights of each piece).

Run with the Blender module (pip install bpy):
    python3 tools/export_kit.py Family.blend src/assets/subterraneum/<set> --spec tools/kit_specs/<family>.json
The cloister and the churchyard keep their own exporters: their models have south on +y.
"""
import base64, collections, json, math, os, struct, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit_check
from mathutils import Vector
from mathutils.bvhtree import BVHTree

RAYS, REACH = 28, 1.6
UNSHADED = ('glass', 'flame', 'water')


def game(v):
    return Vector((v.x, v.z, -v.y))


def cut(t, out):
    """Halve long triangles so that the shading has somewhere to go."""
    e = [(t[(i + 1) % 3] - t[i]).length for i in range(3)]
    i = max(range(3), key=lambda k: e[k])
    area = (t[1] - t[0]).cross(t[2] - t[0]).length
    if e[i] <= 1.7 or area / e[i] < 0.45:
        out.append(t)
        return
    a, b, c = t[i], t[(i + 1) % 3], t[(i + 2) % 3]
    m = (a + b) / 2
    cut([a, m, c], out)
    cut([m, b, c], out)


def triangles(piece, lifted):
    """Material -> triangles in game space, faces outward."""
    result = collections.defaultdict(list)
    for body in piece['bodies']:
        v = [game(p) for p in body['co']]
        own = [([v[i] for i in t], m) for _, t, m in body['tris']]
        if kit_check.closed(body):
            if kit_check.volume(body) < 0:
                own = [([t[0], t[2], t[1]], m) for t, m in own]
        else:
            own = own + [([t[0], t[2], t[1]], m) for t, m in own]
        for t, m in own:
            n = (t[1] - t[0]).cross(t[2] - t[0])
            if n.length < 1e-7:
                continue
            if not lifted and n.normalized().y < -0.9 and max(q.y for q in t) < 0.02:
                continue    # underside lying on the floor
            small = []
            cut(t, small)
            result[m] += small
    return result


def directions(n):
    t = Vector((1, 0, 0)) if abs(n.x) < 0.9 else Vector((0, 1, 0))
    u = n.cross(t).normalized()
    w = n.cross(u)
    for i in range(RAYS):
        r = math.sqrt((i + .5) / RAYS)
        phi = i * 2.399963
        yield u * (r * math.cos(phi)) + w * (r * math.sin(phi)) + n * math.sqrt(max(0, 1 - r * r))


def pack(tri, rule, width):
    """Shade the piece by itself (its neighbours too when it repeats, the floor when it stands on it) and pack it."""
    world = [t for lst in tri.values() for t in lst]
    if rule.get('tile'):
        world += [[q + Vector((d, 0, 0)) for q in t] for d in (-width, width) for t in world]
    if not rule.get('lifted'):
        a, b, c, d = (Vector((x, 0, z)) for x, z in ((-12, -12), (12, -12), (12, 12), (-12, 12)))
        world += [[a, b, c], [a, c, d]]
    verts = [q for t in world for q in t]
    tree = BVHTree.FromPolygons(verts, [(i, i + 1, i + 2) for i in range(0, len(verts), 3)], epsilon=0.0)

    packed = {}
    for material in sorted(tri):
        seen, pos, col, index = {}, bytearray(), bytearray(), []
        for t in tri[material]:
            n = (t[1] - t[0]).cross(t[2] - t[0]).normalized()
            centre = (t[0] + t[1] + t[2]) / 3
            for q in t:
                light = 1.0
                if material not in UNSHADED:
                    start = q + (centre - q) * 0.12 + n * 0.02
                    hit = 0.0
                    for d in directions(n):
                        found = tree.ray_cast(start, d, REACH)
                        if found[0] is not None:
                            hit += 1 - 0.5 * found[3] / REACH
                    light = 0.55 + 0.45 * max(0.0, 1 - hit / RAYS)
                shade = int(round(max(0, min(1, light)) * 31)) * 255 // 31
                at = tuple(int(round(v * 500)) for v in q)
                key = (at, shade, round(n.x, 2), round(n.y, 2), round(n.z, 2))
                i = seen.get(key)
                if i is None:
                    i = seen[key] = len(seen)
                    pos += struct.pack('<3h', *at)
                    col.append(shade)
                index.append(i)
        if len(seen) >= 65536:
            raise SystemExit('too many vertices in one material of one piece: ' + material)
        packed[material] = {'p': base64.b64encode(bytes(pos)).decode(), 's': base64.b64encode(bytes(col)).decode(),
                            'i': base64.b64encode(struct.pack('<%dH' % len(index), *index)).decode()}
    return packed


def tidy(value):
    if isinstance(value, (list, tuple)):
        return [tidy(v) for v in value]
    return round(value, 4) + 0.0 if isinstance(value, float) else value


def main():
    args, spec = kit_check.arguments(extra=('outdir',))
    pieces, errors, warnings = kit_check.check(args.blend, spec)
    kit_check.report(pieces, errors, warnings)
    if errors:
        print('nothing written')
        return 1

    rules = (spec or {}).get('pieces', {})
    order = [n for n in rules if n in pieces] + sorted(n for n in pieces if n not in rules)
    kit, info, total = {}, {}, 0
    for name in order:
        piece, rule = pieces[name], rules.get(name, {})
        lo, hi, _ = kit_check.measure(piece)
        tri = triangles(piece, rule.get('lifted'))
        kit[name] = pack(tri, rule, hi.x - lo.x)
        count = sum(len(lst) for lst in tri.values())
        total += count
        # points (osa_) go to game axes, heights (vyska_) stay as they are
        extras = {k: tidy([v[0], v[2], -v[1]] if k.startswith('osa_') else v) for k, v in sorted(piece['extras'].items())}
        info[name] = {'size': tidy([hi.x - lo.x, hi.z - lo.z, hi.y - lo.y]), 'triangles': count, **extras}

    os.makedirs(args.outdir, exist_ok=True)
    with open(os.path.join(args.outdir, 'kit.json'), 'w', encoding='utf-8') as handle:
        json.dump(kit, handle, separators=(',', ':'))
    with open(os.path.join(args.outdir, 'info.json'), 'w', encoding='utf-8') as handle:
        json.dump(info, handle, indent=1)
        handle.write('\n')
    print('written %d pieces, %d triangles to %s' % (len(kit), total, args.outdir))
    return 0


if __name__ == '__main__':
    sys.exit(main())
