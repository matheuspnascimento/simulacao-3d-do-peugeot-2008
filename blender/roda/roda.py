"""Roda Peugeot 2008 Griffe 2019 (aro 16 diamantado + pneu 205/60 R16).
Unidades = cm, eixo X, face externa +X, +Y para cima.  Gera roda.glb ao lado do script."""
import bpy, bmesh, math, os
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'roda.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, col, metal, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    return m

MATS = {'pneu': mat('pneu', (0.012, 0.012, 0.013), 0.0, 0.85),
        'aro_polido': mat('aro_polido', (0.78, 0.77, 0.74), 1.0, 0.18),
        'aro_escuro': mat('aro_escuro', (0.15, 0.145, 0.14), 0.6, 0.4),
        'calota': mat('calota', (0.55, 0.56, 0.58), 1.0, 0.3)}
BM = {k: bmesh.new() for k in MATS}

def P(r, th, x):
    """polar na vista de frente (th anti-horario, 0 = direita de quem olha)."""
    a = math.radians(th)
    return Vector((x, r * math.sin(a), -r * math.cos(a)))

def face(mname, pts, hint=None):
    bm = BM[mname]
    vs = []
    for p in pts:
        if all((p - v.co).length > 1e-4 for v in vs):
            vs.append(bm.verts.new(p))
    if len(vs) < 3: return
    f = bm.faces.new(vs); f.normal_update()
    if hint is not None and f.normal.dot(hint) < 0: f.normal_flip()

def interp(table, r):
    if r <= table[0][0]: return table[0][1]
    for (a, va), (b, vb) in zip(table, table[1:]):
        if r <= b: return va + (vb - va) * (r - a) / (b - a)
    return table[-1][1]

# ---------------------------------------------------------------- revolve
def revolve(profile, angles, mats, outward, mod=None):
    """profile: lista (r,x). mats: material por trecho. outward(r_mid,x_mid,dr,dx)->(nr,nx)."""
    n = len(angles)
    ring = []
    for j, th in enumerate(angles):
        ring.append([P(mod(j, i, r, x) if mod else r, th, x) for i, (r, x) in enumerate(profile)])
    for i in range(len(profile) - 1):
        (r0, x0), (r1, x1) = profile[i], profile[i + 1]
        nr, nx = outward(x1 - x0, r1 - r0)
        m = mats if isinstance(mats, str) else mats[i]
        for j in range(n):
            k = (j + 1) % n
            th = angles[j] + ((angles[k] - angles[j]) % 360) / 2
            a = math.radians(th)
            hint = Vector((nx, nr * math.sin(a), -nr * math.cos(a)))
            face(m, [ring[j][i], ring[k][i], ring[k][i + 1], ring[j][i + 1]], hint)

# ---------------------------------------------------------------- pneu
def tyre():
    half = [(21.35, 8.0), (22.1, 8.85), (22.9, 9.65), (23.35, 9.55), (24.6, 10.05), (24.95, 10.25),
            (25.25, 10.05), (28.6, 10.1), (28.9, 10.25), (29.2, 9.95), (30.7, 9.45), (31.75, 8.6), (32.3, 7.6)]
    tread = [(32.55, 6.3)]
    for gx in (4.6, 1.6, -1.6, -4.6):
        tread += [(32.6, gx + .55), (31.75, gx + .3), (31.75, gx - .3), (32.6, gx - .55)]
    tread += [(32.55, -6.3)]
    prof = half + tread + [(r, -x) for r, x in half[::-1]]
    angles, slot = [], []
    for k in range(56):
        base = k * 360 / 56
        angles += [base, base + 5.0]; slot += [False, True]
    def mod(j, i, r, x):   # sipes laterais nos ombros
        if slot[j] and r > 30.5 and 5.0 < abs(x) < 9.6: return r - 0.45
        if slot[j] and 5.0 < abs(x) <= 6.4: return r - 0.45
        return r
    # normal de um perfil que vai de +x para -x por fora: (dx,dr) -> (-dx, dr)
    revolve(prof, angles, 'pneu', lambda dx, dr: (-dx, dr), mod)

# ---------------------------------------------------------------- aro: labio e barril
def rim():
    ang = [i * 5 for i in range(72)]
    lip = [(20.45, 7.6), (20.55, 8.55), (20.75, 8.8), (21.35, 8.8), (21.6, 8.55), (21.55, 7.9)]
    revolve(lip, ang, ['aro_escuro', 'aro_polido', 'aro_polido', 'aro_polido', 'aro_polido'],
            lambda dx, dr: (-dx, dr))
    barrel = [(20.45, 7.6), (19.4, 7.0), (19.0, 5.2), (18.4, 2.0), (17.6, -1.0), (17.6, -6.5),
              (19.6, -7.6), (21.3, -8.2)]
    ang = [i * 6 for i in range(60)]
    revolve(barrel, ang, 'aro_escuro', lambda dx, dr: (dx, -dr))   # parede interna do barril

# ---------------------------------------------------------------- raios
FACE = [(3.0, 6.9), (5.0, 6.6), (7.0, 6.7), (9.0, 7.25), (11.5, 7.95), (14.0, 8.25), (17.0, 8.3), (20.6, 8.55)]
NUTS = [(5.35, a) for a in (19, 109, 199, 289)]
HOLE = 1.15

def clear_holes(p):
    """afasta (y,z) dos furos dos parafusos."""
    for r, a in NUTS:
        c = P(r, a, 0)
        d = Vector((0, p.y - c.y, p.z - c.z))
        if d.length < HOLE + .12:
            d = d.normalized() * (HOLE + .12)
            p = Vector((p.x, c.y + d.y, c.z + d.z))
    return p

def loft(sections, mats, caps='aro_escuro'):
    """sections: lista de listas de pontos; mats por tira da secao."""
    for i in range(len(sections) - 1):
        a, b = sections[i], sections[i + 1]
        ca = sum(a, Vector()) / len(a)
        cb = sum(b, Vector()) / len(b)
        mid = (ca + cb) / 2
        for k in range(len(a) - 1):
            pts = [a[k], a[k + 1], b[k + 1], b[k]]
            c = sum(pts, Vector()) / 4
            face(mats[k], pts, c - mid + Vector((.05, 0, 0)))
    face(caps, sections[-1], sections[-1][0] - sections[-2][0])

def frame(th):
    a = math.radians(th)
    rad = Vector((0, math.sin(a), -math.cos(a)))
    tan = Vector((0, math.cos(a), math.sin(a)))   # sentido anti-horario
    return rad, tan

def blade(th0):
    """lamina larga diamantada."""
    #        r     desvio(graus) meia-larg(-) meia-larg(+)
    st = [(6.7, 4.8, 1.70, 1.75), (8.6, 3.0, 1.90, 1.95),
          (11.0, 0.4, 2.30, 2.25), (13.5, -0.8, 2.60, 2.45), (16.0, -1.0, 2.85, 2.65),
          (18.4, -0.7, 3.15, 2.85), (19.6, -0.4, 3.35, 3.00), (20.62, -0.3, 3.65, 3.20)]
    secs = []
    for r, off, wl, wr in st:
        rad, tan = frame(th0 + off)
        x = interp(FACE, r)
        c = rad * r
        def q(t, dx): return clear_holes(c + tan * t + Vector((x + dx, 0, 0)))
        deep = interp([(3, 2.6), (9, 3.0), (20, 1.7)], r)
        ch = .22
        secs.append([q(-wl - .55, -deep), q(-wl - .35, -1.0), q(-wl, -ch), q(-wl + ch, 0),
                     q(-.15, .07), q(wr - ch, -.02), q(wr, -ch - .02), q(wr + .35, -1.0), q(wr + .5, -deep)])
    E, Pm = 'aro_escuro', 'aro_polido'
    loft(secs, [E, E, Pm, Pm, Pm, Pm, E, E])

def rib(th0):
    """nervura grafite ao lado de cada lamina (forma o par) + piso rebaixado."""
    st = [(6.6, 12.5), (8.0, 16.0), (10.5, 19.0), (13.5, 19.6), (16.5, 20.0), (18.8, 20.6), (20.55, 21.2)]
    secs = []
    for r, off in st:
        rad, tan = frame(th0 + off)
        x = interp(FACE, r) - interp([(6, .7), (10, .95), (20.6, .6)], r)
        w = interp([(6, .55), (11, .7), (17, .85), (20.6, 1.25)], r)
        c = rad * r
        def q(t, dx): return clear_holes(c + tan * t + Vector((x + dx, 0, 0)))
        secs.append([q(-w - .2, -2.2), q(-w, -.25), q(-w * .45, .12), q(w * .1, -.3), q(w * .7, .05),
                     q(w, -.25), q(w + .25, -2.2)])
    loft(secs, ['aro_escuro'] * 6)
    # piso entre lamina e nervura
    web = []
    for r, off in st:
        x = interp(FACE, r) - interp([(6, 1.7), (12, 2.5), (20.6, 1.7)], r)
        web.append((P(r, th0 + 2, x), P(r, th0 + off, x - .1)))
    for (a, b), (c, d) in zip(web, web[1:]):
        face('aro_escuro', [a, b, d, c], Vector((1, 0, 0)))

# ---------------------------------------------------------------- cubo, parafusos, calota
def circle(r, n, x, c=Vector((0, 0, 0))):
    return [c + P(r, i * 360 / n, x) for i in range(n)]

def band(mname, a, b, hint_fn):
    n = len(a)
    for i in range(n):
        pts = [a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]]
        face(mname, pts, hint_fn(sum(pts, Vector()) / 4))

FX = lambda c: Vector((1, 0, 0))
def radial_out(c): return Vector((.3, c.y, c.z))

def hub():
    outer = circle(6.95, 36, 6.6)
    holes = [circle(HOLE, 12, 6.6, P(r, a, 0)) for r, a in NUTS]
    loops = [outer] + [circle(2.9, 24, 6.95)] + holes
    flat = [p for l in loops for p in l]
    for t in tessellate_polygon(loops):
        face('aro_polido', [flat[i] for i in t], FX(0))
    band('aro_escuro', outer, circle(7.2, 36, 3.4), radial_out)
    for (r, a), h in zip(NUTS, holes):
        c = P(r, a, 0)
        inward = lambda p, c=c: Vector((.01, c.y - p.y, c.z - p.z))
        bot = circle(HOLE - .15, 12, 2.9, c)
        band('aro_escuro', h, bot, inward)
        face('aro_escuro', bot, FX(0))
        # porca sextavada com chanfro
        n0, n1, n2 = circle(.68, 6, 2.9, c), circle(.68, 6, 4.0, c), circle(.42, 6, 4.3, c)
        outn = lambda p, c=c: Vector((.1, p.y - c.y, p.z - c.z))
        band('aro_escuro', n0, n1, outn); band('aro_escuro', n1, n2, outn)
        face('aro_escuro', n2, FX(0))
def cap():
    rings = [(2.95, 6.95), (2.9, 7.25), (2.65, 7.42), (1.8, 7.55), (.9, 7.62)]
    R = [circle(r, 32, x) for r, x in rings]
    for i in range(len(R) - 1):
        band('calota', R[i], R[i + 1], radial_out if i < 2 else FX)
    face('calota', R[-1], FX(0))
    # leao estilizado (relevo)
    lion = [(-.35, -1.75), (.15, -1.55), (.1, -.75), (.75, -1.35), (1.15, -1.2), (.55, -.35), (.85, .35),
            (.5, .7), (1.15, 1.15), (.65, 1.25), (.75, 1.7), (.05, 1.85), (-.55, 1.35), (-.25, 1.05),
            (-1.1, .8), (-.95, .45), (-.3, .45), (-1.0, -.25), (-.75, -.5), (-.25, -.1), (-.45, -.95), (-.85, -1.45)]
    top = [Vector((7.75, v * .95, -u * .95)) for u, v in lion]
    bot = [Vector((7.45, p.y, p.z)) for p in top]
    for t in tessellate_polygon([top]):
        face('aro_polido', [top[i] for i in t], FX(0))
    cen = sum(top, Vector()) / len(top)
    n = len(top)
    for i in range(n):
        pts = [top[i], top[(i + 1) % n], bot[(i + 1) % n], bot[i]]
        e = top[(i + 1) % n] - top[i]          # contorno anti-horario -> normal = e x X
        face('aro_polido', pts, e.cross(Vector((1, 0, 0))))

tyre(); rim(); hub(); cap()
for k in range(6):
    blade(k * 60); rib(k * 60)

# ---------------------------------------------------------------- finaliza e exporta
total = 0
for name, bm in BM.items():
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    me.materials.append(MATS[name])
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(33 if name != 'pneu' else 38))
    bpy.context.view_layer.objects.active = ob
    mod = ob.modifiers.new('wn', 'WEIGHTED_NORMAL'); mod.keep_sharp = True; mod.weight = 60
    mod = ob.modifiers.new('tri', 'TRIANGULATE'); mod.keep_custom_normals = True
    dg = bpy.context.evaluated_depsgraph_get()
    n = len(ob.evaluated_get(dg).data.polygons); total += n
    print(name, n)
print('TOTAL tris', total)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=False, export_apply=True,
                          export_normals=True, export_texcoords=False)
print('ok', OUT, os.path.getsize(OUT))
