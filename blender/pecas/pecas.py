"""Small exterior parts, Peugeot 2008 Griffe 2019 (LEFT side).
Units cm; +X car left (outboard), +Y up, +Z front. Run: python pecas.py -> pecas.glb"""
import bpy, bmesh, math, os
from mathutils import Vector
from mathutils.geometry import tessellate_polygon

HERE = os.path.dirname(os.path.abspath(__file__))

# ---------------------------------------------------------------- helpers
def material(name, color, metal=0.0, rough=0.4, alpha=1.0, coat=0.0):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rough
    b.inputs['Coat Weight'].default_value = coat
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        m.surface_render_method = 'BLENDED'
    return m

def mats():
    return dict(
        gloss=material('preto_brilhante', (0.006, 0.006, 0.007), 0, 0.08, coat=0.5),
        matte=material('preto_fosco', (0.012, 0.012, 0.012), 0, 0.55),
        silver=material('friso_prata', (0.93, 0.94, 0.95), .65, 0.25),
        mirror=material('espelho', (0.35, 0.38, 0.42), 1, 0.02),
        body=material('cor_carroceria', (0.42, 0.42, 0.40), 0.75, 0.3, coat=0.5),
        chrome=material('cromo', (0.82, 0.83, 0.85), 1, 0.12),
        refl=material('refletor', (0.85, 0.85, 0.83), 1, 0.18),
        glass=material('lente', (0.85, 0.9, 0.92), 0, 0.03, alpha=0.25))

def make(name, verts, faces, mat, normals=None, sharp=40):
    used = sorted({i for f in faces for i in f})
    remap = {o: n for n, o in enumerate(used)}
    me = bpy.data.meshes.new(name)
    me.from_pydata([verts[i] for i in used], [], [[remap[i] for i in f] for f in faces])
    me.update()
    for p in me.polygons: p.use_smooth = True
    if normals is None:
        me.set_sharp_from_angle(angle=math.radians(sharp))
    else:
        me.normals_split_custom_set_from_vertices([normals[i] for i in used])
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob

def recalc(verts, faces):
    """consistent outward winding per connected shell"""
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    for f in faces: bm.faces.new([vs[i] for i in f])
    bm.verts.index_update()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    out = [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    return out

def interp(table, u):
    """Catmull-Rom/Hermite through (u, value) pairs"""
    n = len(table)
    if u <= table[0][0]: return table[0][1]
    if u >= table[-1][0]: return table[-1][1]
    i = max(k for k in range(n - 1) if table[k][0] <= u)
    def slope(k):
        a, b = max(k - 1, 0), min(k + 1, n - 1)
        return (table[b][1] - table[a][1]) / (table[b][0] - table[a][0])
    x0, y0 = table[i]; x1, y1 = table[i + 1]; h = x1 - x0; t = (u - x0) / h
    return ((2*t**3-3*t*t+1)*y0 + (t**3-2*t*t+t)*h*slope(i) +
            (-2*t**3+3*t*t)*y1 + (t**3-t*t)*h*slope(i+1))

def loft(rings, cap0=True, cap1=True):
    """closed rings of equal length -> (verts, faces)"""
    n = len(rings[0]); V = [p for r in rings for p in r]; F = []
    for i in range(len(rings) - 1):
        for j in range(n):
            a, b = i*n+j, i*n+(j+1) % n
            F.append([a, b, b+n, a+n])
    if cap0: F.append(list(range(n))[::-1])
    if cap1: F.append([(len(rings)-1)*n+j for j in range(n)])
    return V, F

def spow(c, p): return math.copysign(abs(c)**p, c)

# ---------------------------------------------------------------- mirror
def mirror(M):
    X0, X1 = 2.6, 21.0
    top = [(0, 7.9), (.06, 9.3), (.2, 10.35), (.42, 10.6), (.65, 10.15), (.82, 9.25), (.93, 8.1), (1, 6.4)]
    bot = [(0, 1.9), (.06, .4), (.2, -1.7), (.42, -2.45), (.62, -1.6), (.8, .15), (.93, 2.0), (1, 3.8)]
    dep = [(0, 4.6), (.06, 7.0), (.18, 9.2), (.4, 10.4), (.62, 9.9), (.82, 8.0), (.93, 5.8), (1, 2.6)]
    us = [0, .025, .065, .12, .19, .27, .35, .43, .51, .59, .67, .74, .81, .87, .92, .955, .98, 1.0]
    # profile angle: 0 = upper rear edge, 90 = nose, 180 = lower rear edge
    angs = [0, 6, 15, 27, 40, 53, 66, 79, 91, 99, 106, 116, 127, 134, 142, 152, 163, 173, 180]
    S1, S2 = angs.index(106), angs.index(127)          # silver strip band
    NS, NA = len(us), len(angs)
    V = []
    for u in us:
        x = X0 + (X1-X0)*u
        yt, yb, d = interp(top, u), interp(bot, u), interp(dep, u)
        yc, h = (yt+yb)/2, (yt-yb)/2
        zr = -6.3 - 1.3*u
        for a in angs:
            r = math.radians(a)
            c, s = math.cos(r), max(math.sin(r), 0.0)
            y = yc + h*spow(c, .72)
            z = zr + d*s**.62
            V.append(Vector((x - 0.9*u*u*(1-s)*0, y, z)))
    vid = lambda i, j: i*NA + j
    F = []; tag = []
    for i in range(NS-1):
        for j in range(NA-1):
            F.append([vid(i, j), vid(i+1, j), vid(i+1, j+1), vid(i, j+1)])
            tag.append('capa' if j < S1 else ('friso' if (j < S2 and i >= 4) else 'base'))
    # end caps (front half of each end section)
    for i, rev in ((0, True), (NS-1, False)):
        for j in range(NA//2):
            a, b = vid(i, j), vid(i, j+1); c, d = vid(i, NA-2-j), vid(i, NA-1-j)
            f = [a, b, c, d] if b != c else [a, b, d]
            F.append(f if not rev else f[::-1])
            tag.append('capa' if j < S1 and i == 0 else ('friso' if (i == NS-1 and S1 <= j < S2) else ('capa' if j < NA//2-1 else 'base')))
    # rear bezel + recessed glass
    loop = [vid(i, 0) for i in range(NS)] + [vid(i, NA-1) for i in range(NS-1, -1, -1)]
    L = len(loop)
    pts = [V[k] for k in loop]
    cx = sum(p.x for p in pts)/L; cy = sum(p.y for p in pts)/L
    def ring(scale_off, dz):
        out = []
        for p in pts:
            dx, dy = p.x-cx, p.y-cy
            sx = 1 - scale_off/9.2; sy = 1 - scale_off/6.4
            out.append(Vector((cx+dx*sx, cy+dy*sy, p.z+dz)))
        return out
    base_n = len(V)
    r1 = ring(.35, -.25); r2 = ring(.9, -.05); r3 = ring(1.05, .55)
    V += r1 + r2 + r3
    rings = [loop, list(range(base_n, base_n+L)), list(range(base_n+L, base_n+2*L)), list(range(base_n+2*L, base_n+3*L))]
    for k in range(3):
        for j in range(L):
            a, b = rings[k][j], rings[k][(j+1) % L]; c, d = rings[k+1][(j+1) % L], rings[k+1][j]
            F.append([a, b, c, d])
            tag.append('capa' if V[loop[j]].y > 3.0 else 'base')
    F = recalc(V, F)
    # smooth normals shared across the three shells (no seams)
    me = bpy.data.meshes.new('tmp'); me.from_pydata(V, [], F); me.update()
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(50))
    cn = [c.vector.copy() for c in me.corner_normals]
    corner = {}
    k = 0
    for fi, f in enumerate(F):
        for v in f:
            corner[(fi, v)] = cn[k]; k += 1
    bpy.data.meshes.remove(me)

    def shell(name, which, mat, lift=0.0, extra=None):
        ids = [i for i, t in enumerate(tag) if t == which]
        verts, faces, norms = [], [], []
        for fi in ids:
            f = []
            for v in F[fi]:
                f.append(len(verts)); verts.append(V[v] + corner[(fi, v)]*(lift*(1 + 2.2*max(0.0, V[v].x-18.3)/2.7))); norms.append(corner[(fi, v)])
            faces.append(f)
        if extra:
            ev, ef = extra
            o = len(verts)
            verts += ev; faces += [[o+i for i in f] for f in ef]
        # weld identical vertex+normal pairs
        keys = {}; nv, nn, mp = [], [], []
        ex_n = len(norms)
        for i, p in enumerate(verts):
            n = norms[i] if i < ex_n else None
            key = (tuple(round(c, 3) for c in p), tuple(round(c, 2) for c in n) if n else None)
            if key not in keys:
                keys[key] = len(nv); nv.append(p); nn.append(n)
            mp.append(keys[key])
        faces = [[mp[i] for i in f] for f in faces]
        ob = make(name, nv, faces, mat, sharp=50)
        me = ob.data
        loops = []
        for poly in me.polygons:
            for li in poly.loop_indices:
                n = nn[me.loops[li].vertex_index]
                loops.append(n if n else me.corner_normals[li].vector.copy())
        me.normals_split_custom_set(loops)
        return ob

    # arm / foot (matte, part of retro_base)
    st = [(0.0, -1.0, .35, -5.0, 4.6), (.5, -1.6, .5, -5.0, 3.8), (1.6, -2.0, .1, -4.8, 1.8),
          (3.0, -1.7, .3, -4.7, .2), (4.4, -.9, 1.5, -4.9, -.7), (6.0, .1, 3.4, -5.0, -1.0), (7.5, 1.0, 4.0, -4.6, -1.2)]
    R = []
    for x, yb, yt, zb, zf in st:
        yc, hy, zc, hz = (yb+yt)/2, (yt-yb)/2, (zb+zf)/2, (zf-zb)/2
        R.append([Vector((x, yc+hy*spow(math.sin(t), .6), zc+hz*spow(math.cos(t), .7)))
                  for t in (2*math.pi*k/16 for k in range(16))])
    fv, ff = loft(R)
    ff = recalc(fv, ff)

    shell('retro_capa', 'capa', M['gloss'])
    shell('retro_base', 'base', M['matte'], extra=(fv, ff))
    shell('retro_friso', 'friso', M['silver'], lift=.2)
    # glass
    gv = [p.copy() for p in r3]
    pts2 = []; idx = []
    for i, p in enumerate(gv):
        if not pts2 or (p - gv[pts2[-1]]).length > .05: pts2.append(i)
    if (gv[pts2[0]] - gv[pts2[-1]]).length < .05: pts2.pop()
    tris = tessellate_polygon([[Vector((gv[i].x, gv[i].y, 0)) for i in pts2]])
    faces = []
    for t in tris:
        a, b, c = [pts2[i] for i in t]
        if (gv[b]-gv[a]).cross(gv[c]-gv[a]).z > 0: b, c = c, b
        faces.append([a, b, c])
    make('retro_vidro', gv, faces, M['mirror'], sharp=30)

# ---------------------------------------------------------------- handle
def handle(M):
    #        z     x_in  x_out  yc    half_y
    st = [(-9.5, .05, 2.45, 0.0, 1.35), (-9.25, .0, 2.85, 0.0, 1.58), (-8.0, .0, 3.0, .0, 1.62),
          (-6.4, .15, 3.0, .02, 1.60), (-5.4, .9, 3.0, .04, 1.55), (-4.35, 1.2, 2.96, .06, 1.48),
          (-4.2, 1.3, 2.82, .06, 1.40), (-4.05, 1.25, 2.96, .06, 1.47), (-2.0, 1.45, 3.0, .08, 1.40),
          (1.0, 1.55, 2.96, .08, 1.30), (4.0, 1.35, 2.72, .02, 1.18), (6.0, .9, 2.3, -.08, 1.05),
          (7.6, .3, 1.7, -.2, .88), (8.8, .02, 1.0, -.32, .65), (9.5, .0, .35, -.4, .3)]
    N = 24; R = []
    for z, xi, xo, yc, hy in st:
        xc, hx = (xi+xo)/2, (xo-xi)/2
        R.append([Vector((xc+hx*spow(math.cos(t), .65), yc+1.05*hy*spow(math.sin(t), .65), z))
                  for t in (2*math.pi*k/N for k in range(N))])
    V, F = loft(R)
    make('mac_barra', V, recalc(V, F), M['body'], sharp=45)
    # oval recessed cup, flat rim at x=0
    N = 40; ZC = 3.6
    prof = [(1.0, 0.0), (.91, 0.0), (.85, -.28), (.74, -.85), (.55, -1.28), (.3, -1.47)]
    V, F = [], []
    for s, x in prof:
        for k in range(N):
            t = 2*math.pi*k/N
            c, sn = math.cos(t), math.sin(t)
            V.append(Vector((x, 3.25*s*sn*(1-.26*c), ZC + 4.5*s*c)))
    for i in range(len(prof)-1):
        for j in range(N):
            a, b = i*N+j, i*N+(j+1) % N
            F.append([a, b, b+N, a+N])
    V.append(Vector((-1.5, 0, ZC))); c = len(V)-1
    o = (len(prof)-1)*N
    F += [[o+j, o+(j+1) % N, c] for j in range(N)]
    # face normals toward +X (outboard)
    a, b, d = V[F[0][0]], V[F[0][1]], V[F[0][2]]
    if (b-a).cross(d-a).x < 0: F = [f[::-1] for f in F]
    make('mac_concha', V, F, M['body'], sharp=40)

# ---------------------------------------------------------------- relief (badge, script)
def area(p): return .5*sum(p[i][0]*p[(i+1) % len(p)][1]-p[(i+1) % len(p)][0]*p[i][1] for i in range(len(p)))

def relief(loops, T, b, V, F):
    """loops[0]=outline, others=holes. Rounded bevel on the front, open back."""
    L2 = []
    for k, p in enumerate(loops):
        p = [Vector(q) for q in p]
        if (area(p) > 0) != (k == 0): p = p[::-1]
        L2.append(p)
    fronts = []
    for p in L2:
        n = len(p)
        off = []
        for i in range(n):
            a, c, d = p[i-1], p[i], p[(i+1) % n]
            e1 = (c-a).normalized(); e2 = (d-c).normalized()
            n1 = Vector((-e1.y, e1.x)); n2 = Vector((-e2.y, e2.x))
            m = n1+n2
            m = m/max(1+n1.dot(n2), .55)
            off.append(m)
        base = len(V)
        for dist, z in ((0, 0.0), (0, T-b), (.3*b, T-.3*b), (b, T)):
            V += [Vector((q.x+off[i].x*dist, q.y+off[i].y*dist, z)) for i, q in enumerate(p)]
        for r in range(3):
            for i in range(n):
                a, c = base+r*n+i, base+r*n+(i+1) % n
                F.append([a, c, c+n, a+n])
        fronts.append(list(range(base+3*n, base+4*n)))
    flat = [i for f in fronts for i in f]
    for t in tessellate_polygon([[Vector((V[i].x, V[i].y, 0)) for i in f] for f in fronts]):
        a, c, d = [flat[i] for i in t]
        if (V[c]-V[a]).cross(V[d]-V[a]).z < 0: c, d = d, c
        F.append([a, c, d])

def smooth_poly(p, sharp=55, step=2.4):
    """split long smooth edges with a Catmull-Rom midpoint; keeps corners"""
    n = len(p); P = [Vector(q) for q in p]; out = []
    def corner(i):
        a = P[i]-P[i-1]; b = P[(i+1) % n]-P[i]
        return a.angle(b, 0) > math.radians(sharp)
    for i in range(n):
        a, b = P[i], P[(i+1) % n]; out.append(a)
        if (b-a).length > step:
            p0 = a if corner(i) else P[i-1]
            p3 = b if corner((i+1) % n) else P[(i+2) % n]
            out.append((-p0+9*a+9*b-p3)/16)
    return out

def badge(M):
    body = [(17,76),(24,79),(28,85),(35,89),(43,90),(50,87),(55,81),(50,79),(55,73),(49,71),(53,64),(48,62),
            (50,55),(46,48),(47,41),(53,33),(52,27),(47,21),(48,12),(55,8),(57,1),(40,1),(39,7),(42,11),
            (39,21),(36,31),(30,23),(22,11),(23,6),(20,1),(3,1),(4,6),(11,9),(17,21),(22,34),(29,43),
            (27,49),(19,47),(10,41),(4,43),(5,49),(16,54),(25,58),(19,61),(10,59),(3,61),(4,66),(14,69),
            (28,68),(27,71),(19,66),(17,69),(23,73)]
    tail = [(45,36),(52,38),(59,45),(62,54),(61,63),(58,71),(59,79),(64,83),(70,81),(70,74),(66,71),(66,76),
            (63,77),(63,72),(67,63),(68,53),(65,43),(58,34),(48,29)]
    sc = lambda p: [((x-36.5)/10.4*1.0, (y-45.5)/10.0) for x, y in p]
    V, F = [], []
    relief([sc(smooth_poly(body, step=5.5))], .6, .17, V, F)
    relief([sc(smooth_poly(tail, step=5.5))], .5, .13, V, F)
    # raised mane / limb ridges for relief
    for ridge in ([(31,82),(42,84),(49,79),(43,79),(35,78)], [(33,71),(44,72),(47,65),(40,66)],
                  [(30,61),(40,59),(45,50),(37,48),(31,54)], [(33,41),(43,39),(47,32),(44,24),(40,33)]):
        start = len(V)
        relief([sc(ridge)], .16, .15, V, F)
        for i in range(start, len(V)): V[i].z += .55
    make('emblema', V, F, M['chrome'], sharp=50)

def script2008(M):
    V, F = [], []
    H, W = 3.4, .66
    def sell(cx, cy, a, b, n, p=.72):
        return [(cx+a*spow(math.cos(2*math.pi*k/n), p), cy+b*spow(math.sin(2*math.pi*k/n), p)) for k in range(n)]
    # "2": top bow, diagonal sweep, flat foot
    two = [(.0,2.45),(.3,3.08),(.95,3.4),(2.1,3.4),(3.3,3.2),(3.85,2.7),(3.82,2.05),(3.4,1.62),
           (2.5,1.28),(1.6,1.02),(1.3,.8),(3.95,.8),(3.95,0),(.05,0),(.05,.8),(.45,1.4),(1.4,1.9),
           (2.45,2.22),(2.72,2.48),(2.5,2.65),(1.9,2.7),(1.3,2.66),(1.0,2.4)]
    zero1, zero2 = 5.75, 9.2
    eight = [(13.0,3.4),(14.3,3.26),(14.85,2.8),(14.83,2.2),(14.4,1.82),(14.93,1.4),(15.0,.75),(14.5,.16),
             (12.95,0),(11.45,.16),(10.95,.75),(11.02,1.4),(11.55,1.82),(11.12,2.2),(11.1,2.8),(11.65,3.26)]
    zo = lambda c: [sell(c, H/2, 2.22, 1.7, 26, .78), sell(c, H/2, 1.22, .92, 18, .85)]
    parts = [([two], .40), (zo(zero1), .40), (zo(zero2), .35),
             ([eight, sell(12.98, 2.46, .82, .32, 10), sell(12.98, .98, .9, .39, 10)], .40)]
    for loops, T in parts:
        start = len(V)
        relief(loops, T, .1, V, F)
        for i in range(start, len(V)):
            V[i].x -= 7.5; V[i].y -= H/2
    make('texto2008', V, F, M['chrome'], sharp=50)

# ---------------------------------------------------------------- fog lamp
def revolve(name, prof, mat, n=26, sharp=45):
    """prof: list of (r, z); r=0 gives a pole. Normals face +Z/outward when r goes outward->inward."""
    V, rows, F = [], [], []
    for r, z in prof:
        if r == 0:
            rows.append([len(V)]*n); V.append(Vector((0, 0, z)))
        else:
            rows.append(list(range(len(V), len(V)+n)))
            V += [Vector((r*math.cos(2*math.pi*k/n), r*math.sin(2*math.pi*k/n), z)) for k in range(n)]
    for i in range(len(prof)-1):
        for k in range(n):
            f = [rows[i][k], rows[i][(k+1) % n], rows[i+1][(k+1) % n], rows[i+1][k]]
            F.append(list(dict.fromkeys(f)))
    make(name, V, F, mat, sharp=sharp)

def fog(M):
    revolve('neb_refletor', [(3.9, .05), (3.65, -.55), (3.0, -1.35), (1.9, -1.95), (.8, -2.2), (.75, -1.5), (.4, -1.15), (0, -1.05)], M['refl'], sharp=4)
    revolve('neb_lente', [(3.9, .1), (3.4, .42), (2.3, .72), (1.15, .87), (0, .92)], M['glass'])
    revolve('neb_aro', [(4.25, -.2), (4.25, .2), (4.14, .38), (3.98, .38), (3.86, .2), (3.86, 0)], M['silver'])

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    M = mats()
    mirror(M); handle(M); badge(M); script2008(M); fog(M)

PARTS = dict(mirror=['retro_capa', 'retro_base', 'retro_friso', 'retro_vidro'], handle=['mac_barra', 'mac_concha'],
             badge=['emblema'], text=['texto2008'], fog=['neb_refletor', 'neb_lente', 'neb_aro'])

def report():
    for k, names in PARTS.items():
        t = 0
        for n in names:
            me = bpy.data.objects[n].data; me.calc_loop_triangles(); t += len(me.loop_triangles)
        lo = [min(v.co[i] for n in names for v in bpy.data.objects[n].data.vertices) for i in range(3)]
        hi = [max(v.co[i] for n in names for v in bpy.data.objects[n].data.vertices) for i in range(3)]
        print(k, t, 'bbox', [round(a, 2) for a in lo], [round(a, 2) for a in hi])

if __name__ == '__main__':
    build(); report()
    bpy.ops.export_scene.gltf(filepath=os.path.join(HERE, 'pecas.glb'), export_format='GLB',
                              export_yup=False, export_apply=True)
