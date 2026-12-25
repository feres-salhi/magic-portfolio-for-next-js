"""Builds the room. blender -b -P build.py -- <assets dir> <graphics dir> <out.blend>

Positions are written in three.js axes (metres, Y up, camera looks to -Z) and
converted by P(). Every object gets an "atlas" property that bake.py groups by.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

ASSETS, GFX, OUT = sys.argv[sys.argv.index("--") + 1 :][:3]
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def P(x, y, z):
    return Vector((x, -z, y))


# ---------------------------------------------------------------- materials
def srgb(h):
    c = [int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c] + [1]


_mats = {}


def mat(name, color="#808080", rough=0.6, metal=0.0, emit=0.0, tex=None, scale=1.0, tint=None, bump=0.0, value=1.0, sat=1.0, rot=0.0):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = srgb(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = srgb(color)
        b.inputs["Emission Strength"].default_value = emit
    if tex:
        co = nt.nodes.new("ShaderNodeAttribute")  # local position, survives joining
        co.attribute_name = "ocoord"
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (scale,) * 3
        mp.inputs["Rotation"].default_value = (0, 0, rot)
        nt.links.new(co.outputs["Vector"], mp.inputs[0])

        def img(suffix, cs):
            f = os.path.join(ASSETS, "tex", f"{tex}_{suffix}.jpg")
            if not os.path.exists(f):
                return None
            n = nt.nodes.new("ShaderNodeTexImage")
            n.image = bpy.data.images.load(f, check_existing=True)
            n.image.colorspace_settings.name = cs
            n.projection = "BOX"
            n.projection_blend = 0.1
            nt.links.new(mp.outputs[0], n.inputs[0])
            return n

        d = img("diff", "sRGB")
        hs = nt.nodes.new("ShaderNodeHueSaturation")
        hs.inputs["Value"].default_value = value
        hs.inputs["Saturation"].default_value = sat
        nt.links.new(d.outputs[0], hs.inputs["Color"])
        out = hs.outputs[0]
        if tint:
            mx = nt.nodes.new("ShaderNodeMix")
            mx.data_type = "RGBA"
            mx.blend_type = "MULTIPLY"
            mx.inputs["Factor"].default_value = 1
            mx.inputs["B"].default_value = srgb(tint)
            nt.links.new(out, mx.inputs["A"])
            out = mx.outputs["Result"]
        nt.links.new(out, b.inputs["Base Color"])
        r = img("rough", "Non-Color")
        if r:
            nt.links.new(r.outputs[0], b.inputs["Roughness"])
        if bump and (n := img("nor", "Non-Color")):
            nm = nt.nodes.new("ShaderNodeNormalMap")
            nm.inputs["Strength"].default_value = bump
            nt.links.new(n.outputs[0], nm.inputs["Color"])
            nt.links.new(nm.outputs[0], b.inputs["Normal"])
    _mats[name] = m
    return m


def image_mat(name, file, emit=0.0, rough=0.7):
    """Material showing one artwork PNG through the object's "UVMap"."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough
    path = os.path.join(GFX, file)
    if not os.path.exists(path):
        print("MISSING ART", file)
        b.inputs["Base Color"].default_value = (0.3, 0.3, 0.32, 1)
        return m
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(path, check_existing=True)
    uv = nt.nodes.new("ShaderNodeUVMap")
    uv.uv_map = "UVMap"
    nt.links.new(uv.outputs[0], t.inputs[0])
    if emit:
        b.inputs["Base Color"].default_value = (0.01, 0.01, 0.01, 1)
        nt.links.new(t.outputs[0], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = emit
    else:
        nt.links.new(t.outputs[0], b.inputs["Base Color"])
    return m


PLASTER = mat("plaster", tex="painted_plaster_wall", scale=0.45, tint="#6b6f78", bump=0.35, sat=0.1)
FLOOR = mat("floor", tex="herringbone_parquet", scale=0.55, value=0.55, sat=0.8, bump=0.5)
CEIL = mat("ceiling", "#3d434d", 0.9)
OAK = mat("oak", tex="oak_veneer_01", scale=0.9, value=0.8, sat=0.95, bump=0.2)
BLACK = mat("black_steel", "#15171b", 0.45)
PLASTIC = mat("black_plastic", "#101216", 0.55)
KEYCAP = mat("keycap", "#1d2026", 0.65)
KEYCAP_ACCENT = mat("keycap_accent", "#3a4557", 0.65)
ALU = mat("space_grey", "#4b5058", 0.4)
RUBBER = mat("rubber", "#0c0d10", 0.9)
FABRIC = mat("fabric", "#4a5160", 0.95)
WHITE = mat("off_white", "#cfd2d3", 0.6)
PAPER = mat("paper", "#d9d8d2", 0.8)
SIGNAL = mat("signal", "#ff6a2b", 0.7)
BRASS = mat("brass", "#8c6f3d", 0.4)
CERAMIC = mat("ceramic", "#2c4a52", 0.35)
COFFEE = mat("coffee", "#1b0f08", 0.2)
RUG = mat("rug", "#343a45", 1.0)


# ---------------------------------------------------------------- geometry
def link(o, atlas, parent=None, **props):
    scene.collection.objects.link(o)
    o["atlas"] = atlas
    for k, v in props.items():
        o[k] = v
    if parent:
        o.parent = parent
        o.matrix_parent_inverse = parent.matrix_world.inverted()
    return o


def from_bm(name, bm, material, atlas, parent=None, smooth=False, **props):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    for m in material if isinstance(material, (list, tuple)) else [material]:
        me.materials.append(m)
    return link(o, atlas, parent, **props)


def box(name, c, s, material, atlas, bevel=0.003, seg=2, rot=(0, 0, 0), parent=None, **props):
    """c centre and s size in three axes; rot = three-space euler XYZ."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(s[0], s[2], s[1]), verts=bm.verts)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(s) * 0.45), segments=seg, affect="EDGES", profile=0.5)
    o = from_bm(name, bm, material, atlas, None, smooth=bevel > 0, **props)
    if bevel > 0:
        o.data.set_sharp_from_angle(angle=math.radians(40))
    o.location = P(*c)
    o.rotation_euler = R(*rot)
    settle(o, parent)
    return o


def R(x, y, z):
    """three.js euler XYZ to a Blender euler."""
    m = Euler((x, y, z), "XYZ").to_matrix()
    # three applies X then Y then Z as Rx*Ry*Rz
    m = Matrix.Rotation(x, 3, "X") @ Matrix.Rotation(y, 3, "Y") @ Matrix.Rotation(z, 3, "Z")
    c = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
    return (c @ m @ c.transposed()).to_euler()


def settle(o, parent):
    if parent:
        bpy.context.view_layer.update()
        w = o.matrix_world.copy()
        o.parent = parent
        o.matrix_parent_inverse = parent.matrix_world.inverted()
        o.matrix_world = w


def empty(name, c, rot=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = 0.05
    scene.collection.objects.link(o)
    o.location = P(*c)
    o.rotation_euler = R(*rot)
    o["contract"] = True
    settle(o, parent)
    bpy.context.view_layer.update()
    return o


def cyl(name, a, b, r, material, atlas, r2=None, seg=20, parent=None, caps=True):
    a, b = P(*a), P(*b)
    d = b - a
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=d.length)
    o = from_bm(name, bm, material, atlas, smooth=True)
    o.data.set_sharp_from_angle(angle=math.radians(40))
    o.location = (a + b) / 2
    o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    settle(o, parent)
    return o


def cable(name, pts, r=0.0025, material=None, atlas="desk"):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = 1
    cu.resolution_u = 6
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = P(*p)
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    o = bpy.data.objects.new(name, cu)
    scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    o = bpy.data.objects.new(name, me)
    me.materials.clear()
    me.materials.append(material or RUBBER)
    me.shade_smooth()
    return link(o, atlas)


def quad(name, w, h, material, atlas, matrix=None, c=(0, 0, 0), rot=(0, 0, 0), parent=None, **props):
    """Upright w x h quad facing three +Z, with a 0..1 UVMap."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    for i, c2 in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.data[i].uv = c2
    me.materials.append(material)
    o = bpy.data.objects.new(name, me)
    link(o, atlas, **props)
    o.location = P(*c)
    o.rotation_euler = R(*rot)
    settle(o, parent)
    return o


def asset(name, atlas, c, rot_y=0.0, scale=1.0, tilt=(0, 0), fix=None):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ASSETS, name, name + ".gltf"))
    new = [o for o in bpy.data.objects if o not in before]
    M = Matrix.Translation(P(*c)) @ Matrix.Rotation(rot_y, 4, "Z") @ Matrix.Scale(scale, 4)
    for o in new:
        o.matrix_world = M @ o.matrix_world
        o["atlas"] = atlas
        for s in o.material_slots:
            fix and fix(s.material)
    return new


def diffuse_only(value=1.0, sat=1.0, tint=None):
    """The bake has no reflections, so metal would come out black."""

    def f(m):
        nt = m.node_tree
        b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
        for l in list(b.inputs["Metallic"].links):
            nt.links.remove(l)
        b.inputs["Metallic"].default_value = 0
        if b.inputs["Base Color"].links and (value != 1 or sat != 1 or tint):
            src = b.inputs["Base Color"].links[0].from_socket
            hs = nt.nodes.new("ShaderNodeHueSaturation")
            hs.inputs["Value"].default_value = value
            hs.inputs["Saturation"].default_value = sat
            nt.links.new(src, hs.inputs["Color"])
            nt.links.new(hs.outputs[0], b.inputs["Base Color"])

    return f


def light(name, kind, c, power, color, size=0.1, target=None, size_y=None, group="base", spot=None, blend=0.5):
    l = bpy.data.lights.new(name, kind)
    l.energy = power
    l.color = srgb(color)[:3]
    if kind == "AREA":
        l.size = size
        if size_y:
            l.shape = "RECTANGLE"
            l.size_y = size_y
    else:
        l.shadow_soft_size = size
    if spot:
        l.spot_size = spot
        l.spot_blend = blend
    o = bpy.data.objects.new(name, l)
    scene.collection.objects.link(o)
    o.location = P(*c)
    if target:
        o.rotation_euler = (P(*target) - P(*c)).to_track_quat("-Z", "Y").to_euler()
    o["light_group"] = group
    return o


# ---------------------------------------------------------------- shell
W, H, BACK, FRONT = 2.6, 2.8, -1.6, 3.4
D = FRONT - BACK
box("floor", (0, -0.05, (FRONT + BACK) / 2), (2 * W, 0.1, D), FLOOR, "room", 0)
box("ceiling", (0, H + 0.05, (FRONT + BACK) / 2), (2 * W, 0.1, D), CEIL, "room", 0)
box("wall_back", (0, H / 2, BACK - 0.05), (2 * W + 0.4, H, 0.1), PLASTER, "room", 0)
box("wall_right", (W + 0.05, H / 2, (FRONT + BACK) / 2), (0.1, H, D), PLASTER, "room", 0)
# left wall around a window
wz0, wz1, wy0, wy1 = -1.0, 0.25, 1.05, 2.3
for n, (z0, z1, y0, y1) in {
    "a": (BACK, wz0, 0, H),
    "b": (wz1, FRONT, 0, H),
    "c": (wz0, wz1, 0, wy0),
    "d": (wz0, wz1, wy1, H),
}.items():
    box("wall_left_" + n, (-W - 0.09, (y0 + y1) / 2, (z0 + z1) / 2), (0.18, y1 - y0, z1 - z0), PLASTER, "room", 0)
for i, (c, s) in enumerate([
    ((0, 0.045, BACK + 0.008), (2 * W, 0.09, 0.016)),
    ((W - 0.008, 0.045, (FRONT + BACK) / 2), (0.016, 0.09, D)),
    ((-W + 0.008, 0.045, (FRONT + BACK) / 2), (0.016, 0.09, D)),
]):
    box(f"skirting_{i}", c, s, BLACK, "room", 0.002, 1)
wc, wm = (wy0 + wy1) / 2, (wz0 + wz1) / 2
fx = -W - 0.10
for i, (c, s) in enumerate([
    ((fx, wy0 + 0.025, wm), (0.06, 0.05, wz1 - wz0)),
    ((fx, wy1 - 0.025, wm), (0.06, 0.05, wz1 - wz0)),
    ((fx, wc, wz0 + 0.025), (0.06, wy1 - wy0, 0.05)),
    ((fx, wc, wz1 - 0.025), (0.06, wy1 - wy0, 0.05)),
    ((fx, wc, wm), (0.05, wy1 - wy0, 0.035)),
    ((-W - 0.02, wy0 - 0.012, wm), (0.2, 0.024, wz1 - wz0 + 0.06)),
]):
    box(f"window_{i}", c, s, OAK if i == 5 else BLACK, "room", 0.004)

# night outside: sky, roofs and a few lit windows
SKY = mat("sky", "#22324f", emit=1.1)
ROOF = mat("roof", "#0a0f19", emit=0.25)
quad("sky", 9, 5, SKY, "room", c=(-7, 2.4, wm), rot=(0, math.pi / 2, 0))
z = -4.0
while z < 4:
    w, h = random.uniform(0.7, 1.3), random.uniform(1.0, 2.0)
    d = random.uniform(-6.4, -5.4)
    box("house", (d, h / 2, z + w / 2), (0.5, h, w * 0.97), ROOF, "room", 0)
    bm = bmesh.new()
    vs = [bm.verts.new(P(d + 0.26, h, z)), bm.verts.new(P(d + 0.26, h, z + w)), bm.verts.new(P(d + 0.26, h + w * 0.45, z + w / 2))]
    bm.faces.new(vs)
    from_bm("gable", bm, ROOF, "room")
    for k in range(3):
        if random.random() < 0.45:
            warm = mat(f"lit_{k}", ["#ffb765", "#ffd19a", "#f0a050"][k], emit=1.6)
            quad("lit", 0.09, 0.13, warm, "room", c=(d + 0.262, h - 0.25 - 0.3 * random.randint(0, 1), z + w * (0.25 + 0.25 * k)), rot=(0, math.pi / 2, 0))
    z += w

# rug under desk chair
box("rug", (-0.1, 0.006, 0.25), (2.3, 0.012, 1.6), RUG, "room", 0.004, 1)

# ---------------------------------------------------------------- desk
DT = 0.74
box("desk_top", (0, DT - 0.018, -1.12), (2.0, 0.036, 0.85), OAK, "desk", 0.004)
for sx in (-0.9, 0.9):
    for dz in (-0.36, 0.36):
        box("desk_leg", (sx, 0.352, -1.12 + dz), (0.04, 0.704, 0.04), BLACK, "desk", 0.003)
    box("desk_rail", (sx, 0.02, -1.12), (0.04, 0.04, 0.72), BLACK, "desk", 0.003)
    box("desk_rail", (sx, 0.684, -1.12), (0.04, 0.04, 0.72), BLACK, "desk", 0.003)
box("desk_tray", (0, 0.6, -1.42), (1.3, 0.05, 0.12), BLACK, "desk", 0.004)
box("power_strip", (0.1, 0.645, -1.42), (0.42, 0.045, 0.055), WHITE, "desk", 0.004)

box("mat_edge", (0, DT + 0.0012, -1.09), (1.656, 0.0024, 0.726), RUBBER, "desk", 0)
m = quad("desk_mat", 1.65, 0.72, image_mat("mat", "desk-mat.png", rough=0.9), "print", c=(0, DT + 0.0027, -1.09), rot=(-math.pi / 2, 0, 0), weight=1.0)

# monitor: 32 inch 16:9
MY, MZ = 1.17, -1.30
box("mon_body", (0, MY, MZ - 0.016), (0.722, 0.416, 0.03), PLASTIC, "desk", 0.006, 3)
box("mon_back", (0, MY, MZ - 0.045), (0.46, 0.27, 0.05), PLASTIC, "desk", 0.02, 3)
cyl("mon_neck", (0, DT + 0.01, MZ - 0.1), (0, MY - 0.03, MZ - 0.1), 0.02, BLACK, "desk")
box("mon_joint", (0, MY - 0.02, MZ - 0.08), (0.07, 0.07, 0.06), BLACK, "desk", 0.01)
box("mon_foot", (0, DT + 0.009, MZ - 0.05), (0.26, 0.012, 0.2), BLACK, "desk", 0.005, 3)
box("mon_led", (0.33, MY - 0.2025, MZ + 0.0), (0.008, 0.002, 0.002), mat("led", "#8fb9bd", emit=2), "desk", 0)
e = empty("screen_monitor", (0, MY, MZ))
quad("screen_monitor_mesh", 0.70, 0.394, image_mat("scr_mon", "screen-monitor.png", emit=1.5), "", c=(0, MY, MZ + 0.0002), parent=e, unlit=True)


# keyboard, 75 percent layout with a real gap between caps
def keyboard(cx, y, cz, u=0.019, atlas="desk"):
    rows = [
        [1] * 16,
        [1] * 13 + [2, 1],
        [1.5] + [1] * 12 + [1.5, 1],
        [1.75] + [1] * 11 + [2.25, 1],
        [2.25] + [1] * 10 + [1.75, 1, 1],
        [1.25, 1.25, 1.25, 6.25, 1, 1, 1, 1, 1, 1],
    ]
    w, d = 16 * u, 6 * u
    box("kbd_case", (cx, y + 0.009, cz), (w + 0.014, 0.018, d + 0.014), PLASTIC, atlas, 0.004, 3, rot=(math.radians(4), 0, 0))
    g = empty("kbd_glow", (cx, y + 0.0195, cz))
    quad("kbd_glow_mesh", w, d, mat("kbd_light", "#3f6c86", emit=0.5), "", c=(cx, y + 0.0195, cz), rot=(-math.pi / 2 + math.radians(4), 0, 0), parent=g, unlit=True)
    bm = bmesh.new()
    tilt = math.radians(4)
    accent = []
    for r, row in enumerate(rows):
        x = -w / 2
        for k, kw in enumerate(row):
            kx, kz = x + kw * u / 2, -d / 2 + (r + 0.5) * u
            x += kw * u
            res = bmesh.ops.create_cube(bm, size=1)["verts"]
            for v in res:
                top = v.co.z > 0
                sx, sy = (kw * u - 0.0075, u - 0.0075) if top else (kw * u - 0.002, u - 0.002)
                sculpt = [0.0098, 0.0088, 0.008, 0.0076, 0.0082, 0.0085][r]
                v.co = Vector((v.co.x * sx + kx, v.co.y * sy - kz, sculpt if top else 0.001))
            fs = {f for v in res for f in v.link_faces}
            if (r, k) in ((0, 0), (3, 12)):
                accent += fs
            es = {e for f in fs for e in f.edges}
            bmesh.ops.bevel(bm, geom=list(es), offset=0.0012, segments=2, affect="EDGES", profile=0.5)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(tilt, 3, "X"))
    o = from_bm("kbd_keys", bm, KEYCAP, atlas, smooth=True, weight=1.6)
    o.location = P(cx, y + 0.0195, cz)


KZ = -0.90
keyboard(-0.05, DT + 0.003, KZ)
cable("kbd_cable", [(-0.05, DT + 0.012, KZ - 0.06), (-0.12, DT + 0.007, -1.1), (-0.05, DT + 0.007, -1.3), (-0.02, DT + 0.006, -1.5), (0, 0.66, -1.555)])


# mouse: low ergonomic body, split buttons, wheel, two side buttons
def mouse(cx, y, cz, yaw):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=20, radius=1)
    for v in bm.verts:
        x, yy, zz = v.co
        s = lambda t, p: math.copysign(abs(t) ** p, t)
        x, yy = s(x, 0.8), s(yy, 0.8)
        z2 = max(zz, 0) ** 0.75 * (1 - 0.22 * (yy + 0.25) ** 2) * 0.039
        waist = 1 - 0.1 * math.exp(-((yy - 0.1) ** 2) / 0.12)
        v.co = Vector((x * 0.0315 * waist, yy * 0.062, z2 + (0.0015 if zz >= 0 else 0)))
    o = from_bm("mouse_body", bm, PLASTIC, "desk", smooth=True, weight=1.5)
    g = bpy.data.objects.new("mouse_tmp", None)
    scene.collection.objects.link(g)
    parts = [o]
    seam = box("mouse_seam", (0, 0.0345, -0.033), (0.0011, 0.012, 0.052), RUBBER, "desk", 0, rot=(0.28, 0, 0))
    wheel = cyl("mouse_wheel", (-0.004, 0.0325, -0.036), (0.004, 0.0325, -0.036), 0.0085, KEYCAP_ACCENT, "desk", seg=24)
    b1 = box("mouse_side", (-0.0286, 0.0215, -0.012), (0.004, 0.006, 0.019), KEYCAP_ACCENT, "desk", 0.0016, rot=(0, 0, -0.35))
    b2 = box("mouse_side", (-0.0286, 0.0215, 0.0105), (0.004, 0.006, 0.019), KEYCAP_ACCENT, "desk", 0.0016, rot=(0, 0, -0.35))
    parts += [seam, wheel, b1, b2]
    M = Matrix.Translation(P(cx, y, cz)) @ Matrix.Rotation(yaw, 4, "Z")
    bpy.context.view_layer.update()
    for p in parts:
        p.matrix_world = M @ p.matrix_world
    bpy.data.objects.remove(g)


mouse(0.235, DT + 0.003, KZ + 0.005, 0.12)
cable("mouse_cable", [(0.228, DT + 0.012, KZ - 0.056), (0.25, DT + 0.006, -1.05), (0.2, DT + 0.006, -1.25), (0.08, DT + 0.006, -1.5), (0.06, 0.66, -1.555)], 0.0017)
cable("mon_cable", [(0, 1.05, -1.37), (0.02, 0.9, -1.45), (0.0, 0.76, -1.555), (0.05, 0.67, -1.44)], 0.0035)
cable("floor_cable", [(0.28, 0.645, -1.42), (0.55, 0.4, -1.5), (0.6, 0.1, -1.55), (0.72, 0.012, -1.56), (1.0, 0.2, -1.59)], 0.004)
box("wall_socket", (1.0, 0.27, BACK + 0.006), (0.08, 0.08, 0.012), WHITE, "desk", 0.003)

# mug, closed notebook and pen
cyl("mug", (-0.9, DT + 0.003, -0.97), (-0.9, DT + 0.098, -0.97), 0.039, CERAMIC, "desk", 0.041, 32)
cyl("mug_coffee", (-0.9, DT + 0.0985, -0.97), (-0.9, DT + 0.0988, -0.97), 0.036, COFFEE, "desk", seg=32)
cable("mug_handle", [(-0.938, DT + 0.08, -0.97), (-0.968, DT + 0.07, -0.965), (-0.966, DT + 0.035, -0.965), (-0.938, DT + 0.025, -0.97)], 0.0055, CERAMIC)
box("notebook", (-0.62, DT + 0.011, -1.28), (0.15, 0.016, 0.21), mat("notebook", "#8a3d24", 0.8), "desk", 0.003, rot=(0, 0.22, 0))
cyl("pen", (-0.655, DT + 0.023, -1.2), (-0.6, DT + 0.023, -1.33), 0.004, BLACK, "desk", 0.0036, 12)

# ---------------------------------------------------------------- laptop
LX, LZ, LYAW = 0.70, -1.03, math.radians(-25)
LID = math.radians(111.4)
lap = empty("laptop", (LX, DT + 0.003, LZ), (0, LYAW, 0))
LM = lap.matrix_world.copy()


def on_lap(o):
    """Places an object modelled around the laptop's own origin."""
    bpy.context.view_layer.update()
    o.matrix_world = LM @ o.matrix_world
    bpy.context.view_layer.update()
    return o


def adopt(o, parent):
    bpy.context.view_layer.update()
    w = o.matrix_world.copy()
    o.parent = parent
    o.matrix_parent_inverse = parent.matrix_world.inverted()
    o.matrix_world = w


for o in [
    box("lap_base", (0, 0.008, 0), (0.335, 0.015, 0.235), ALU, "desk", 0.005, 3, weight=1.4),
    box("lap_pad", (0, 0.0157, 0.072), (0.125, 0.0008, 0.074), mat("pad", "#41464d", 0.35), "desk", 0.0003, 1),
]:
    adopt(on_lap(o), lap)
bm = bmesh.new()
for r in range(6):
    n = 14 if r < 5 else 9
    widths = [1] * 14 if r < 5 else [1, 1, 1, 1.25, 5.25, 1.25, 1, 1, 1.5]
    x = -0.1435
    for k in range(n):
        kw = widths[k] * 0.0205
        res = bmesh.ops.create_cube(bm, size=1)["verts"]
        zc = -0.092 + r * 0.0195 + (0.003 if r == 0 else 0)
        for v in res:
            v.co = Vector((v.co.x * (kw - 0.003) + x + kw / 2, v.co.y * (0.0165 if r else 0.010) - zc, 0.0157 + (v.co.z + 0.5) * 0.0012))
        x += kw
o = on_lap(from_bm("lap_keys", bm, KEYCAP, "desk", weight=1.6))
adopt(o, lap)
gl = empty("lap_glow", (LX, DT + 0.019, LZ), (0, LYAW, 0), lap)
o = quad("lap_glow_mesh", 0.291, 0.118, mat("lap_light", "#6a1710", emit=0.35), "", c=(0, 0.01575, -0.044), rot=(-math.pi / 2, 0, 0), unlit=True)
adopt(on_lap(o), gl)

hinge = empty("laptop_lid", (0, 0, 0))
hinge.matrix_world = LM @ Matrix.Translation(P(0, 0.0165, -0.1135))
bpy.context.view_layer.update()
adopt(hinge, lap)
HM = hinge.matrix_world.copy()
# modelled closed: lid lies on the base, screen facing down
lid = box("lap_lid", (0, 0.0035, 0.1155), (0.335, 0.006, 0.233), ALU, "desk", 0.0025, 3, weight=1.2)
bez = box("lap_bezel", (0, 0.0002, 0.1155), (0.327, 0.0008, 0.225), PLASTIC, "desk", 0)
scr = empty("screen_laptop", (0, -0.0006, 0.1155), (math.pi / 2, 0, 0))
sq = quad("screen_laptop_mesh", 0.312, 0.195, image_mat("scr_lap", "screen-laptop.png", emit=1.3), "", c=(0, -0.0006, 0.1155), rot=(math.pi / 2, 0, 0), unlit=True)
adopt(sq, scr)
for o in (lid, bez, scr):
    bpy.context.view_layer.update()
    o.matrix_world = HM @ o.matrix_world
    adopt(o, hinge)
hinge["open"] = -LID
hinge.matrix_world = HM @ R(-LID, 0, 0).to_matrix().to_4x4()  # baked open; export.py closes it
box("howto_card", (0.455, DT + 0.0036, -0.86), (0.085, 0.0008, 0.06), PAPER, "desk", 0, rot=(0, 0.1, 0))
quad("howto_art", 0.085, 0.06, image_mat("howto", "howto-card.png", rough=0.9), "print", c=(0.455, DT + 0.0042, -0.86), rot=(-math.pi / 2, 0, 0.1), weight=1.6)

# ---------------------------------------------------------------- desk chair, pushed aside
CH = (-0.95, 0.12)
yaw = math.radians(-38)


def chair():
    parts = []
    for i in range(5):
        a = i * 2 * math.pi / 5 + 0.3
        parts.append(box("ch_leg", (0.15 * math.cos(a), 0.075, 0.15 * math.sin(a)), (0.31, 0.024, 0.04), BLACK, "side", 0.008, rot=(0, -a, 0)))
        parts.append(cyl("ch_wheel", (0.3 * math.cos(a) - 0.012 * math.sin(a), 0.028, 0.3 * math.sin(a) + 0.012 * math.cos(a)), (0.3 * math.cos(a) + 0.012 * math.sin(a), 0.028, 0.3 * math.sin(a) - 0.012 * math.cos(a)), 0.027, RUBBER, "side"))
    parts.append(cyl("ch_post", (0, 0.07, 0), (0, 0.42, 0), 0.026, BLACK, "side"))
    parts.append(box("ch_seat", (0, 0.465, 0), (0.49, 0.08, 0.48), FABRIC, "side", 0.035, 4))
    parts.append(box("ch_back", (0, 0.80, 0.235), (0.45, 0.5, 0.055), FABRIC, "side", 0.026, 4, rot=(0.12, 0, 0)))
    parts.append(box("ch_spine", (0, 0.6, 0.265), (0.06, 0.36, 0.025), BLACK, "side", 0.008, rot=(0.1, 0, 0)))
    for s in (-1, 1):
        parts.append(box("ch_arm", (s * 0.27, 0.66, 0.02), (0.06, 0.025, 0.25), PLASTIC, "side", 0.01, 3))
        parts.append(box("ch_arm_post", (s * 0.27, 0.555, 0.04), (0.03, 0.2, 0.04), BLACK, "side", 0.006))
    M = Matrix.Translation(P(CH[0], 0.012, CH[1])) @ Matrix.Rotation(yaw, 4, "Z")
    bpy.context.view_layer.update()
    for p in parts:
        p.matrix_world = M @ p.matrix_world


chair()

# ---------------------------------------------------------------- hardware bench
BX, BZ = -2.31, -0.56
box("bench_top", (BX, DT - 0.018, BZ), (0.55, 0.036, 1.0), OAK, "side", 0.004, weight=1.5)
for dx in (-0.23, 0.23):
    for dz in (-0.45, 0.45):
        box("bench_leg", (BX + dx, 0.352, BZ + dz), (0.035, 0.704, 0.035), BLACK, "side", 0.003)
box("bench_shelf", (BX, 0.2, BZ), (0.5, 0.02, 0.92), BLACK, "side", 0.003)
box("parts_case", (BX, 0.285, BZ - 0.2), (0.34, 0.15, 0.3), mat("case", "#3a4557", 0.7), "side", 0.012, 3)
box("parts_case_lid", (BX + 0.171, 0.33, BZ - 0.2), (0.008, 0.012, 0.09), BLACK, "side", 0.002)

# RTL-SDR receiver, coax and antenna by the window
box("sdr_body", (-2.22, DT + 0.0125, -0.56), (0.069, 0.017, 0.027), ALU, "side", 0.003, 3, rot=(0, 0.35, 0), weight=2.5)
box("sdr_usb", (-2.18, DT + 0.0125, -0.5745), (0.02, 0.0055, 0.0125), WHITE, "side", 0.0008, rot=(0, 0.35, 0))
cyl("sdr_sma", (-2.262, DT + 0.0125, -0.545), (-2.252, DT + 0.0125, -0.5486), 0.0042, BRASS, "side", seg=12)
cable("coax", [(-2.262, DT + 0.0125, -0.545), (-2.33, DT + 0.004, -0.5), (-2.36, DT + 0.004, -0.66), (-2.42, DT + 0.004, -0.6), (-2.47, DT + 0.02, -0.4), (-2.48, DT + 0.05, -0.38)], 0.0019, atlas="side")
cable("usb_lead", [(-2.172, DT + 0.0125, -0.5775), (-2.1, DT + 0.004, -0.62), (-2.13, DT + 0.004, -0.9), (-2.3, DT + 0.004, -1.0), (-2.56, 0.7, -1.02)], 0.0023, atlas="side")
AX, AZ = -2.48, -0.36
cyl("ant_base", (AX, DT, AZ), (AX, DT + 0.035, AZ), 0.032, BLACK, "side", 0.026, 28)
cyl("ant_hub", (AX, DT + 0.035, AZ), (AX, DT + 0.075, AZ), 0.011, PLASTIC, "side", 0.009)
for s in (-1, 1):
    cyl("ant_arm", (AX, DT + 0.068, AZ), (AX + 0.02, DT + 0.36, AZ + s * 0.17), 0.0028, WHITE, "side", 0.0016, 10)
    cyl("ant_tip", (AX + 0.02, DT + 0.36, AZ + s * 0.17), (AX + 0.0204, DT + 0.366, AZ + s * 0.1735), 0.0034, WHITE, "side", seg=10)

# bench note, notebook with a pencil, small screwdriver
note_art = image_mat("note", "bench-note.png", rough=0.9)
for side in (0, 1):  # folded card
    q = quad("bench_note", 0.2, 0.15, note_art if side == 0 else PAPER, "print", weight=1.3 if side == 0 else 0.3)
    lean = math.radians(20)
    turn = Matrix.Rotation(math.radians(48) + side * math.pi, 4, "Z")
    q.matrix_world = Matrix.Translation(P(-2.23, DT, -0.77)) @ turn @ Matrix.Translation(P(0, math.cos(lean) * 0.075, math.sin(lean) * 0.075)) @ R(-lean, 0, 0).to_matrix().to_4x4()
box("bench_book", (-2.24, DT + 0.007, -0.28), (0.17, 0.014, 0.23), mat("graph_book", "#26313f", 0.8), "side", 0.002, rot=(0, -0.2, 0))
cyl("driver_grip", (-2.13, DT + 0.009, -0.44), (-2.17, DT + 0.009, -0.4), 0.008, CERAMIC, "side", seg=8)
cyl("driver_shaft", (-2.17, DT + 0.009, -0.4), (-2.215, DT + 0.009, -0.355), 0.002, WHITE, "side", seg=8)

lampobjs = asset("desk_lamp_arm_01", "side", (-2.40, DT + 0.03, -0.93), rot_y=math.radians(150), fix=diffuse_only(0.95))
empty("lamp", (-2.40, DT + 0.03, -0.93))

# ---------------------------------------------------------------- library
SX, SZ = -1.75, BACK + 0.262
asset("drawer_cabinet", "side", (SX, 0, SZ), fix=diffuse_only(0.62, 1.0))
asset("potted_plant_04", "side", (SX + 0.4, 1.765, SZ), fix=diffuse_only())
box("shelf_strip", (SX, 1.712, SZ + 0.2), (1.0, 0.008, 0.012), mat("strip", "#ffc48a", emit=5), "side", 0)
box("shelf_strip", (SX, 1.402, SZ + 0.2), (1.0, 0.008, 0.012), mat("strip"), "side", 0)
BOOKS = [
    [("agentwarden", "#24344f"), ("cra-copilot", "#3f4f45"), ("elastic-siem-ai-soc-automation", "#4a3550"), ("susie-ai-compliance-review", "#5a4a36")],
    [("adsb-spoofing-detector", "#2c5560"), ("ai-jailbreak-lab", "#5a2f33"), ("ai-agent-permission-audit", "#3a4557")],
]
LEAN = math.radians(-9)
for row, y in zip(BOOKS, (1.132, 1.453)):
    gap = 0.232
    x0 = SX - gap * (len(row) - 1) / 2 + (0.0 if len(row) == 4 else -0.05)
    for i, (slug, cloth) in enumerate(row):
        bx, bz = x0 + i * gap, SZ + 0.10
        t, bw, bh = random.uniform(0.018, 0.03), 0.18, 0.24
        node = empty("book_" + slug, (bx, y, bz), (LEAN, 0, 0))
        NM = node.matrix_world.copy()
        cl = mat("cloth_" + slug, cloth, 0.9)
        parts = [
            box("bk_block", (0.003, bh / 2, 0), (bw - 0.008, bh - 0.008, t - 0.005), PAPER, "print", 0, weight=0.5),
            box("bk_back", (0, bh / 2, -t / 2), (bw, bh, 0.0025), cl, "print", 0.0008, 1, weight=0.4),
            box("bk_front", (0, bh / 2, t / 2), (bw, bh, 0.0025), cl, "print", 0.0008, 1, weight=0.4),
            quad("bk_cover", bw - 0.001, bh - 0.001, image_mat("cov_" + slug, f"book-{slug}-cover.png", rough=0.85), "print", c=(0, bh / 2, t / 2 + 0.0015), weight=1.5),
            quad("bk_spine", t + 0.002, bh, image_mat("spn_" + slug, f"book-{slug}-spine.png", rough=0.85), "print", c=(-bw / 2 - 0.0006, bh / 2, 0), rot=(0, -math.pi / 2, 0), weight=0.8),
        ]
        bpy.context.view_layer.update()
        for p in parts:
            p.matrix_world = NM @ p.matrix_world
            adopt(p, node)
        # wire easel lip so the book has a reason to stay up
        box("bk_lip", (bx, y + 0.004, bz + 0.028), (0.11, 0.008, 0.004), BLACK, "side", 0.001, 1)
        cyl("bk_prop", (bx, y + 0.005, bz - 0.07), (bx, y + 0.16, bz - 0.044), 0.003, BLACK, "side", seg=8)

# ---------------------------------------------------------------- achievement wall
WZ = BACK


def award(aid, art, x, y, w, h, style):
    node = empty("award_" + aid, (x, y, WZ + 0.02))
    q = lambda ww, hh, z: adopt(quad("aw_art", ww, hh, image_mat("aw_" + aid, art, rough=0.7), "print", c=(x, y, z), weight=1.5), node)
    if style == "frame":
        f, dp = 0.018, 0.028
        for c, s in [((x, y + h / 2 + f / 2, WZ + dp / 2), (w + 2 * f, f, dp)), ((x, y - h / 2 - f / 2, WZ + dp / 2), (w + 2 * f, f, dp)), ((x - w / 2 - f / 2, y, WZ + dp / 2), (f, h, dp)), ((x + w / 2 + f / 2, y, WZ + dp / 2), (f, h, dp))]:
            adopt(box("aw_frame", c, s, BLACK, "print", 0.002, 1, weight=0.6), node)
        adopt(box("aw_back", (x, y, WZ + 0.006), (w + 0.01, h + 0.01, 0.008), PLASTIC, "print", 0, weight=0.1), node)
        q(w, h, WZ + 0.014)
    elif style == "badge":
        adopt(box("aw_card", (x, y, WZ + 0.012), (w, h, 0.006), PLASTIC, "print", 0.003, 2, weight=0.4), node)
        q(w - 0.006, h - 0.006, WZ + 0.0156)
        adopt(box("aw_clip", (x, y + h / 2 + 0.018, WZ + 0.014), (0.03, 0.045, 0.008), ALU, "print", 0.003, 2), node)
        top = 2.13
        for s in (-1, 1):
            a, b = Vector((x + s * 0.012, y + h / 2 + 0.04)), Vector((x + s * 0.055, top))
            mid, ln = (a + b) / 2, (b - a).length
            adopt(box("aw_strap", (mid.x, mid.y, WZ + 0.012 + 0.003 * s), (0.02, ln, 0.0016), mat("strap", "#a9441a", 0.95), "print", 0, rot=(0, 0, -math.atan2(b.x - a.x, b.y - a.y)), weight=0.6), node)
        adopt(cyl("aw_peg", (x, top - 0.004, WZ), (x, top - 0.004, WZ + 0.05), 0.0095, OAK, "print"), node)
    elif style == "plate":
        adopt(box("aw_plate", (x, y, WZ + 0.026), (w, h, 0.008), WHITE, "print", 0.003, 2, weight=0.4), node)
        q(w - 0.008, h - 0.008, WZ + 0.0304)
        for sx in (-1, 1):
            for sy in (-1, 1):
                px, py = x + sx * (w / 2 - 0.018), y + sy * (h / 2 - 0.018)
                adopt(cyl("aw_bolt", (px, py, WZ), (px, py, WZ + 0.036), 0.0065, BRASS, "print", seg=16), node)
    elif style == "plaque":
        adopt(box("aw_board", (x, y, WZ + 0.011), (w + 0.05, h + 0.05, 0.022), OAK, "print", 0.006, 3, weight=0.7), node)
        q(w, h, WZ + 0.0228)
    return node


award("hacker-contest", "award-hacker-contest.png", 1.36, 1.56, 0.36, 0.45, "badge")
award("google-cyber", "award-google-cyber.png", 1.87, 1.80, 0.44, 0.32, "frame")
award("futury", "award-futury.png", 1.87, 1.36, 0.40, 0.30, "plate")
award("gray-swan", "award-gray-swan.png", 2.33, 1.34, 0.26, 0.26, "plaque")
award("bac", "award-bac.png", 2.33, 1.81, 0.272, 0.34, "frame")
cyl("pic_light", (1.3, 2.32, WZ + 0.2), (2.4, 2.32, WZ + 0.2), 0.014, BLACK, "room")
for x in (1.45, 2.25):
    cyl("pic_arm", (x, 2.36, WZ), (x, 2.32, WZ + 0.2), 0.006, BLACK, "room", seg=10)
box("pic_emit", (1.85, 2.3065, WZ + 0.2), (1.06, 0.004, 0.014), mat("strip"), "room", 0)

# ---------------------------------------------------------------- side table, phone, armchair, floor lamp
TX, TZ, TH = 1.75, -0.35, 0.548
asset("side_table_01", "side", (TX, 0, TZ), fix=diffuse_only(0.75, 0.95))
asset("modern_arm_chair_01", "side", (2.05, 0, 0.62), rot_y=math.radians(-62), fix=diffuse_only(0.8, 0.9))
cyl("fl_base", (2.33, 0, -0.92), (2.33, 0.02, -0.92), 0.13, BLACK, "side", seg=36)
cyl("fl_pole", (2.33, 0.02, -0.92), (2.33, 1.16, -0.92), 0.009, BLACK, "side")
SHADE = mat("shade", "#ffc58c", emit=1.0)
cyl("fl_shade", (2.33, 0.86, -0.92), (2.33, 1.10, -0.92), 0.15, SHADE, "side", 0.12, 40, caps=False)

TILT = math.radians(-37)
PC = (TX - 0.02, TH + 0.074, TZ + 0.03)
PYAW = math.radians(-12)
ph = empty("phone", PC, (0, 0, 0))
ph.matrix_world = Matrix.Translation(P(*PC)) @ R(0, PYAW, 0).to_matrix().to_4x4() @ R(TILT, 0, 0).to_matrix().to_4x4()
bpy.context.view_layer.update()
PM = ph.matrix_world.copy()
TITAN = mat("titanium", "#2a2b2e", 0.4)
scr = empty("screen_phone", (0, 0, 0))
scr.matrix_world = PM @ Matrix.Translation(P(0, 0, 0.0048))
sq = quad("screen_phone_mesh", 0.0665, 0.1441, image_mat("scr_ph", "screen-phone.png", emit=1.2), "", c=(0, 0, 0.0048), unlit=True)
parts = [box("ph_body", (0, 0, 0), (0.0706, 0.1466, 0.0083), TITAN, "side", 0.0035, 4, weight=2), box("ph_glass", (0, 0, 0.0040), (0.0682, 0.1441, 0.0006), RUBBER, "side", 0.0002, 1)]
for i, (dx, dy) in enumerate([(-0.017, 0.052), (-0.017, 0.030), (0.004, 0.041)]):
    parts.append(cyl("ph_cam", (dx, dy, -0.004), (dx, dy, -0.0075), 0.0085, BLACK, "side"))
parts.append(cyl("ph_puck", (0, 0.0, -0.0045), (0, 0.0, -0.013), 0.028, WHITE, "side", seg=36))
for o in parts + [sq]:
    bpy.context.view_layer.update()
    o.matrix_world = PM @ o.matrix_world
adopt(sq, scr)
for o in parts:
    adopt(o, ph)
adopt(scr, ph)
back = PM @ P(0, 0, -0.013)
bk = (back.x, back.z, -back.y)
cyl("stand_arm", (bk[0] - 0.02, TH + 0.012, bk[2] - 0.05), bk, 0.007, ALU, "side")
box("stand_foot", (TX - 0.02, TH + 0.005, TZ + 0.02), (0.085, 0.010, 0.13), ALU, "side", 0.005, 3, rot=(0, PYAW, 0))
cable("phone_cable", [(bk[0], bk[1], bk[2] - 0.006), (bk[0] - 0.02, TH + 0.05, bk[2] - 0.09), (TX - 0.05, TH + 0.004, TZ - 0.15), (TX, TH - 0.02, TZ - 0.235), (TX + 0.05, 0.1, TZ - 0.3), (2.0, 0.01, -1.3)], 0.0018, WHITE, "side")

# ---------------------------------------------------------------- evidence markers (folded card, unlit)
MARK = {
    "projects": ((0.30, DT + 0.004, -1.17), 0.15),
    "skills": ((0.985, DT + 0.001, -0.86), -0.35),
    "hardware": ((-2.11, DT, -0.15), 0.75),
    "library": ((-1.33, 1.13, SZ + 0.17), 0.12),
    "achievements": ((1.36, 0.0, -1.35), 0.1),
    "contact": ((TX + 0.16, TH, TZ + 0.13), -0.2),
    "about": ((1.12, 0.0, 0.42), 0.35),
}
for i, (sid, (c, yw)) in enumerate(MARK.items(), 1):
    big = c[1] == 0.0
    k = 1.9 if big else (0.62 if sid in ("contact", "library", "projects", "skills") else 0.8)
    w, h, lean = 0.09 * k, 0.12 * k, math.radians(17)
    node = empty("marker_" + sid, c, (0, yw, 0))
    NM = node.matrix_world.copy()
    art = image_mat(f"mk_{i}", f"marker-{i}.png")
    inner = mat("mk_inner", "#6e2a10")
    art.use_backface_culling = inner.use_backface_culling = True
    dz = math.sin(lean) * h / 2
    f = quad("mk_front", w, h, art, "", c=(0, math.cos(lean) * h / 2, dz), rot=(-lean, 0, 0), unlit=True)
    b = quad("mk_back", w, h, art, "", c=(0, math.cos(lean) * h / 2, -dz), rot=(-lean, math.pi, 0), unlit=True)
    b.rotation_euler = (R(0, math.pi, 0).to_matrix() @ R(-lean, 0, 0).to_matrix()).to_euler()
    insides = []
    for o in (f, b):  # the folded card's inside, seen from the open ends
        i2 = quad("mk_inside", w, h, inner, "", unlit=True)
        bpy.context.view_layer.update()
        i2.matrix_world = o.matrix_world @ R(0, math.pi, 0).to_matrix().to_4x4()
        insides.append(i2)
    for o in (f, b, *insides):
        bpy.context.view_layer.update()
        o.matrix_world = NM @ o.matrix_world
        adopt(o, node)

# ---------------------------------------------------------------- lights
light("moon", "AREA", (-3.6, 2.5, wm - 0.1), 420, "#a3b9de", 1.3, (0.2, 0.2, 0.6), 1.3)
light("monitor_fill", "AREA", (0, MY, MZ + 0.02), 14, "#a9c4e6", 0.68, (0, MY - 0.12, 1), 0.38)
light("laptop_fill", "AREA", (LX - 0.08, 0.90, LZ + 0.0), 1.2, "#a9c4e6", 0.25, (0.5, 1.0, -0.4), 0.18)
light("awards", "AREA", (1.85, 2.30, WZ + 0.2), 17, "#ffcf9e", 1.05, (1.85, 1.0, WZ + 0.05), 0.03)
light("strip_top", "AREA", (SX, 1.704, SZ + 0.2), 3.6, "#ffcb98", 1.0, (SX, 1.3, SZ + 0.1), 0.02)
light("strip_low", "AREA", (SX, 1.394, SZ + 0.2), 3.6, "#ffcb98", 1.0, (SX, 1.0, SZ + 0.1), 0.02)
light("floor_lamp", "POINT", (2.33, 0.99, -0.92), 30, "#ffc48f", 0.06)
light("ambient", "AREA", (0.4, 2.6, 2.6), 470, "#ccd0d6", 3.0, (0, 0.6, -1), 1.4)
bpy.context.view_layer.update()
bulb = Vector((0, 0, 0))
for o in lampobjs:
    if o.type == "MESH":
        idx = [i for i, s in enumerate(o.material_slots) if "light" in s.material.name]
        pts = [o.matrix_world @ o.data.vertices[v].co for p in o.data.polygons if p.material_index in idx for v in p.vertices]
        if pts:
            bulb = sum(pts, Vector()) / len(pts)
            nrm = sum(((o.matrix_world.to_3x3() @ p.normal) * p.area for p in o.data.polygons if p.material_index in idx), Vector()).normalized()
            print("LAMP bulb three", round(bulb.x, 3), round(bulb.z, 3), round(-bulb.y, 3), "dir", [round(v, 2) for v in nrm])
aim = (P(-2.2, DT, -0.52) - bulb).normalized()
lb = bulb + aim * 0.13  # clear of the shade
lb = (lb.x, lb.z, -lb.y)
light("lamp_spot", "SPOT", lb, 45, "#ffc58a", 0.03, (-2.2, DT, -0.52), group="lamp", spot=math.radians(120), blend=0.6)

world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.03, 0.033, 0.04, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.25

for me in bpy.data.meshes:
    v = [c for vert in me.vertices for c in vert.co]
    me.attributes.new("ocoord", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", v)
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
print("OBJECTS", len(bpy.data.objects), "TRIS", tris)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=OUT)
