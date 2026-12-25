"""blender -b room.blend -P preview.py -- <outdir> <name,name|all> [samples] [lamp]

Names: a pose from poses.json (home, start; add :portrait), a test view
(right, back, left, front-left, desk), or item:<node> for a close view of one item.
"""
import json, math, os, sys
import bpy
from mathutils import Vector

a = sys.argv[sys.argv.index("--") + 1 :]
poses = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "poses.json")))
EYE = [0.15, 1.45, 0.55]
TEST = {
    "right": {"position": EYE, "target": [2.6, 1.25, 0.2], "fov": 60},
    "back": {"position": [0.1, 1.55, -0.2], "target": [0.15, 1.25, 2.6], "fov": 62},
    "left": {"position": EYE, "target": [-2.6, 1.25, 0.3], "fov": 60},
    "back-right": {"position": [-0.6, 1.6, 0.0], "target": [2.0, 0.9, 2.2], "fov": 60},
    "desk": {"position": [0.1, 1.75, 0.2], "target": [-0.1, 0.8, -1.2], "fov": 50},
    "find1": {"position": [1.2, 1.35, 0.3], "target": [2.16, 1.36, 2.44], "fov": 40},
    "find2": {"position": [-1.1, 1.35, 0.4], "target": [-2.74, 1.1, -0.6], "fov": 40},
    "find3": {"position": [0.6, 1.35, 1.0], "target": [1.22, 0.05, -1.25], "fov": 45},
}
s = bpy.context.scene
s.render.engine = "CYCLES"
s.cycles.samples = int(a[2]) if len(a) > 2 else 24
s.cycles.use_denoising = True
s.view_settings.view_transform = "Khronos PBR Neutral"
s.view_settings.exposure = 0
lamp = "lamp" in a
for o in bpy.data.objects:
    if o.type == "LIGHT" and o.get("light_group") == "lamp":
        o.hide_render = not lamp
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
s.collection.objects.link(cam)
s.camera = cam
cam.data.sensor_fit = "VERTICAL"
cam.data.clip_start = 0.02
P = lambda v: Vector((v[0], -v[2], v[1]))
keys = ["home", "home:portrait", "right", "back", "left", "back-right", "desk"] + ["item:" + o.name for o in bpy.data.objects if o.type == "EMPTY" and "w" in o] if a[1] == "all" else a[1].split(",")
for key in keys:
    name, _, kind = key.partition(":")
    w, h = {"portrait": (390, 844), "43": (1024, 768), "land": (844, 390)}.get(kind, (1440, 900) if name == "home" else (960, 600))
    if name == "item":
        # fill about 70% of the window, straight on; needs the node's own +Z
        node = bpy.data.objects[kind]
        M = node.matrix_world
        front = -(M.to_3x3() @ Vector((0, 1, 0))).normalized()
        cam.data.angle = math.radians(36)
        need = max(node["h"], node["w"] * h / w) / 0.7
        pos = M.translation + front * (need / 2 / math.tan(math.radians(18)))
        if kind == "screen_notebook":
            pos = M.translation + Vector((0, -0.25, 1)).normalized() * (need / 2 / math.tan(math.radians(18)))
        cam.location = pos
        cam.rotation_euler = (M.translation - pos).to_track_quat("-Z", "Y").to_euler()
        file = kind
    else:
        p = TEST[name] if name in TEST else poses[name]["portrait" if kind == "portrait" else "landscape"]
        fov = math.radians(p["fov"])
        if "width" in p:
            dist = (Vector(p["target"]) - Vector(p["position"])).length
            fov = min(max(fov, 2 * math.atan(p["width"] / 2 / dist / (w / h))), math.radians(80))
        cam.data.angle = fov
        cam.location = P(p["position"])
        cam.rotation_euler = (P(p["target"]) - P(p["position"])).to_track_quat("-Z", "Y").to_euler()
        file = name + {"portrait": "-p", "43": "-43", "land": "-land"}.get(kind, "")
    s.render.resolution_x, s.render.resolution_y = w, h
    s.render.image_settings.file_format = "JPEG"
    s.render.filepath = os.path.join(a[0], file + ("-lamp" if lamp else "") + ".jpg")
    bpy.ops.render.render(write_still=True)
