"""Check a modeller's piece set before it goes into the game.

One collection dil_<family>_<name> is one piece, modelled around its own middle on the floor: x east, -y south,
z up, metres. An error stops the export (tools/export_kit.py), a warning does not.

Run with the Blender module (pip install bpy):
    python3 tools/kit_check.py Family.blend [--spec tools/kit_specs/family.json]
Exit code 1 when there is an error.

A spec lists the pieces of a family: "size" [width x, depth y, height z]; "tris" (budget, 1500 unless said);
"tile" (the piece repeats along x, so its width has to be exact); "lifted" (stands above the floor in the game);
"needs" (custom properties the game cannot do without).
"""
import argparse, itertools, json, re, sys
import bpy
from mathutils import Vector

MATERIALS = ('trim', 'wall', 'base', 'wood', 'iron', 'roof', 'soil', 'dark', 'glass', 'flame', 'water')
NAME = re.compile(r'^dil_([a-z0-9]+)_([a-z0-9_]+)$')
BUDGET = 1500          # triangles of a repeated piece
REACH = 65.0           # metres: positions are kept in 16 bits, one step being 2 mm
SIZE_SLACK = 0.05      # metres a piece may differ from its spec before it is worth a word
PLANE_SLACK = 0.0005   # metres: faces this close count as one plane
GRID = 500             # steps per metre in kit.json; faces up to NEAR apart can fall into one plane on it
NEAR = 0.0025
OVERLAP = 2e-4         # square metres of overlap that can be seen


def components(count, faces):
    """Vertex index -> id of the separate body it belongs to."""
    par = list(range(count))

    def root(a):
        while par[a] != a:
            par[a] = par[par[a]]
            a = par[a]
        return a
    for f in faces:
        for i in f[1:]:
            a, b = root(f[0]), root(i)
            if a != b:
                par[a] = b
    return [root(i) for i in range(count)]


def read(path):
    """Open the file and return (pieces, errors, warnings) about the file as a whole."""
    bpy.ops.wm.open_mainfile(filepath=path, use_scripts=False, load_ui=False)
    errors, warnings, pieces, taken = [], [], {}, set()
    scene, graph = bpy.context.scene, bpy.context.evaluated_depsgraph_get()
    for o in scene.objects:
        if o.type in ('LIGHT', 'CAMERA'):
            errors.append('%s: %ss do not belong in a piece file' % (o.name, o.type.lower()))
    images = [i.name for i in bpy.data.images if i.type not in ('RENDER_RESULT', 'COMPOSITING')]
    if images:
        warnings.append('textures are ignored: %s' % ', '.join(images[:5]))

    for c in sorted(bpy.data.collections, key=lambda c: c.name):
        if not c.name.startswith('dil_'):
            continue
        match = NAME.match(c.name)
        if not match:
            errors.append('%s: a piece is called dil_<family>_<name>, small letters without accents' % c.name)
            taken.update(o.name for o in c.all_objects)
            continue
        piece = dict(family=match.group(1), name=match.group(2), bodies=[], uv=False, extras={}, errors=[], warnings=[])
        for holder in [c] + sorted(c.all_objects, key=lambda o: o.name):
            for key in holder.keys():
                if key.startswith(('osa_', 'vyska_')):
                    value = holder[key]
                    piece['extras'][key] = list(value) if hasattr(value, '__len__') else value
        for o in sorted(c.all_objects, key=lambda o: o.name):
            taken.add(o.name)
            if o.type in ('CURVE', 'SURFACE', 'FONT', 'META'):
                piece['errors'].append('%s is a %s, only meshes are exported' % (o.name, o.type.lower()))
            if o.type != 'MESH':
                continue
            if o.hide_render:
                piece['warnings'].append('%s is hidden in render and left out' % o.name)
                continue
            shown = o.evaluated_get(graph)
            mesh = shown.to_mesh()
            mesh.calc_loop_triangles()
            world = shown.matrix_world
            co = [world @ v.co for v in mesh.vertices]
            slots = [s.material.name if s.material else None for s in shown.material_slots]
            faces = [list(p.vertices) for p in mesh.polygons]
            paint = [slots[p.material_index] if p.material_index < len(slots) else None for p in mesh.polygons]
            tris = [(t.polygon_index, list(t.vertices)) for t in mesh.loop_triangles]
            piece['uv'] |= bool(mesh.uv_layers)
            body = components(len(co), faces)
            found = {}
            for i, f in enumerate(faces):
                b = found.setdefault(body[f[0]], dict(object=o.name, co=co, faces=[], paint=[], tris=[]))
                b['faces'].append(f)
                b['paint'].append(paint[i])
            for polygon, t in tris:
                found[body[faces[polygon][0]]]['tris'].append(((o.name, polygon), t, paint[polygon]))
            piece['bodies'] += found.values()
            shown.to_mesh_clear()
        if not piece['bodies']:
            errors.append('%s: no mesh in the collection' % c.name)
            continue
        pieces[piece['name']] = piece
    for o in scene.objects:
        if o.type == 'MESH' and o.name not in taken:
            errors.append('%s: mesh outside every dil_ collection' % o.name)
    if not pieces:
        errors.append('no dil_<family>_<name> collection found')
    return pieces, errors, warnings


def points(body):
    return [body['co'][i] for i in sorted({i for f in body['faces'] for i in f})]


def box(pts):
    return (Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)]))


def closed(body):
    """Every edge between exactly two faces."""
    edges = {}
    for f in body['faces']:
        for a, b in zip(f, f[1:] + f[:1]):
            key = (min(a, b), max(a, b))
            edges[key] = edges.get(key, 0) + 1
    return all(n == 2 for n in edges.values())


def volume(body):
    """Signed, about the middle of the body; negative means it is inside out."""
    pts = points(body)
    mid = sum(pts, Vector()) / len(pts)
    co = body['co']
    return sum((co[a] - mid).dot((co[b] - mid).cross(co[c] - mid)) for _, (a, b, c), _m in body['tris']) / 6


def clip(subject, clipper):
    """Convex polygon cut by a convex counter-clockwise one, both flat."""
    def inside(p, a, b):
        return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= -1e-9

    def cross_at(p, q, a, b):
        dx1, dy1, dx2, dy2 = q[0] - p[0], q[1] - p[1], b[0] - a[0], b[1] - a[1]
        d = dx1 * dy2 - dy1 * dx2
        t = ((a[0] - p[0]) * dy2 - (a[1] - p[1]) * dx2) / d if abs(d) > 1e-12 else 0
        return (p[0] + t * dx1, p[1] + t * dy1)
    out = subject
    for a, b in zip(clipper, clipper[1:] + clipper[:1]):
        inp, out = out, []
        for j, q in enumerate(inp):
            p = inp[j - 1]
            if inside(q, a, b):
                if not inside(p, a, b):
                    out.append(cross_at(p, q, a, b))
                out.append(q)
            elif inside(p, a, b):
                out.append(cross_at(p, q, a, b))
        if not out:
            break
    return out


def area(poly):
    return sum(poly[i - 1][0] * poly[i][1] - poly[i][0] * poly[i - 1][1] for i in range(len(poly))) / 2


def snapped(p):
    return Vector([round(c * GRID) / GRID for c in p])


def one_plane(n, abc, pqr):
    """Is the second triangle in the plane of the first, as modelled or as kit.json will keep them?"""
    gap = max(abs(n.dot(p - abc[0])) for p in pqr)
    if gap <= PLANE_SLACK or gap > NEAR:
        return gap <= PLANE_SLACK
    a, b, c = (snapped(p) for p in abc)
    m = (b - a).cross(c - a)
    if m.length < 1e-9:
        return False
    m.normalize()
    return max(abs(m.dot(snapped(p) - a)) for p in pqr) <= PLANE_SLACK


def flicker(piece):
    """Pairs of faces that lie over each other in (nearly) one plane, facing the same way: (pairs, square metres)."""
    buckets = {}
    for body in piece['bodies']:
        for face, t, _m in body['tris']:
            a, b, c = (body['co'][i] for i in t)
            n = (b - a).cross(c - a)
            if n.length < 1e-9:
                continue
            n.normalize()
            if n.z < -0.9 and max(a.z, b.z, c.z) < 0.02:
                continue    # lies on the floor, never seen
            buckets.setdefault((round(n.x, 1), round(n.y, 1), round(n.z, 1)), []).append((face, n, (a, b, c)))
    hits, total = set(), 0.0
    for tris in buckets.values():
        tris.sort(key=lambda t: t[1].dot(t[2][0]))
        for i, (face, n, abc) in enumerate(tris):
            u = n.orthogonal().normalized()
            v = n.cross(u)
            base = n.dot(abc[0])
            flat = [(p.dot(u), p.dot(v)) for p in abc]
            flat = flat if area(flat) > 0 else flat[::-1]
            for other, m, pqr in itertools.islice(tris, i + 1, None):
                if m.dot(pqr[0]) - base > 0.01:
                    break
                if face == other or n.dot(m) < 0.9999 or not one_plane(n, abc, pqr):
                    continue
                q = [(p.dot(u), p.dot(v)) for p in pqr]
                common = clip(q if area(q) > 0 else q[::-1], flat)
                if len(common) > 2 and abs(area(common)) > OVERLAP:
                    hits.add(frozenset((face, other)))
                    total += abs(area(common))
    return len(hits), total


def floating(piece, slack=0.006):
    """Bodies that neither stand on the piece's floor nor touch something that does."""
    from mathutils.bvhtree import BVHTree
    items = []
    for body in piece['bodies']:
        lo, hi = box(points(body))
        items.append((lo, hi, BVHTree.FromPolygons(body['co'], body['faces']), points(body)))

    def near(a, b):
        if any(a[0][i] > b[1][i] + slack or b[0][i] > a[1][i] + slack for i in range(3)):
            return False
        if a[2].overlap(b[2]):
            return True
        return any(y[2].find_nearest(p, slack)[0] is not None for x, y in ((a, b), (b, a)) for p in x[3])
    floor = min(i[0].z for i in items)
    held = {k for k, i in enumerate(items) if i[0].z <= floor + slack}
    todo = list(held)
    while todo:
        k = todo.pop()
        for j in range(len(items)):
            if j not in held and near(items[k], items[j]):
                held.add(j)
                todo.append(j)
    return [items[k] for k in range(len(items)) if k not in held]


def measure(piece):
    lo, hi = box([p for b in piece['bodies'] for p in points(b)])
    return lo, hi, sum(len(b['tris']) for b in piece['bodies'])


def check_piece(piece, rule):
    errors, warnings = piece['errors'], piece['warnings']
    lo, hi, tris = measure(piece)
    size = hi - lo
    if abs(lo.z) > 0.01:
        errors.append('lowest point is at z = %.3f, the piece has to stand on z = 0' % lo.z)
    off = ((lo.x + hi.x) / 2, (lo.y + hi.y) / 2)
    if max(abs(off[0]), abs(off[1])) > 0.05:
        errors.append('origin is off the middle by x %.2f, y %.2f' % off)
    if max(abs(v) for v in (*lo, *hi)) > REACH:
        errors.append('reaches further than %g m from its origin' % REACH)
    for i, axis in enumerate('xyz' if 'size' in rule else ''):
        want = rule['size'][i]
        if i == 0 and rule.get('tile') and abs(size.x - want) > 0.001:
            errors.append('repeats along x, so it has to be %.3f m wide, not %.3f' % (want, size.x))
        elif abs(size[i] - want) > SIZE_SLACK:
            warnings.append('%s is %.3f m, the brief says %.3f' % (axis, size[i], want))
    budget = rule.get('tris', BUDGET)
    if tris > budget:
        errors.append('%d triangles, budget %d' % (tris, budget))
    wrong = sorted({str(m) for b in piece['bodies'] for m in b['paint'] if m not in MATERIALS})
    if wrong:
        errors.append('unknown or missing material: %s (allowed: %s)' % (', '.join(wrong), ' '.join(MATERIALS)))
    for key in rule.get('needs', ()):
        if key not in piece['extras']:
            errors.append('custom property %s is missing' % key)
    if piece['uv']:
        warnings.append('UV maps are ignored')
    pairs, over = flicker(piece)
    if pairs:
        errors.append('%d pairs of faces over each other in one plane (%.0f cm2), they would flicker' % (pairs, over * 1e4))
    shut = [closed(b) for b in piece['bodies']]
    if not all(shut):
        warnings.append('%d bodies are not closed and are exported two-sided' % shut.count(False))
    inside_out = sum(1 for b, s in zip(piece['bodies'], shut) if s and volume(b) < 0)
    if inside_out:
        warnings.append('%d bodies are inside out and are turned round at export' % inside_out)
    for lo_, hi_, *_ in floating(piece)[:5]:
        warnings.append('floating part around x %.2f, y %.2f, z %.2f' % tuple((lo_ + hi_) / 2))


def check(path, spec=None):
    """(pieces, errors, warnings) with every message ready to print."""
    pieces, errors, warnings = read(path)
    rules = (spec or {}).get('pieces', {})
    for name, piece in pieces.items():
        if spec:
            if piece['family'] != spec['family']:
                errors.append('dil_%s_%s: this set is the family "%s"' % (piece['family'], name, spec['family']))
            if name not in rules:
                warnings.append('%s: not in the spec, checked with the default rules' % name)
        check_piece(piece, rules.get(name, {}))
        errors += ['%s: %s' % (name, e) for e in piece['errors']]
        warnings += ['%s: %s' % (name, w) for w in piece['warnings']]
    errors += ['%s: in the spec but not in the file' % name for name in rules if name not in pieces]
    return pieces, errors, warnings


def report(pieces, errors, warnings):
    for name, piece in pieces.items():
        lo, hi, tris = measure(piece)
        print('%-16s %5d tris  %.3f x %.3f x %.3f m' % (name, tris, *(hi - lo)))
    for e in errors:
        print('ERROR  ', e)
    for w in warnings:
        print('warning', w)
    print('%d pieces, %d errors, %d warnings' % (len(pieces), len(errors), len(warnings)))


def arguments(extra=()):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('blend')
    for name in extra:
        parser.add_argument(name)
    parser.add_argument('--spec')
    args = parser.parse_args(sys.argv[1:])
    spec = None
    if args.spec:
        with open(args.spec, encoding='utf-8') as handle:
            spec = json.load(handle)
    return args, spec


if __name__ == '__main__':
    args, spec = arguments()
    found = check(args.blend, spec)
    report(*found)
    sys.exit(1 if found[1] else 0)
