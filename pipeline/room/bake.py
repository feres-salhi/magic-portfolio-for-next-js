"""Bakes and exports the room. Steps, each a separate Blender run:

  blender -b room.blend  -P bake.py -- uv <baked.blend>
  blender -b baked.blend -P bake.py -- bake <atlas> <size> <samples> <outdir>
  blender -b baked.blend -P bake.py -- export <outdir>

Light is baked without surface colour, denoised, then multiplied by the
(noise free) colour, so the denoiser never blurs printed text.
"""
import json
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index("--") + 1 :]
ATLASES = ["room", "desk", "side", "print", "wall"]
# empties whose meshes stay separate, so the runtime can move them
MOVING = ("monitor", "news", "phone", "notebook", "notebook_cover")
MOVING_PREFIX = ("book_", "award_")
scene = bpy.context.scene
baked = lambda a: [o for o in bpy.data.objects if o.type == "MESH" and o.get("atlas") == a and not o.get("unlit")]


def select(objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def weight(o):
    w = o.get("weight", 1.0)
    for prefix, k in {"ceiling": 0.35, "wall_left": 0.7, "wall_right": 0.8, "wall_back": 1.3, "wall_front": 0.9, "house": 0.1, "gable": 0.1, "sky": 0.1, "lit": 0.3, "drawer_cabinet": 0.8, "ch_": 0.8}.items():
        if o.name.startswith(prefix):
            w *= k
    return w


def drop_outside_faces(o):
    if not o.name.startswith(("wall_", "floor", "ceiling")):
        return
    bm = bmesh.new()
    bm.from_mesh(o.data)
    rot = o.matrix_world.to_3x3()
    inside = Vector((0, -0.9, 1.4))
    if o.name.startswith("wall_left"):
        bad = [f for f in bm.faces if (rot @ f.normal).x < -0.5]
    else:
        bad = [f for f in bm.faces if (rot @ f.normal).dot(inside - o.matrix_world @ f.calc_center_median()) <= 0 or f.calc_area() < 1]
    bmesh.ops.delete(bm, geom=bad, context="FACES")
    bm.to_mesh(o.data)
    bm.free()


def step_uv(out):
    for a in ATLASES:
        objs = baked(a)
        for o in objs:
            drop_outside_faces(o)
            if not o.data.uv_layers:
                o.data.uv_layers.new(name="UVMap")
            art = o.data.uv_layers.active
            art.name = "UVMap"
            for l in [l for l in o.data.uv_layers if l.name != "UVMap"]:
                o.data.uv_layers.remove(l)
            o.data.uv_layers["UVMap"].active_render = True
            o.data.uv_layers.active = o.data.uv_layers.new(name="bake")
        select(objs)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0, correct_aspect=False, scale_to_bounds=False)
        bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.average_islands_scale()
        bpy.ops.object.mode_set(mode="OBJECT")
        for o in objs:
            uv, w = o.data.uv_layers["bake"].uv, weight(o)
            v = np.empty(len(uv) * 2, np.float32)
            uv.foreach_get("vector", v)
            uv.foreach_set("vector", v * w)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=0.002, shape_method="AABB")
        bpy.ops.object.mode_set(mode="OBJECT")
        # Cycles reloads the scene per baked object, so bake one joined copy
        bpy.ops.object.duplicate()
        bpy.ops.object.join()
        j = bpy.context.view_layer.objects.active
        j.name = "bake_" + a
        j["atlas"] = ""
        w = j.matrix_world.copy()
        j.parent = None
        j.matrix_world = w
        for o in objs:
            o.hide_render = True
        print("UV", a, len(objs), "objects")
    bpy.ops.wm.save_as_mainfile(filepath=out)


def pixels(img):
    v = np.empty(len(img.pixels), np.float32)
    img.pixels.foreach_get(v)
    return v.reshape(img.size[1], img.size[0], 4)


def denoise(a, tmp):
    """Runs Open Image Denoise through the compositor."""
    h, w = a.shape[:2]
    src = bpy.data.images.new("dn", w, h, float_buffer=True, is_data=True)
    src.pixels.foreach_set(a.ravel())
    src.filepath_raw = tmp + "_in.exr"
    src.file_format = "OPEN_EXR"
    src.save()
    scene.use_nodes = True
    nt = scene.node_tree
    nt.nodes.clear()
    i, d, c = (nt.nodes.new(t) for t in ("CompositorNodeImage", "CompositorNodeDenoise", "CompositorNodeComposite"))
    i.image = bpy.data.images.load(src.filepath_raw)
    i.image.name = os.path.basename(src.filepath_raw)
    i.image.colorspace_settings.name = "Non-Color"
    d.use_hdr = True
    nt.links.new(i.outputs[0], d.inputs[0])
    nt.links.new(d.outputs[0], c.inputs[0])
    r = scene.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100
    r.image_settings.file_format, r.image_settings.color_depth = "OPEN_EXR", "32"
    r.filepath = tmp + "_out.exr"
    if not scene.camera:
        scene.camera = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
        scene.collection.objects.link(scene.camera)
    bpy.ops.render.render(write_still=True)
    scene.use_nodes = False
    res = bpy.data.images.load(r.filepath)
    res.colorspace_settings.name = "Non-Color"
    out = pixels(res)
    nt.nodes.clear()
    for used in (src, res, bpy.data.images[os.path.basename(src.filepath_raw)]):
        bpy.data.images.remove(used)
    return out


def step_bake(atlas, size, samples, out):
    size, samples = int(size), int(samples)
    # printed text needs more pixels than soft light does
    fine = 2 if atlas in ("print", "wall") else 1
    os.makedirs(out, exist_ok=True)
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.max_bounces = 6
    scene.cycles.sample_clamp_indirect = 4
    img = bpy.data.images.new("target", size, size, float_buffer=True, is_data=True)
    sharp = bpy.data.images.new("sharp", size * fine, size * fine, float_buffer=True, is_data=True)
    targets = []
    for m in bpy.data.materials:
        if m.use_nodes:
            n = m.node_tree.nodes.new("ShaderNodeTexImage")
            targets.append(n)
            m.node_tree.nodes.active = n
    select([bpy.data.objects["bake_" + atlas]])
    margin = max(4, size // 128)

    def bake(kind, passes, spp, to=sharp):
        for n in targets:
            n.image = to
        scene.cycles.samples = spp
        bpy.ops.object.bake(type=kind, pass_filter=passes, margin=margin * to.size[0] // size, margin_type="EXTEND", use_clear=True)
        return pixels(to).copy()

    def enlarge(a):
        """Doubles both sides, linear between pixel centres."""
        for axis in (0, 1) if fine == 2 else ():
            before, after = np.roll(a, 1, axis), np.roll(a, -1, axis)
            pair = np.stack((a * 0.75 + before * 0.25, a * 0.75 + after * 0.25), axis + 1)
            shape = list(a.shape)
            shape[axis] *= 2
            a = pair.reshape(shape)
        return a

    color = bake("DIFFUSE", {"COLOR"}, 16)
    covered = color[..., 3] > 0
    report = {}
    emitters = []
    for m in bpy.data.materials:
        for n in m.node_tree.nodes if m.use_nodes else []:
            if n.type == "BSDF_PRINCIPLED":
                emitters.append((m, n.inputs["Emission Strength"], n.inputs["Emission Strength"].default_value, n))
    for group in ("base", "lamp"):
        for o in bpy.data.objects:
            if o.type == "LIGHT":
                o.hide_render = o["light_group"] != group
        if group == "lamp":
            scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0
            for m, sock, _, n in emitters:
                sock.default_value = 0
                if m.name.startswith("desk_lamp_arm_01_light"):
                    for l in list(n.inputs["Emission Color"].links):
                        m.node_tree.links.remove(l)
                    n.inputs["Emission Color"].default_value = (1, 0.72, 0.42, 1)
                    sock.default_value = 3
        light = enlarge(denoise(bake("DIFFUSE", {"DIRECT", "INDIRECT"}, samples, img), os.path.join(out, f"_{atlas}_{group}")))
        emit = bake("EMIT", {"EMIT"}, 16)
        L = np.maximum(light[..., :3], 0) * color[..., :3] + emit[..., :3]
        # above 1.6 the tone map is near white anyway; a lower ceiling keeps precision in the dark walls
        S = min(1.6, float(np.percentile(L.max(-1)[covered], 99.9)))
        if S < 0.05:  # too faint to be worth a texture
            report[group] = 0
            continue
        n = L / S
        n /= np.maximum(n.max(-1, keepdims=True), 1)  # clip brightness, keep hue
        e = np.where(n <= 0.0031308, 12.92 * n, 1.055 * n ** (1 / 2.4) - 0.055)
        dst = bpy.data.images.new("enc", size * fine, size * fine, is_data=True)
        px = np.ones((size * fine, size * fine, 4), np.float32)
        px[..., :3] = np.floor(255 * e + 0.5) / 255
        dst.pixels.foreach_set(px.ravel())
        dst.filepath_raw = os.path.join(out, f"{atlas}-{group}.png")
        dst.file_format = "PNG"
        dst.save()
        bpy.data.images.remove(dst)
        del light, emit, L, n, e, px  # gigabytes at 4096, and the next light is slow to bake
        report[group] = round(S, 4)
    json.dump(report, open(os.path.join(out, f"{atlas}.json"), "w"))
    print("BAKED", atlas, report, "coverage", round(float(covered.mean()), 3))


def step_export(out):
    def owner(o):
        """The nearest moving group above a mesh (the notebook cover is inside the notebook)."""
        p = o.parent
        while p and not (p.name in MOVING or p.name.startswith(MOVING_PREFIX)):
            p = p.parent
        return p

    for a in ATLASES:
        bpy.data.objects.remove(bpy.data.objects["bake_" + a])
    for a in ATLASES:
        m = bpy.data.materials.new("atlas_" + a)
        m["atlas"] = a
        groups = {}
        for o in baked(a):
            groups.setdefault(owner(o), []).append(o)
        for own, objs in groups.items():
            for o in objs:
                w = o.matrix_world.copy()
                o.parent = None
                o.matrix_world = w
                o.data.materials.clear()
                o.data.materials.append(m)
                o.data.uv_layers.remove(o.data.uv_layers["UVMap"])
                for k in list(o.keys()):
                    del o[k]
            select(objs)
            if len(objs) > 1:
                bpy.ops.object.join()
            j = bpy.context.view_layer.objects.active
            j.name = j.data.name = (own.name + "_mesh" if own else "static_" + a)
            j["atlas"] = a
            if own:
                w = j.matrix_world.copy()
                j.parent = own
                j.matrix_parent_inverse = own.matrix_world.inverted()
                j.matrix_world = w

    # unlit meshes: plain base colour, no light response
    for o in [o for o in bpy.data.objects if o.type == "MESH" and o.get("unlit")]:
        m = o.data.materials[0]
        b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        em = b.inputs["Emission Color"]
        base = b.inputs["Base Color"]
        if em.links:
            m.node_tree.links.new(em.links[0].from_socket, base)
        elif not base.links and b.inputs["Emission Strength"].default_value:
            k = b.inputs["Emission Strength"].default_value
            base.default_value = [c * k for c in em.default_value[:3]] + [1]
        b.inputs["Emission Strength"].default_value = 0
        for l in list(em.links):
            m.node_tree.links.remove(l)
        em.default_value = (0, 0, 0, 1)
        o["unlit"] = True
        for k in [k for k in o.keys() if k != "unlit"]:
            del o[k]

    for o in [o for o in bpy.data.objects if o.name.startswith("hit_")]:
        for k in list(o.keys()):
            del o[k]

    for o in [o for o in bpy.data.objects if o.type in ("LIGHT", "CAMERA")]:
        bpy.data.objects.remove(o)
    for o in bpy.data.objects:
        o.hide_render = False
        if o.type == "EMPTY":
            for k in [k for k in o.keys() if k not in ("w", "h", "open", "axis")]:
                del o[k]
    os.makedirs(out, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, "raw.glb"), export_format="GLB", export_extras=True, export_yup=True, export_image_format="WEBP", export_image_quality=92, export_animations=False, export_normals=False, export_apply=False)
    print("EXPORT nodes", len(bpy.data.objects), "tris", sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons))


{"uv": step_uv, "bake": step_bake, "export": step_export}[args[0]](*args[1:])
