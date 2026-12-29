"""Cuts the sculptor's Augustin down to what the game needs.

    python3 tools/augustin_glb.py Augustin_LOD1_v1.6.glb src/assets/subterraneum/monastery/figures/augustin.glb

Smaller hands, a 1024 px texture, no unused faces and no combat clips. Needs Pillow.
"""
import io, json, struct, sys
from PIL import Image

HAND = 0.8
TEXTURE = 1024
CLIPS = ['Augustin_Idle', 'Augustin_Walk', 'Augustin_Face_Idle', 'Augustin_Face_Talk']
UNUSED_FACES = {'Smile', 'Anger', 'Fear', 'Pain'}


def main(source, target):
    data = open(source, 'rb').read()
    length = struct.unpack('<I', data[12:16])[0]
    g = json.loads(data[20:20 + length])
    blob = data[20 + length + 8:]
    views, accessors, nodes = g['bufferViews'], g['accessors'], g['nodes']
    assert not any('byteStride' in v for v in views), 'interleaved data is not handled'

    def view_bytes(i):
        start = views[i].get('byteOffset', 0)
        return blob[start:start + views[i]['byteLength']]

    def floats(i):
        a = accessors[i]
        assert a['componentType'] == 5126 and 'sparse' not in a
        width = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
        return list(struct.unpack_from('<%df' % (a['count'] * width), view_bytes(a['bufferView']), a.get('byteOffset', 0)))

    extra = []  # new data: (accessor, bytes)

    def new_floats(like, values):
        a = dict(accessors[like])
        a.pop('byteOffset', None), a.pop('min', None), a.pop('max', None)
        width = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
        a['count'] = len(values) // width
        accessors.append(a)
        extra.append((len(accessors) - 1, struct.pack('<%df' % len(values), *values)))
        return len(accessors) - 1

    # faces nobody makes in a refectory
    kept = {}
    for index, mesh in enumerate(g['meshes']):
        names = mesh.get('extras', {}).get('targetNames', [])
        keep = [i for i, n in enumerate(names) if n not in UNUSED_FACES]
        if len(keep) == len(names):
            continue
        kept[index] = (len(names), keep)
        mesh['extras']['targetNames'] = [names[i] for i in keep]
        if 'weights' in mesh:
            mesh['weights'] = [mesh['weights'][i] for i in keep]
        for part in mesh['primitives']:
            part['targets'] = [part['targets'][i] for i in keep]
            if 'targetNames' in part.get('extras', {}):
                part['extras']['targetNames'] = mesh['extras']['targetNames']

    g['animations'] = [a for a in g['animations'] if a['name'] in CLIPS]
    assert [a['name'] for a in g['animations']] and len(g['animations']) == len(CLIPS)

    # hands: the joint is scaled, so the fingers keep bending where they should
    hands = {i for i, n in enumerate(nodes) if n.get('name') in ('hand.L', 'hand.R')}
    assert len(hands) == 2
    for i in hands:
        nodes[i]['scale'] = [v * HAND for v in nodes[i].get('scale', [1, 1, 1])]
    for animation in g['animations']:
        for channel in animation['channels']:
            node, path = channel['target']['node'], channel['target']['path']
            sampler = dict(animation['samplers'][channel['sampler']])
            if node in hands and path == 'scale':
                sampler['output'] = new_floats(sampler['output'], [v * HAND for v in floats(sampler['output'])])
            elif path == 'weights' and nodes[node].get('mesh') in kept:
                count, keep = kept[nodes[node]['mesh']]
                values = floats(sampler['output'])
                sampler['output'] = new_floats(sampler['output'], [values[k + i] for k in range(0, len(values), count) for i in keep])
            else:
                continue
            animation['samplers'].append(sampler)
            channel['sampler'] = len(animation['samplers']) - 1
        # drop samplers no channel points at any more
        used = sorted({c['sampler'] for c in animation['channels']})
        animation['samplers'] = [animation['samplers'][i] for i in used]
        for c in animation['channels']:
            c['sampler'] = used.index(c['sampler'])

    # write out only what is still pointed at
    out, new_views, view_map = bytearray(), [], {}

    def add_view(content, like=None):
        while len(out) % 4:
            out.append(0)
        v = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(content)}
        if like and 'target' in like:
            v['target'] = like['target']
        out.extend(content)
        new_views.append(v)
        return len(new_views) - 1

    def move_view(i):
        if i not in view_map:
            view_map[i] = add_view(view_bytes(i), views[i])
        return view_map[i]

    new_accessors, accessor_map = [], {}
    fresh = dict(extra)

    def move(i):
        if i not in accessor_map:
            a = json.loads(json.dumps(accessors[i]))
            if i in fresh:
                a['bufferView'] = add_view(fresh[i])
            else:
                if 'bufferView' in a:
                    a['bufferView'] = move_view(a['bufferView'])
                if 'sparse' in a:
                    for key in ('indices', 'values'):
                        a['sparse'][key]['bufferView'] = move_view(a['sparse'][key]['bufferView'])
            new_accessors.append(a)
            accessor_map[i] = len(new_accessors) - 1
        return accessor_map[i]

    for mesh in g['meshes']:
        for part in mesh['primitives']:
            part['attributes'] = {k: move(v) for k, v in part['attributes'].items()}
            part['indices'] = move(part['indices'])
            if 'targets' in part:
                part['targets'] = [{k: move(v) for k, v in t.items()} for t in part['targets']]
    for skin in g['skins']:
        skin['inverseBindMatrices'] = move(skin['inverseBindMatrices'])
    for animation in g['animations']:
        for s in animation['samplers']:
            s['input'], s['output'] = move(s['input']), move(s['output'])

    for image in g['images']:
        picture = Image.open(io.BytesIO(view_bytes(image['bufferView']))).convert('RGB')
        picture = picture.resize((TEXTURE, TEXTURE), Image.LANCZOS)
        buffer = io.BytesIO()
        picture.save(buffer, 'JPEG', quality=90)
        image['bufferView'] = add_view(buffer.getvalue())
        image['mimeType'] = 'image/jpeg'
        image['name'] = 'augustin_color'

    while len(out) % 4:
        out.append(0)
    g['accessors'], g['bufferViews'], g['buffers'] = new_accessors, new_views, [{'byteLength': len(out)}]
    text = json.dumps(g, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    total = 12 + 8 + len(text) + 8 + len(out)
    with open(target, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, total))
        f.write(struct.pack('<I4s', len(text), b'JSON') + text)
        f.write(struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))
    print(target, total, 'bytes')


if __name__ == '__main__':
    main(*sys.argv[1:3])
