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


PLASTER = mat("plaster", tex="painted_plaster_wall", scale=0.45, tint="#8c919c", bump=0.35, sat=0.1)
FLOOR = mat("floor", tex="herringbone_parquet", scale=0.55, value=0.72, sat=0.8, bump=0.5)
CEIL = mat("ceiling", "#4a515c", 0.9)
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


# ---------------------------------------------------------------- groups, item nodes, hit boxes
def adopt(o, parent):
    bpy.context.view_layer.update()
    w = o.matrix_world.copy()
    o.parent = parent
    o.matrix_parent_inverse = parent.matrix_world.inverted()
    o.matrix_world = w
    return o


def made(fn):
    """Objects created by fn()."""
    before = set(bpy.data.objects)
    fn()
    bpy.context.view_layer.update()
    return [o for o in bpy.data.objects if o not in before]


def move(objs, M):
    bpy.context.view_layer.update()
    for o in [o for o in objs if o.parent not in objs]:
        o.matrix_world = M @ o.matrix_world
    bpy.context.view_layer.update()


def at(x, y, z, yaw=0.0):
    return Matrix.Translation(P(x, y, z)) @ Matrix.Rotation(yaw, 4, "Z")


def item(name, M, w, h, parent=None):
    """Contract node: +Z faces the viewer, origin at the centre of the readable face, never scaled."""
    loc, rot, _ = M.decompose()
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = 0.05
    scene.collection.objects.link(o)
    o.matrix_world = Matrix.LocRotScale(loc, rot, None)
    o["w"], o["h"] = round(w, 4), round(h, 4)
    if parent:
        adopt(o, parent)
    bpy.context.view_layer.update()
    return o


def bounds(objs):
    """World bounds of the meshes, in three axes."""
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in objs if o.type == "MESH" for c in o.bound_box]
    pts = [(p.x, p.z, -p.y) for p in pts]
    return [min(p[i] for p in pts) for i in range(3)], [max(p[i] for p in pts) for i in range(3)]


def hit(name, lo, hi, pad=0.012):
    lo, hi = [v - pad for v in lo], [v + pad for v in hi]
    o = box("hit_" + name, [(a + b) / 2 for a, b in zip(lo, hi)], [b - a for a, b in zip(lo, hi)], mat("hit"), "", 0)
    o.hide_render = True


# ---------------------------------------------------------------- shell
W, H, BACK, FRONT = 2.6, 2.8, -1.6, 2.6
D = FRONT - BACK
box("floor", (0, -0.05, (FRONT + BACK) / 2), (2 * W, 0.1, D), FLOOR, "room", 0)
box("ceiling", (0, H + 0.05, (FRONT + BACK) / 2), (2 * W, 0.1, D), CEIL, "room", 0)
box("wall_back", (0, H / 2, BACK - 0.05), (2 * W + 0.4, H, 0.1), PLASTER, "room", 0)
box("wall_front", (0, H / 2, FRONT + 0.05), (2 * W + 0.4, H, 0.1), PLASTER, "room", 0)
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
    ((0, 0.045, FRONT - 0.008), (2 * W, 0.09, 0.016)),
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
    ((-W - 0.045, wy0 - 0.012, wm), (0.25, 0.024, wz1 - wz0 + 0.06)),
]):
    box(f"window_{i}", c, s, OAK if i == 5 else BLACK, "room", 0.004)

# night outside: sky, roofs and a few lit windows
SKY = mat("sky", "#2b4066", emit=1.1)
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

box("rug", (-0.05, 0.006, 0.3), (2.4, 0.012, 1.7), RUG, "room", 0.004, 1)

# ---------------------------------------------------------------- sign: backlit letters above the monitor
def lettering(name, body, width, x, y, color, extrude, embolden):
    """Solid letters in Archivo, scaled to `width`; returns their height."""
    cu = bpy.data.curves.new(name, "FONT")
    cu.font = bpy.data.fonts.load(os.path.join(GFX, "..", "fonts", "Archivo.ttf"), check_existing=True)
    cu.body = body
    cu.size, cu.offset, cu.extrude, cu.space_character = 0.2, embolden, extrude, 1.06
    cu.align_x, cu.align_y, cu.resolution_u = "CENTER", "CENTER", 4
    o = bpy.data.objects.new(name + "_tmp", cu)
    scene.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    xs, ys = [v.co.x for v in me.vertices], [v.co.y for v in me.vertices]
    k = width / (max(xs) - min(xs))
    me.transform(Matrix.Rotation(math.pi / 2, 4, "X") @ Matrix.Diagonal((k, k, 1, 1)) @ Matrix.Translation((-(max(xs) + min(xs)) / 2, -(max(ys) + min(ys)) / 2, 0)))
    me.update()
    # the faces the visitor reads are unlit (crisp at any distance); the sides are baked
    for nm, keep, m, atlas, props in (
        (name + "_front", lambda n: n.y < -0.9, mat(name + "_face", color, emit=1.0), "", {"unlit": True}),
        (name + "_body", lambda n: abs(n.y) < 0.9, mat("sign_side", "#8f8a80", 0.6), "room", {"weight": 2.0}),
    ):
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.normal)], context="FACES")
        o = from_bm(nm, bm, m, atlas, **props)
        o.location = P(x, y, BACK + 0.055)
    return k * (max(ys) - min(ys))


SX_, SY_, SW_ = 0.08, 2.22, 1.5
SH_ = lettering("sign", "FARES SALHI", SW_, SX_, SY_, "#eeeae0", 0.014, 0.0034)
TY_, TW_ = SY_ - SH_ / 2 - 0.082, 0.88
TH_ = lettering("tagline", "AI security and cybersecurity", TW_, SX_, TY_, "#b4e4ea", 0.008, 0.0028)
for dx in (-0.55, 0, 0.55):
    cyl("sign_pin", (SX_ + dx, SY_, BACK), (SX_ + dx, SY_, BACK + 0.04), 0.008, BLACK, "room", seg=8)
for dx in (-0.3, 0.3):
    cyl("tag_pin", (SX_ + dx, TY_, BACK), (SX_ + dx, TY_, BACK + 0.047), 0.005, BLACK, "room", seg=8)

# ---------------------------------------------------------------- LED strips
CYAN = mat("led_cyan", "#8fb9bd", emit=2.2)
ORANGE = mat("led_orange", "#ff6a2b", emit=3)
box("strip_ceiling", (0, H - 0.05, BACK + 0.015), (2 * W - 0.1, 0.014, 0.014), CYAN, "room", 0)
box("strip_desk", (0, 0.69, -1.54), (2.0, 0.008, 0.01), CYAN, "desk", 0)
box("strip_rear", (0, 0.744, -1.536), (2.16, 0.008, 0.01), mat("led_rear", "#8fd8e0", emit=3.5), "desk", 0)

# ---------------------------------------------------------------- desk
DT = 0.74
box("desk_top", (0, DT - 0.018, -1.12), (2.2, 0.036, 0.85), OAK, "desk", 0.004, weight=1.7)
for sx in (-1.0, 1.0):
    for dz in (-0.36, 0.36):
        box("desk_leg", (sx, 0.352, -1.12 + dz), (0.04, 0.704, 0.04), BLACK, "desk", 0.003)
    box("desk_rail", (sx, 0.02, -1.12), (0.04, 0.04, 0.72), BLACK, "desk", 0.003)
    box("desk_rail", (sx, 0.684, -1.12), (0.04, 0.04, 0.72), BLACK, "desk", 0.003)
box("desk_tray", (0, 0.6, -1.42), (1.3, 0.05, 0.12), BLACK, "desk", 0.004)
box("power_strip", (0.1, 0.645, -1.42), (0.42, 0.045, 0.055), WHITE, "desk", 0.004)

box("mat_edge", (0, DT + 0.0012, -1.09), (1.656, 0.0024, 0.726), RUBBER, "desk", 0)
quad("desk_mat", 1.65, 0.72, image_mat("mat", "desk-mat.png", rough=0.9), "print", c=(0, DT + 0.0027, -1.09), rot=(-math.pi / 2, 0, 0), weight=0.75)

# monitor: 41 inch 16:9
MY, MZ, MW, MH = 1.19, -1.30, 0.92, 0.5175


def monitor():
    box("mon_body", (0, MY, MZ - 0.016), (MW + 0.022, MH + 0.022, 0.03), PLASTIC, "desk", 0.006, 3)
    box("mon_back", (0, MY, MZ - 0.045), (0.56, 0.33, 0.05), PLASTIC, "desk", 0.02, 3)
    cyl("mon_neck", (0, DT + 0.01, MZ - 0.1), (0, MY - 0.03, MZ - 0.1), 0.024, BLACK, "desk")
    box("mon_joint", (0, MY - 0.02, MZ - 0.08), (0.08, 0.08, 0.06), BLACK, "desk", 0.01)
    box("mon_foot", (0, DT + 0.009, MZ - 0.05), (0.3, 0.012, 0.21), BLACK, "desk", 0.005, 3)
    box("mon_led", (0.43, MY - MH / 2 - 0.0055, MZ), (0.008, 0.002, 0.002), mat("led", "#8fb9bd", emit=2), "desk", 0)


parts = made(monitor)
grp = empty("monitor", (0, DT, MZ))
for o in parts:
    adopt(o, grp)
node = item("screen_monitor", at(0, MY, MZ), MW, MH, grp)
quad("screen_monitor_mesh", MW, MH, image_mat("scr_mon", "screen-monitor.png", emit=1.4), "", c=(0, MY, MZ + 0.0002), parent=node, unlit=True)
hit("screen_monitor", *bounds(parts))

# news screen on a wall arm, turned a little to the desk chair
NX, NY, NZ, NW, NH, NYAW = 0.87, 1.43, -1.50, 0.66, 0.46, math.radians(-10)
NM = at(NX, NY, NZ, NYAW)
box("news_plate", (NX, NY, BACK + 0.008), (0.12, 0.2, 0.016), BLACK, "desk", 0.004)


def news():
    box("news_body", (0, 0, -0.017), (NW + 0.03, NH + 0.03, 0.03), PLASTIC, "desk", 0.006, 3)
    box("news_led", (NW / 2 - 0.03, -NH / 2 - 0.008, -0.001), (0.01, 0.0025, 0.002), ORANGE, "desk", 0)


parts = made(news)
move(parts, NM)
parts.append(cyl("news_arm", (NX, NY, BACK + 0.015), (NX, NY, NZ - 0.03), 0.018, BLACK, "desk"))
grp = empty("news", (NX, NY, BACK))
for o in parts:
    adopt(o, grp)
node = item("screen_news", NM, NW, NH, grp)
o = quad("screen_news_mesh", NW, NH, mat("news_off", "#0c1526", emit=1.0), "", unlit=True)
o.matrix_world = NM @ Matrix.Translation((0, -0.0006, 0))
adopt(o, node)
hit("screen_news", *bounds(parts))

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
cable("mon_cable", [(0, 1.02, -1.42), (0.02, 0.9, -1.48), (0.0, 0.76, -1.555), (0.05, 0.67, -1.44)], 0.0035)
cable("news_cable", [(NX, NY - 0.2, -1.545), (NX - 0.02, 1.0, -1.585), (NX - 0.1, 0.76, -1.585), (0.4, 0.66, -1.45)], 0.0035)
cable("floor_cable", [(0.28, 0.645, -1.42), (0.55, 0.4, -1.5), (0.6, 0.1, -1.55), (0.72, 0.012, -1.56), (1.0, 0.2, -1.59)], 0.004)
box("wall_socket", (1.0, 0.27, BACK + 0.006), (0.08, 0.08, 0.012), WHITE, "desk", 0.003)

# mug between the monitor and the laptop; pen at the back left
MX, MZZ = 0.41, -1.3
cyl("mug", (MX, DT + 0.003, MZZ), (MX, DT + 0.098, MZZ), 0.039, CERAMIC, "desk", 0.041, 32)
cyl("mug_coffee", (MX, DT + 0.0985, MZZ), (MX, DT + 0.0988, MZZ), 0.036, COFFEE, "desk", seg=32)
cable("mug_handle", [(MX - 0.038, DT + 0.08, MZZ), (MX - 0.068, DT + 0.07, MZZ + 0.005), (MX - 0.066, DT + 0.035, MZZ + 0.005), (MX - 0.038, DT + 0.025, MZZ)], 0.0055, CERAMIC)
cyl("pen", (-0.93, DT + 0.008, -1.17), (-0.8, DT + 0.008, -1.22), 0.0045, BLACK, "desk", 0.004, 12)

# ---------------------------------------------------------------- orange notebook: "About me"
BKX, BKZ, BKW, BKH, BKYAW = -0.72, -0.88, 0.21, 0.28, math.radians(9)
ORNG = mat("nb_cloth", "#c9521f", 0.8)
NB = at(BKX, DT + 0.003, BKZ, BKYAW)
PAGE = R(-math.pi / 2, 0, 0).to_matrix().to_4x4()  # quad lying flat, top of the page away from the viewer


def flat(name, w, h, m, y, x=0.0, down=False, atlas="print", **props):
    o = quad(name, w, h, m, atlas, **props)
    o.matrix_world = Matrix.Translation(P(x, y, 0)) @ (R(math.pi / 2, 0, 0) if down else R(-math.pi / 2, 0, 0)).to_matrix().to_4x4()
    return o


def nb_body():
    box("nb_back", (0, 0.0015, 0), (BKW, 0.003, BKH), ORNG, "print", 0.001, 1)
    box("nb_pages", (0.002, 0.0074, 0), (BKW - 0.008, 0.0088, BKH - 0.008), PAPER, "print", 0, weight=0.3)
    box("nb_spine", (-BKW / 2 + 0.002, 0.007, 0), (0.004, 0.014, BKH), ORNG, "print", 0.001, 1)


def nb_cover():
    box("nb_front", (0.002, 0.0142, 0), (BKW - 0.004, 0.0034, BKH), ORNG, "print", 0.001, 1)
    flat("nb_art", BKW - 0.006, BKH - 0.002, image_mat("nb_art", "notebook-cover.png", rough=0.8), 0.01605, 0.002, weight=2.2)
    # unlit paper: the bake sees the book closed, where this side is dark
    flat("nb_endpaper", BKW - 0.012, BKH - 0.012, mat("endpaper", "#b9b6ac", emit=1.0), 0.01235, 0.002, down=True, atlas="", unlit=True)


body = made(nb_body)
cover = made(nb_cover)
move(body + cover, NB)
grp = empty("notebook", (BKX, DT + 0.003, BKZ), (0, BKYAW, 0))
for o in body:
    adopt(o, grp)
PN = NB @ Matrix.Translation(P(0.002, 0.0121, 0)) @ PAGE
node = item("screen_notebook", PN, 0.198, 0.27, grp)
o = quad("screen_notebook_mesh", 0.198, 0.27, image_mat("nb_page", "notebook-page.png", emit=0.85), "", unlit=True)
o.matrix_world = PN
adopt(o, node)
pivot = bpy.data.objects.new("notebook_cover", None)
scene.collection.objects.link(pivot)
pivot.matrix_world = NB @ Matrix.Translation(P(-BKW / 2 + 0.002, 0.008, 0)) @ PAGE
adopt(pivot, grp)
pivot["open"], pivot["axis"] = -3.12, "y"  # radians about its local +Y (the spine)
for o in cover:
    adopt(o, pivot)
lo, hi = bounds(body + cover)
hit("screen_notebook", lo, [hi[0], lo[1] + 0.07, hi[2]], 0.02)

# ---------------------------------------------------------------- laptop, baked open
LX, LZ, LYAW, LS = 0.73, -0.99, math.radians(-23), 1.2
LID = math.radians(111.4)
LM = at(LX, DT + 0.003, LZ, LYAW) @ Matrix.Scale(LS, 4)


def lap_base():
    box("lap_base", (0, 0.008, 0), (0.335, 0.015, 0.235), ALU, "desk", 0.005, 3, weight=1.4)
    box("lap_pad", (0, 0.0157, 0.072), (0.125, 0.0008, 0.074), mat("pad", "#41464d", 0.35), "desk", 0.0003, 1)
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
    from_bm("lap_keys", bm, KEYCAP, "desk", weight=1.6)


def lap_glow():
    quad("lap_glow_mesh", 0.291, 0.118, mat("lap_light", "#6a1710", emit=0.35), "", c=(0, 0.01575, -0.044), rot=(-math.pi / 2, 0, 0), unlit=True)


def lap_lid():
    # modelled closed: the lid lies on the base, screen facing down, then swung open
    box("lap_lid", (0, 0.0035, 0.1155), (0.335, 0.006, 0.233), ALU, "desk", 0.0025, 3, weight=1.2)
    box("lap_bezel", (0, 0.0002, 0.1155), (0.327, 0.0008, 0.225), PLASTIC, "desk", 0)


parts = made(lap_base)
glow = made(lap_glow)
move(parts + glow, LM)
g = empty("lap_glow", (LX, DT + 0.02, LZ), (0, LYAW, 0))
for o in glow:
    adopt(o, g)
HM = LM @ Matrix.Translation(P(0, 0.0165, -0.1135)) @ R(-LID, 0, 0).to_matrix().to_4x4()
lid = made(lap_lid)
move(lid, HM)
SM = HM @ Matrix.Translation(P(0, -0.0006, 0.1155)) @ R(math.pi / 2, 0, 0).to_matrix().to_4x4()
LW, LH = 0.312 * LS, 0.195 * LS
node = item("screen_laptop", SM, LW, LH)
o = quad("screen_laptop_mesh", 0.312, 0.195, image_mat("scr_lap", "screen-laptop.png", emit=1.3), "", unlit=True)
o.matrix_world = SM  # already carries the laptop scale
adopt(o, node)
hit("screen_laptop", *bounds(parts + lid))

# ---------------------------------------------------------------- phone on its stand, left of the monitor
PX, PZ, PS = -0.46, -1.17, 1.35
PYAW, TILT = math.radians(24), math.radians(-18)
PY = DT + 0.02 + 0.1441 * PS / 2 * math.cos(TILT)
PM = at(PX, PY, PZ, PYAW) @ R(TILT, 0, 0).to_matrix().to_4x4() @ Matrix.Scale(PS, 4)
TITAN = mat("titanium", "#3a3c41", 0.4)


def phone():
    box("ph_body", (0, 0, 0), (0.0706, 0.1466, 0.0083), TITAN, "side", 0.0035, 4, weight=2)
    box("ph_glass", (0, 0, 0.0040), (0.0682, 0.1441, 0.0006), RUBBER, "side", 0.0002, 1)
    for dx, dy in [(-0.017, 0.052), (-0.017, 0.030), (0.004, 0.041)]:
        cyl("ph_cam", (dx, dy, -0.004), (dx, dy, -0.0075), 0.0085, BLACK, "side")
    cyl("ph_puck", (0, 0.0, -0.0045), (0, 0.0, -0.011), 0.028, WHITE, "side", seg=36)


parts = made(phone)
move(parts, PM)
grp = empty("phone", (PX, PY, PZ), (0, PYAW, 0))
for o in parts:
    adopt(o, grp)
SM = PM @ Matrix.Translation(P(0, 0, 0.0048))
node = item("screen_phone", SM, 0.0665 * PS, 0.1441 * PS, grp)
o = quad("screen_phone_mesh", 0.0665, 0.1441, image_mat("scr_ph", "screen-phone.png", emit=1.2), "", unlit=True)
o.matrix_world = SM
adopt(o, node)
lo, hi = bounds(parts)
# wide margin: the phone must stay a finger sized target on a phone
hit("screen_phone", lo, hi, 0.06)
back = PM @ P(0, 0, -0.011)
bk = (back.x, back.z, -back.y)
foot = (PX - math.sin(PYAW) * 0.05, PZ - math.cos(PYAW) * 0.05)
cyl("stand_arm", (foot[0], DT + 0.012, foot[1]), bk, 0.009, ALU, "side")
box("stand_foot", (PX - math.sin(PYAW) * 0.025, DT + 0.008, PZ - math.cos(PYAW) * 0.025), (0.11, 0.01, 0.13), ALU, "side", 0.005, 3, rot=(0, PYAW, 0))
cable("phone_cable", [(bk[0], bk[1] - 0.01, bk[2]), (bk[0] - 0.01, DT + 0.02, bk[2] - 0.08), (PX - 0.04, DT + 0.005, -1.36), (PX - 0.02, DT + 0.004, -1.5), (PX + 0.01, 0.66, -1.555)], 0.002, WHITE, "side")

# ---------------------------------------------------------------- desk chair, pushed out of the way
CH = (-1.75, 0.72)
yaw = math.radians(52)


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

# ---------------------------------------------------------------- project shelf: seven stands, one hologram each
# the objects on the stands move, so they are drawn at runtime (src/three/baits); here are the shelf and the nodes
SHY, SHZ, STAND = 1.715, BACK + 0.16, 0.012
HOLOS = ["agentwarden", "cra-copilot", "elastic-siem-ai-soc-automation", "susie-ai-compliance-review", "adsb-spoofing-detector", "ai-jailbreak-lab", "ai-agent-permission-audit"]
box("holo_shelf", (0, SHY - 0.012, BACK + 0.13), (1.98, 0.024, 0.26), OAK, "wall", 0.003, weight=1.2)
box("holo_shelf_strip", (0, SHY + 0.004, BACK + 0.012), (1.9, 0.008, 0.012), mat("strip", "#ffc48a", emit=5), "wall", 0, weight=0.3)
for x in (-0.45, 0.45):
    box("holo_bracket", (x, SHY - 0.05, BACK + 0.09), (0.012, 0.052, 0.18), BLACK, "wall", 0.002, 1, weight=0.4)
for i, slug in enumerate(HOLOS):
    x = (i - 3) * 0.28
    cyl("holo_stand", (x, SHY, SHZ), (x, SHY + STAND, SHZ), 0.1, BLACK, "wall", 0.096, 40)
    # the face the camera frames: the object with its hologram above it
    item("holo_" + slug, at(x, SHY + 0.41, SHZ + 0.04), 0.74, 0.84)
    hit("holo_" + slug, [x - 0.112, SHY, SHZ - 0.1], [x + 0.112, SHY + 0.215, SHZ + 0.11], 0.008)

# ---------------------------------------------------------------- the office building on the desk, drawn at runtime like the objects above
OBX, OBZ = -0.83, -1.4
box("office_base", (OBX, DT + 0.006, OBZ), (0.27, 0.012, 0.23), BLACK, "desk", 0.003)
item("holo_folivora", at(OBX, DT + 0.41, OBZ + 0.04), 0.74, 0.84)
hit("holo_folivora", [OBX - 0.16, DT, OBZ - 0.1], [OBX + 0.32, DT + 0.605, OBZ + 0.11], 0.008)

# ---------------------------------------------------------------- hardware bench
# modelled facing +X around (OX, OZ), then turned as one to stand against the back wall
OX, OZ = -2.31, -0.56
BX, BZ = 1.92, -1.30


def bench():
    box("bench_top", (OX, DT - 0.018, OZ), (0.55, 0.036, 1.0), OAK, "side", 0.004, weight=1.5)
    for dx in (-0.23, 0.23):
        for dz in (-0.45, 0.45):
            box("bench_leg", (OX + dx, 0.352, OZ + dz), (0.035, 0.704, 0.035), BLACK, "side", 0.003)
    box("bench_shelf", (OX, 0.2, OZ), (0.5, 0.02, 0.92), BLACK, "side", 0.003)
    box("parts_case", (OX, 0.285, OZ - 0.2), (0.34, 0.15, 0.3), mat("case", "#3a4557", 0.7), "side", 0.012, 3)
    box("parts_case_lid", (OX + 0.171, 0.33, OZ - 0.2), (0.008, 0.012, 0.09), BLACK, "side", 0.002)
    # RTL-SDR receiver, coax and antenna
    box("sdr_body", (-2.22, DT + 0.0125, -0.56), (0.069, 0.017, 0.027), ALU, "side", 0.003, 3, rot=(0, 0.35, 0), weight=2.5)
    box("sdr_usb", (-2.18, DT + 0.0125, -0.5745), (0.02, 0.0055, 0.0125), WHITE, "side", 0.0008, rot=(0, 0.35, 0))
    cyl("sdr_sma", (-2.262, DT + 0.0125, -0.545), (-2.252, DT + 0.0125, -0.5486), 0.0042, BRASS, "side", seg=12)
    cable("coax", [(-2.262, DT + 0.0125, -0.545), (-2.33, DT + 0.004, -0.5), (-2.36, DT + 0.004, -0.66), (-2.42, DT + 0.004, -0.6), (-2.47, DT + 0.02, -0.4), (-2.48, DT + 0.05, -0.38)], 0.0019, atlas="side")
    cable("usb_lead", [(-2.172, DT + 0.0125, -0.5775), (-2.1, DT + 0.004, -0.62), (-2.13, DT + 0.004, -0.8), (-2.14, DT + 0.012, -0.86)], 0.0023, atlas="side")
    AX, AZ = -2.48, -0.36
    cyl("ant_base", (AX, DT, AZ), (AX, DT + 0.035, AZ), 0.032, BLACK, "side", 0.026, 28)
    cyl("ant_hub", (AX, DT + 0.035, AZ), (AX, DT + 0.075, AZ), 0.011, PLASTIC, "side", 0.009)
    for s in (-1, 1):
        cyl("ant_arm", (AX, DT + 0.068, AZ), (AX + 0.02, DT + 0.36, AZ + s * 0.14), 0.0028, WHITE, "side", 0.0016, 10)
        cyl("ant_tip", (AX + 0.02, DT + 0.36, AZ + s * 0.14), (AX + 0.0204, DT + 0.366, AZ + s * 0.1429), 0.0034, WHITE, "side", seg=10)
    # single board computer
    px, pz = -2.16, -0.91
    box("pi_board", (px, DT + 0.009, pz), (0.058, 0.0016, 0.086), mat("pcb", "#1d5c4c", 0.6), "side", 0, weight=3)
    box("pi_chip", (px, DT + 0.0115, pz + 0.008), (0.016, 0.003, 0.016), BLACK, "side", 0.0004, 1, weight=3)
    box("pi_ram", (px - 0.002, DT + 0.011, pz - 0.014), (0.012, 0.002, 0.014), PLASTIC, "side", 0, weight=2)
    for k in (-1, 1):
        box("pi_usb", (px + k * 0.016, DT + 0.017, pz - 0.036), (0.015, 0.014, 0.018), ALU, "side", 0.001, 1, weight=2)
    for i in range(16):
        box("pi_pin", (px + 0.024, DT + 0.0135, pz - 0.022 + i * 0.0036), (0.005, 0.007, 0.0015), BRASS, "side", 0, weight=1.5)
    box("pi_led", (px - 0.02, DT + 0.0108, pz + 0.036), (0.003, 0.0015, 0.002), ORANGE, "side", 0)
    cable("pi_net", [(px - 0.016, DT + 0.016, pz - 0.046), (px - 0.03, DT + 0.008, pz - 0.09), (-2.35, DT + 0.008, -1.02), (-2.57, DT - 0.02, -1.0), (-2.578, 0.45, -0.9)], 0.0032, mat("net_cyan", "#3d8f99", 0.6), "side")
    cable("pi_power", [(px - 0.029, DT + 0.012, pz + 0.03), (px - 0.09, DT + 0.005, pz), (-2.35, DT + 0.005, -0.98), (-2.57, DT - 0.04, -0.96), (-2.578, 0.45, -0.95)], 0.0022, RUBBER, "side")
    # bench note, notebook with a pencil, small screwdriver
    note_art = image_mat("note", "bench-note.png", rough=0.9)
    for side in (0, 1):  # folded card
        q = quad("bench_note", 0.2, 0.15, note_art if side == 0 else PAPER, "print", weight=1.3 if side == 0 else 0.3)
        lean = math.radians(20)
        turn = Matrix.Rotation(math.radians(70) + side * math.pi, 4, "Z")
        q.matrix_world = Matrix.Translation(P(-2.17, DT, -0.73)) @ turn @ Matrix.Translation(P(0, math.cos(lean) * 0.075, math.sin(lean) * 0.075)) @ R(-lean, 0, 0).to_matrix().to_4x4()
    box("bench_book", (-2.24, DT + 0.007, -0.22), (0.17, 0.014, 0.23), mat("graph_book", "#26313f", 0.8), "side", 0.002, rot=(0, -0.2, 0))
    cyl("driver_grip", (-2.13, DT + 0.009, -0.44), (-2.17, DT + 0.009, -0.4), 0.008, CERAMIC, "side", seg=8)
    cyl("driver_shaft", (-2.17, DT + 0.009, -0.4), (-2.215, DT + 0.009, -0.355), 0.002, WHITE, "side", seg=8)


BM = at(BX, 0, BZ, -math.pi / 2) @ Matrix.Translation(-P(OX, 0, OZ))
bparts = made(bench)
lampobjs = made(lambda: asset("desk_lamp_arm_01", "side", (-2.40, DT + 0.03, -0.93), rot_y=math.radians(150), fix=diffuse_only(0.95)))
move(bparts + lampobjs, BM)
lo, hi = bounds(bparts)
# high enough that the focus camera passes over the armchair
item("bench", at(BX, 1.1, BZ + 0.29), 1.05, 0.75)
hit("bench", lo, [hi[0], DT + 0.14, hi[2]])
lo, hi = bounds(lampobjs)
item("lamp", at((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, hi[2]), hi[0] - lo[0], hi[1] - lo[1])
hit("lamp", [lo[0], max(lo[1], DT + 0.15), lo[2]], [hi[0], hi[1], max(hi[2], BZ + 0.31)])
sdr = bpy.data.objects["sdr_body"].matrix_world.translation
SDR = (sdr.x, sdr.z, -sdr.y)

# ---------------------------------------------------------------- library
LBS = 1.15
SX, SZ = -1.69, BACK + 0.262 * LBS
# 2 cm from the desk: deeper and taller than the model, but not wider
move(asset("drawer_cabinet", "side", (SX, 0, SZ), scale=LBS, fix=diffuse_only(0.75, 1.0)), Matrix.Translation(P(SX, 0, SZ)) @ Matrix.Diagonal((1 / LBS, 1, 1, 1)) @ Matrix.Translation(-P(SX, 0, SZ)))
asset("potted_plant_04", "side", (SX + 0.38, 1.765 * LBS, SZ), scale=LBS, fix=diffuse_only())
for y in (1.712, 1.402):
    box("shelf_strip", (SX, y * LBS, SZ + 0.2 * LBS), (1.0, 0.008, 0.012), mat("strip", "#ffc48a", emit=5), "side", 0)
BOOKS = [
    [("agentwarden", "#24344f"), ("cra-copilot", "#3f4f45"), ("elastic-siem-ai-soc-automation", "#4a3550"), ("susie-ai-compliance-review", "#5a4a36")],
    [("adsb-spoofing-detector", "#2c5560"), ("ai-jailbreak-lab", "#5a2f33"), ("ai-agent-permission-audit", "#3a4557")],
]
LEAN = math.radians(-9)
bw, bh, gap = 0.215, 0.285, 0.245
# upper row first: the flagships are at eye height
for row, y in zip(BOOKS, (1.453 * LBS, 1.132 * LBS)):
    x0 = SX - gap * (len(row) - 1) / 2
    for i, (slug, cloth) in enumerate(row):
        bx, bz = x0 + i * gap, SZ + 0.11
        t = random.uniform(0.022, 0.034)
        cl = mat("cloth_" + slug, cloth, 0.9)

        def book():
            box("bk_block", (0.003, bh / 2, 0), (bw - 0.008, bh - 0.008, t - 0.005), PAPER, "print", 0, weight=0.3)
            box("bk_back", (0, bh / 2, -t / 2), (bw, bh, 0.0025), cl, "print", 0.0008, 1, weight=0.3)
            box("bk_front", (0, bh / 2, t / 2), (bw, bh, 0.0025), cl, "print", 0.0008, 1, weight=0.3)
            quad("bk_cover", bw - 0.001, bh - 0.001, image_mat("cov_" + slug, f"book-{slug}-cover.png", rough=0.85), "print", c=(0, bh / 2, t / 2 + 0.0015), weight=2.2)
            quad("bk_spine", t + 0.002, bh, image_mat("spn_" + slug, f"book-{slug}-spine.png", rough=0.85), "print", c=(-bw / 2 - 0.0006, bh / 2, 0), rot=(0, -math.pi / 2, 0), weight=0.8)

        parts = made(book)
        BKM = at(bx, y, bz) @ R(LEAN, 0, 0).to_matrix().to_4x4()
        move(parts, BKM)
        node = item("book_" + slug, BKM @ Matrix.Translation(P(0, bh / 2, t / 2 + 0.0016)), bw, bh)
        for o in parts:
            adopt(o, node)
        hit("book_" + slug, *bounds(parts), 0.006)
        # wire easel lip so the book has a reason to stay up
        box("bk_lip", (bx, y + 0.004, bz + 0.032), (0.13, 0.008, 0.004), BLACK, "side", 0.001, 1)
        cyl("bk_prop", (bx, y + 0.005, bz - 0.08), (bx, y + 0.19, bz - 0.052), 0.0035, BLACK, "side", seg=8)
item("library", at(SX, 1.62, SZ + 0.16), 1.05, 0.86)
# stops short of the book fronts, so a click on a book reaches the book
hit("library", [SX - 0.57, 0, BACK], [SX + 0.57, 2.16, SZ + 0.1], 0)

# ---------------------------------------------------------------- achievement wall (right wall)
AS = 1.35
AWZ = -0.27  # centre of the wall group along the right wall


def award(aid, art, x, y, w, h, style):
    """Modelled on a wall facing +Z at z = 0; the caller turns the whole group."""
    w, h = w * AS, h * AS
    q = lambda ww, hh, z: quad("aw_art", ww, hh, image_mat("aw_" + aid, art, rough=0.7), "wall", c=(x, y, z), weight=1.6)
    fw, fh, fz = w, h, 0.0
    if style == "frame":
        f, dp = 0.022, 0.028
        for c, s in [((x, y + h / 2 + f / 2, dp / 2), (w + 2 * f, f, dp)), ((x, y - h / 2 - f / 2, dp / 2), (w + 2 * f, f, dp)), ((x - w / 2 - f / 2, y, dp / 2), (f, h, dp)), ((x + w / 2 + f / 2, y, dp / 2), (f, h, dp))]:
            box("aw_frame", c, s, BLACK, "wall", 0.002, 1, weight=0.4)
        box("aw_back", (x, y, 0.006), (w + 0.01, h + 0.01, 0.008), PLASTIC, "wall", 0, weight=0.1)
        q(w, h, 0.014)
        fw, fh, fz = w + 2 * f, h + 2 * f, 0.015
    elif style == "badge":
        box("aw_card", (x, y, 0.012), (w, h, 0.006), PLASTIC, "wall", 0.003, 2, weight=0.3)
        q(w - 0.006, h - 0.006, 0.0156)
        box("aw_clip", (x, y + h / 2 + 0.022, 0.014), (0.038, 0.055, 0.008), ALU, "wall", 0.003, 2, weight=0.5)
        top = 2.2
        for s in (-1, 1):
            a, b = Vector((x + s * 0.015, y + h / 2 + 0.05)), Vector((x + s * 0.07, top))
            mid, ln = (a + b) / 2, (b - a).length
            box("aw_strap", (mid.x, mid.y, 0.012 + 0.003 * s), (0.026, ln, 0.0016), mat("strap", "#c4501c", 0.95), "wall", 0, rot=(0, 0, -math.atan2(b.x - a.x, b.y - a.y)), weight=0.4)
        cyl("aw_peg", (x, top - 0.004, 0), (x, top - 0.004, 0.05), 0.012, OAK, "wall")
        fz = 0.016
    return (x, y, fz, fw, fh)


AM = at(W, 0, AWZ, -math.pi / 2)
faces = []
for args in [
    # a pair, centred under the picture light, centres on one line
    ("hacker-contest", "award-hacker-contest.png", -0.5, 1.64, 0.36, 0.45, "badge"),
    ("google-cyber", "award-google-cyber.png", 0.34, 1.64, 0.56, 0.407, "frame"),
]:
    out = []
    parts = made(lambda: out.append(award(*args)))
    x, y, fz, fw, fh = out[0]
    move(parts, AM)
    node = item("award_" + args[0], AM @ Matrix.Translation(P(x, y, fz)), fw, fh)
    for o in parts:
        adopt(o, node)
    lo, hi = bounds(parts)
    hit("award_" + args[0], [W - 0.07, y - fh / 2, lo[2]], [W, y + fh / 2, hi[2]], 0.004)


def pic_light():
    cyl("pic_light", (-0.7, 2.34, 0.2), (0.7, 2.34, 0.2), 0.014, BLACK, "room")
    for x in (-0.5, 0.5):
        cyl("pic_arm", (x, 2.38, 0), (x, 2.34, 0.2), 0.006, BLACK, "room", seg=10)
    box("pic_emit", (0, 2.3265, 0.2), (1.34, 0.004, 0.014), mat("strip"), "room", 0)


move(made(pic_light), AM)
item("awards", at(W - 0.03, 1.68, AWZ, -math.pi / 2), 1.8, 1.1)
# behind the single awards' hit boxes
hit("awards", [W - 0.02, 1.2, AWZ - 0.85], [W, 2.26, AWZ + 0.85], 0)

# ---------------------------------------------------------------- armchair, side table, floor lamp
asset("side_table_01", "side", (2.3, 0, 0.02), rot_y=math.pi / 2, fix=diffuse_only(0.85, 0.95))
asset("potted_plant_04", "side", (2.32, 0.548, 0.02), rot_y=1.9, scale=1.1, fix=diffuse_only())
asset("modern_arm_chair_01", "side", (2.02, 0, 0.82), rot_y=math.radians(-70), fix=diffuse_only(0.95, 0.9))
FLX, FLZ = 2.32, 1.55
cyl("fl_base", (FLX, 0, FLZ), (FLX, 0.02, FLZ), 0.13, BLACK, "side", seg=36)
cyl("fl_pole", (FLX, 0.02, FLZ), (FLX, 1.16, FLZ), 0.009, BLACK, "side")
SHADE = mat("shade", "#ffc58c", emit=1.0)
cyl("fl_shade", (FLX, 0.86, FLZ), (FLX, 1.10, FLZ), 0.15, SHADE, "side", 0.12, 40, caps=False)

# ---------------------------------------------------------------- left wall poster
POW, POH = 1.3, 0.88
PW = at(-W, 1.52, 1.05, math.pi / 2)


def poster():
    for x, y, w, h in [(0, POH / 2 + 0.014, POW + 0.056, 0.028), (0, -POH / 2 - 0.014, POW + 0.056, 0.028), (-POW / 2 - 0.014, 0, 0.028, POH), (POW / 2 + 0.014, 0, 0.028, POH)]:
        box("poster_frame", (x, y, 0.016), (w, h, 0.032), BLACK, "wall", 0.002, 1, weight=0.4)
    quad("poster_art", POW, POH, image_mat("poster", "poster.png", rough=0.8), "wall", c=(0, 0, 0.014), weight=0.8)


move(made(poster), PW)

# ---------------------------------------------------------------- front wall: door, architecture board, rack
FW = lambda x, y, z=0.0: at(x, y, FRONT - z, math.pi)  # local +Z into the room


def door():
    wood = mat("door_wood", "#4b5468", 0.55)
    box("door_leaf", (0, 1.04, 0.012), (0.9, 2.08, 0.024), wood, "room", 0.003)
    for y, h in [(1.52, 0.78), (0.56, 0.86)]:
        box("door_panel", (0, y, 0.027), (0.66, h, 0.008), wood, "room", 0.006)
    for x in (-0.48, 0.48):
        box("door_jamb", (x, 1.065, 0.022), (0.06, 2.13, 0.044), BLACK, "room", 0.003)
    box("door_head", (0, 2.155, 0.022), (1.02, 0.05, 0.044), BLACK, "room", 0.003)
    cyl("door_rose", (-0.34, 1.02, 0.02), (-0.34, 1.02, 0.05), 0.028, ALU, "room")
    cyl("door_handle", (-0.34, 1.02, 0.065), (-0.2, 1.02, 0.065), 0.011, ALU, "room")


move(made(door), FW(-1.72, 0))

BDW, BDH = 1.7, 0.95
BDM = FW(0.18, 1.5)


def board():
    box("board_back", (0, 0, 0.012), (BDW + 0.07, BDH + 0.07, 0.024), BLACK, "wall", 0.004, 1, weight=0.15)
    # a lit display with its own texture: the small type would blur in the shared wall atlas
    quad("board_art", BDW, BDH, image_mat("board", "board-agentwarden.png", emit=0.8), "", c=(0, 0, 0.0245), unlit=True)
    box("board_tray", (0, -BDH / 2 - 0.05, 0.04), (0.7, 0.016, 0.06), ALU, "room", 0.003)


parts = made(board)
move(parts, BDM)
item("board", BDM @ Matrix.Translation(P(0, 0, 0.0245)), BDW, BDH)
hit("board", *bounds(parts))

# server and network rack in the back right corner, front toward the room (-Z)
RX, RZ, RW, RH, RD = 2.08, 2.26, 0.6, 1.3, 0.6
RF = RZ - RD / 2
STEEL = mat("rack_unit", "#2b303a", 0.45)
for sx in (-1, 1):
    for sz in (-1, 1):
        box("rack_post", (RX + sx * (RW / 2 - 0.02), RH / 2, RZ + sz * (RD / 2 - 0.02)), (0.04, RH, 0.04), BLACK, "side", 0.004)
    box("rack_side", (RX + sx * (RW / 2 - 0.006), RH / 2, RZ), (0.012, RH - 0.12, RD - 0.09), BLACK, "side", 0.002)
for y in (0.06, RH - 0.01):
    box("rack_cap", (RX, y, RZ), (RW, 0.03, RD), BLACK, "side", 0.005)
UW = RW - 0.09
units = [(1.18, 0.055), (1.08, 0.055), (0.93, 0.09), (0.81, 0.09), (0.62, 0.17), (0.4, 0.17)]
for y, h in units:
    box("rack_unit", (RX, y, RF + 0.2), (UW, h, 0.36), STEEL, "side", 0.004, 1)
for i in range(16):  # patch panel and switch ports
    x = RX - UW / 2 + 0.035 + i * (UW - 0.07) / 15
    for y in (1.18, 1.08):
        box("rack_port", (x, y - 0.006, RF + 0.018), (0.018, 0.018, 0.006), PLASTIC, "side", 0, weight=0.5)
for y in (0.93, 0.81, 0.62, 0.4):
    for i in range(5):
        box("rack_vent", (RX - 0.16 + i * 0.045, y, RF + 0.017), (0.028, 0.05, 0.004), PLASTIC, "side", 0, weight=0.5)
CABLES = [mat("net_cyan"), mat("net_orange", "#c4501c", 0.6), mat("net_grey", "#8d97a6", 0.6)]
for n, (a, b) in enumerate([(1, 2), (3, 3), (4, 6), (7, 5), (9, 11), (12, 10), (14, 14)]):
    xa, xb = (RX - UW / 2 + 0.035 + v * (UW - 0.07) / 15 for v in (a, b))
    cable("rack_patch", [(xa, 1.17, RF + 0.012), (xa, 1.15, RF - 0.03), ((xa + xb) / 2, 1.11, RF - 0.04), (xb, 1.09, RF - 0.028), (xb, 1.074, RF + 0.012)], 0.0035, CABLES[n % 3], "side")
cable("rack_uplink", [(RX + 0.2, RH, RZ + 0.1), (RX + 0.3, RH + 0.3, RZ + 0.25), (RX + 0.3, 2.2, FRONT - 0.01), (RX + 0.3, H - 0.02, FRONT - 0.01)], 0.006, RUBBER, "side")
box("rack_accent", (RX, RH + 0.01, RF + 0.012), (RW - 0.12, 0.006, 0.006), ORANGE, "side", 0)
# status lights: four meshes the runtime blinks at different rhythms
LEDS = ["#8fe3ea", "#ff8a4d", "#e8f0ea", "#8fe3ea"]
spots = [[], [], [], []]
for j, (y, h) in enumerate(units):
    for i in range(6 if h < 0.08 else 4):
        x = (RX - UW / 2 + 0.035 + (i * 3 + j % 2) * (UW - 0.07) / 17) if h < 0.08 else RX + 0.1 + i * 0.032
        spots[(i + j * 3) % 4].append((x, y + (0.018 if h < 0.08 else 0.02), RF + 0.0185))
for k, pts in enumerate(spots):
    bm = bmesh.new()
    for x, y, z in pts:
        bm.faces.new([bm.verts.new(P(x + dx * 0.006, y + dy * 0.004, z - 0.004)) for dx, dy in ((1, -1), (-1, -1), (-1, 1), (1, 1))])
    from_bm(f"blink_{k}", bm, mat(f"blink_{k}", LEDS[k], emit=1.0), "", unlit=True)

# ---------------------------------------------------------------- three hidden flags, for the game
def flag(n, x, y, z, yaw=0.0):
    """A pennant on a thin pole, 7.5 cm; one mesh under its own node so the game can switch it off."""
    bm = bmesh.new()
    pole = bmesh.ops.create_cube(bm, size=1)["verts"]
    for v in pole:
        v.co = Vector((v.co.x * 0.004, v.co.y * 0.004, (v.co.z + 0.5) * 0.075))
    tri = [(0.002, 0, 0.075), (0.047, 0, 0.0575), (0.002, 0, 0.035)]
    for side, pts in ((-0.0004, tri), (0.0004, tri[::-1])):  # seen from both sides
        bm.faces.new([bm.verts.new((px, side, pz)) for px, _, pz in pts])
    M = at(x, y, z, yaw)
    node = item(f"flag_{n}", M @ Matrix.Translation(P(0.022, 0.0375, 0)), 0.05, 0.075)
    o = from_bm(f"flag_{n}_mesh", bm, mat("flag_orange", "#e05a20", emit=1.0), "", unlit=True)
    o.matrix_world = M
    adopt(o, node)
    hit(f"flag_{n}", *bounds([o]), 0.02)


flag(1, 2.16, RH + 0.005, 2.44, math.pi)  # back of the server rack
flag(2, -W - 0.142, wy0, -0.6, math.pi / 2)  # window sill, half behind the lower frame
# floor between the desk and the bench, below the cables: a cable tray flag could never be seen at eye height
flag(3, 1.22, 0, -1.25, -0.4)

# ---------------------------------------------------------------- lights
light("moon", "AREA", (-3.6, 2.5, wm - 0.1), 420, "#a3b9de", 1.3, (0.2, 0.2, 0.6), 1.3)
light("monitor_fill", "AREA", (0, MY, MZ + 0.02), 13, "#a9c4e6", 0.88, (0, MY - 0.12, 1), 0.5)
light("news_fill", "AREA", (NX - 0.02, NY, NZ + 0.03), 5, "#a9c4e6", 0.6, (NX - 0.4, NY - 0.2, 1), 0.4)
light("laptop_fill", "AREA", (LX - 0.1, 0.93, LZ + 0.0), 1.4, "#a9c4e6", 0.3, (0.5, 1.0, -0.3), 0.2)
# halo on the wall behind the letters
light("sign_halo", "AREA", (SX_, SY_, BACK + 0.038), 5.5, "#ffb570", SW_ * 0.98, (SX_, SY_, BACK - 1), SH_ * 0.8)
light("strip_ceiling", "AREA", (0, H - 0.07, BACK + 0.03), 14, "#8fd0d8", 4.8, (0, H - 0.6, BACK - 0.05), 0.03)
light("strip_desk", "AREA", (0, 0.68, -1.555), 6, "#8fd0d8", 2.0, (0, 0.35, -1.62), 0.03)
light("bias", "AREA", (0, MY, -1.47), 9, "#6fd3e0", 1.1, (0, MY, -1.7), 0.55)
light("strip_rear", "AREA", (0, 0.76, -1.562), 5, "#6fd3e0", 2.1, (0, 1.3, -1.6), 0.02)
light("tag_halo", "AREA", (SX_, TY_, BACK + 0.04), 0.7, "#8fd8e0", TW_, (SX_, TY_, BACK - 1), TH_)
light("awards", "AREA", (W - 0.2, 2.32, AWZ), 20, "#ffd2a6", 0.03, (W - 0.03, 1.2, AWZ), 1.35)
for y in (1.704, 1.394):
    light("strip_shelf", "AREA", (SX, y * LBS, SZ + 0.2 * LBS), 4.5, "#ffcb98", 1.1, (SX, y * LBS - 0.4, SZ + 0.1), 0.02)
light("shelf_wash", "AREA", (0, SHY + 0.012, BACK + 0.02), 7, "#ffcb98", 1.9, (0, SHY + 0.5, BACK + 0.06), 0.015)
light("office", "POINT", (OBX, DT + 0.12, OBZ + 0.14), 0.7, "#ffbe78", 0.05)
light("floor_lamp", "POINT", (FLX, 0.99, FLZ), 28, "#ffc48f", 0.06)
light("ceiling_soft", "AREA", (0.0, 2.74, 0.45), 85, "#d4dae4", 2.6, (0.0, 0.0, 0.45), 1.8)
light("key", "AREA", (0.5, 2.55, 1.7), 75, "#d9dde6", 1.6, (-0.1, 0.8, -1.2), 0.8)
light("front_wash", "AREA", (0.1, 2.62, 1.55), 30, "#e6e0d6", 2.4, (0.1, 1.1, 2.6), 0.25)
light("left_wash", "AREA", (-1.7, 2.6, 1.1), 12, "#e6e0d6", 1.4, (-2.6, 1.3, 1.05), 0.2)
# one knob for the general level; the halos behind the letters and the lamp stay as they are
for l in bpy.data.lights:
    if not l.name.endswith("_halo"):
        l.energy *= 1.3
bpy.context.view_layer.update()
bulb = Vector((0, 0, 0))
for o in lampobjs:
    if o.type == "MESH":
        idx = [i for i, s in enumerate(o.material_slots) if "light" in s.material.name]
        pts = [o.matrix_world @ o.data.vertices[v].co for p in o.data.polygons if p.material_index in idx for v in p.vertices]
        if pts:
            bulb = sum(pts, Vector()) / len(pts)
            print("LAMP bulb three", round(bulb.x, 3), round(bulb.z, 3), round(-bulb.y, 3))
aim = (P(*SDR) - bulb).normalized()
lb = bulb + aim * 0.13  # clear of the shade
light("lamp_spot", "SPOT", (lb.x, lb.z, -lb.y), 45, "#ffc58a", 0.03, SDR, group="lamp", spot=math.radians(120), blend=0.6)

world = bpy.data.worlds.new("w")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.03, 0.033, 0.04, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.34

for me in bpy.data.meshes:
    v = [c for vert in me.vertices for c in vert.co]
    me.attributes.new("ocoord", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", v)
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
print("OBJECTS", len(bpy.data.objects), "TRIS", tris)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=OUT)
