#!/usr/bin/env python3
"""Render origami Daniel walk cycle sprite + pose cutouts for portfolio v2.
Run: ~/workspace/tools/shorts-stack/.venv/bin/python make-character.py
"""
import json, math, os
from PIL import Image
from rembg import new_session, remove

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.expanduser("~/workspace/graphics/origami-pfp")
PARTS = os.path.join(SRC, "animation", "parts")
OUT = os.path.join(HERE, "img", "char")
os.makedirs(OUT, exist_ok=True)
S=0.45
W, H = int(1152*S), int(2048*S)
pivots = {k: tuple(round(c*S) for c in v["pivot"]) for k, v in json.load(open(os.path.join(PARTS, "pivots.json"))).items()}
parts = {n: Image.open(os.path.join(PARTS, n + ".png")).convert("RGBA").resize((W,H), Image.LANCZOS)
         for n in pivots}

def rot(img, angle, center):
    if abs(angle) < 0.01:
        return img
    return img.rotate(angle, resample=Image.BILINEAR, center=center)

def limb(names_pivots_angles):
    """FK chain: rotate innermost first, then each parent joint.
    names_pivots_angles: list of (part, [(angle, pivot), ...]) already composed."""
    out = []
    for name, ops in names_pivots_angles:
        im = parts[name]
        for ang, piv in ops:
            im = rot(im, ang, piv)
        out.append(im)
    return out

def frame(t):
    """t in radians, 0 = base contact pose (near leg fwd, far leg back)."""
    c, s = math.cos(t), math.sin(t)
    # thigh swing: near goes fwd->back, far back->fwd
    near_thigh = -19 + 19 * c
    far_thigh = 19 - 19 * c
    # knee bend during swing-through
    near_shin = -34 * max(0.0, -s) ** 1.2
    far_shin = -34 * max(0.0, s) ** 1.2
    # shoes stay near flat, toe-off flick
    near_shoe = -(near_thigh + near_shin) * 0.55 + 10 * max(0.0, s)
    far_shoe = -(far_thigh + far_shin) * 0.55 + 10 * max(0.0, -s)
    # arms counter-swing
    near_arm = 11 - 11 * c
    far_arm = -11 + 11 * c
    near_fore = -7 - 6 * s
    # torso lean + head counter, bob twice per cycle
    lean = 2.2 * s
    bob = -7 * (0.5 - 0.5 * math.cos(2 * t))
    sway = 5 * s

    hip_n, knee_n, ank_n = pivots["near_thigh"], pivots["near_shin"], pivots["near_shoe"]
    hip_f, knee_f, ank_f = pivots["far_thigh"], pivots["far_shin"], pivots["far_shoe"]
    sh_n, el_n = pivots["near_upper_arm"], pivots["near_forearm"]
    waist, neck = pivots["torso"], pivots["head"]

    layers = []
    # far side behind torso
    layers += limb([
        ("far_arm", [(far_arm, pivots["far_arm"])]),
        ("far_thigh", [(far_thigh, hip_f)]),
        ("far_shin", [(far_shin, knee_f), (far_thigh, hip_f)]),
        ("far_shoe", [(far_shoe, ank_f), (far_shin, knee_f), (far_thigh, hip_f)]),
    ])
    layers += limb([("torso", [(lean, waist)])])
    layers += limb([
        ("near_thigh", [(near_thigh, hip_n)]),
        ("near_shin", [(near_shin, knee_n), (near_thigh, hip_n)]),
        ("near_shoe", [(near_shoe, ank_n), (near_shin, knee_n), (near_thigh, hip_n)]),
        ("head", [(-lean * 1.4 + 1.5 * math.sin(2 * t), neck), (lean, waist)]),
        ("near_upper_arm", [(near_arm, sh_n), (lean, waist)]),
        ("near_forearm", [(near_fore, el_n), (near_arm, sh_n), (lean, waist)]),
    ])
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for im in layers:
        canvas.alpha_composite(im)
    # bob + sway whole body
    shifted = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    shifted.alpha_composite(canvas, (int(sway), int(bob)))
    return shifted

N = 12
frames = [frame(2 * math.pi * i / N) for i in range(N)]
# common crop
box = None
for f in frames:
    b = f.getchannel("A").getbbox()
    box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]),
                                 max(box[2], b[2]), max(box[3], b[3]))
pad = 24
box = (max(0, box[0] - pad), max(0, box[1] - pad),
       min(W, box[2] + pad), min(H, box[3] + pad))
print("crop", box)
fh = 560
fw = round((box[2] - box[0]) * fh / (box[3] - box[1]))
frames = [f.crop(box).resize((fw, fh), Image.LANCZOS) for f in frames]
print("frame", fw, fh)
sheet = Image.new("RGBA", (fw * N, fh), (0, 0, 0, 0))
for i, f in enumerate(frames):
    sheet.alpha_composite(f, (i * fw, 0))
sheet.save(os.path.join(OUT, "walk-sprite.webp"), quality=88, method=6)
sheet.save(os.path.join(OUT, "walk-sprite.png"))
# proof gif on cream
gif_frames = []
for f in frames:
    bg = Image.new("RGBA", (fw, fh), (246, 236, 215, 255))
    bg.alpha_composite(f)
    gif_frames.append(bg.convert("P", palette=Image.ADAPTIVE, colors=128))
gif_frames[0].save(os.path.join(HERE, "screenshots", "walk-cycle.gif"),
                   save_all=True, append_images=gif_frames[1:], duration=110, loop=0)
# contact sheet
cs = Image.new("RGBA", (fw * 4, fh * 3), (246, 236, 215, 255))
for i, f in enumerate(frames):
    cs.alpha_composite(f, ((i % 4) * fw, (i // 4) * fh))
cs.convert("RGB").save(os.path.join(HERE, "screenshots", "walk-frames.jpg"), quality=88)

# pose cutouts for cards
session = new_session("isnet-anime")
poses = {
    "presenting": "daniel-origami-presenting.png",
    "laptop": "daniel-origami-laptop.png",
    "thinking": "daniel-origami-thinking.png",
    "celebrating": "daniel-origami-celebrating.png",
    "waving": "daniel-origami-waving.png",
    "front": "daniel-origami-fullbody-front.png",
}
for name, fn in poses.items():
    src = Image.open(os.path.join(SRC, fn)).convert("RGB")
    cut = remove(src, session=session)
    a = cut.getchannel("A").point(lambda v: 0 if v < 40 else min(255, int((v - 40) * 255 / 180)))
    cut.putalpha(a)
    b = a.getbbox()
    cut = cut.crop(b)
    h = 720
    cut = cut.resize((round(cut.width * h / cut.height), h), Image.LANCZOS)
    cut.save(os.path.join(OUT, name + ".webp"), quality=88, method=6)
    print(name, cut.size)
print("done", os.listdir(OUT))
