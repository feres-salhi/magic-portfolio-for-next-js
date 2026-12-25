"""blender -b room.blend -P preview.py -- <outdir> <pose,pose|all> [samples] [lamp]"""
import json, math, os, sys
import bpy
from mathutils import Vector

a = sys.argv[sys.argv.index("--") + 1 :]
poses = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "poses.json")))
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
P = lambda v: Vector((v[0], -v[2], v[1]))
for key in poses if a[1] == "all" else a[1].split(","):
    name, _, kind = key.partition(":")
    p = poses[name][kind or "landscape"]
    s.render.resolution_x, s.render.resolution_y = (430, 932) if kind == "portrait" else (960, 540)
    cam.data.sensor_fit = "VERTICAL"
    cam.data.angle = math.radians(p["fov"])
    cam.data.clip_start = 0.02
    cam.location = P(p["position"])
    cam.rotation_euler = (P(p["target"]) - P(p["position"])).to_track_quat("-Z", "Y").to_euler()
    s.render.image_settings.file_format = "JPEG"
    s.render.filepath = os.path.join(a[0], f"{name}{'-p' if kind else ''}{'-lamp' if lamp else ''}.jpg")
    bpy.ops.render.render(write_still=True)
