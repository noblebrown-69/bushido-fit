#!/usr/bin/env python3
"""Build data/bodymap-female.json from data/bodymap.json (body-muscles, Apache-2.0).

The female figure is a derivative of the male map: every path keeps its region id and
is reshaped by a smooth horizontal warp around the body's midline, so neighbouring
regions stay joined. The torso gets narrower shoulders, a narrower waist and wider
hips; the arms follow the narrower shoulders and are slimmed a little around their
own centre line instead of following the hips. Output is deterministic.
"""
import json, re, sys, os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
NUM = re.compile(r"[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?|[MmLlHhVvCcSsQqTtAaZz]")

# (y, horizontal scale) keys, smoothstep between them.
TORSO = [(0, 0.96), (10, 0.96), (13, 0.90), (16, 0.84), (20, 0.85), (25, 0.88), (30, 0.80),
         (34, 0.78), (38, 0.86), (42, 1.06), (46, 1.13), (51, 1.10), (58, 1.04), (66, 1.0), (93, 1.0)]
ARM = [(0, 0.96), (10, 0.96), (13, 0.90), (16, 0.85), (20, 0.85), (25, 0.86), (30, 0.85),
       (34, 0.85), (38, 0.86), (42, 0.88), (46, 0.90), (51, 0.92), (58, 1.0), (93, 1.0)]
ARM_THIN = 0.92
VIEWS = {
    "front": {
        "cx": 15.85,
        "arms": {"biceps-left", "biceps-right", "forearm-left", "forearm-right",
                 "elbow-left", "elbow-right", "hand-left", "hand-right"},
        # centre line of each arm, x = a + b*y, fitted to the male arm points (20 <= y <= 43)
        "axis": {-1: (11.1157, -0.20854), 1: (20.7926, 0.19936)},
    },
    "back": {
        "cx": 52.5,
        "arms": {"triceps-long-left", "triceps-long-right", "triceps-lateral-left", "triceps-lateral-right",
                 "forearm-flexors-left", "forearm-flexors-right", "forearm-extensors-left", "forearm-extensors-right",
                 "hand-back-left", "hand-back-right"},
        "axis": {-1: (45.2029, -0.14128), 1: (59.5843, 0.14570)},
    },
}


def fmt(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s


def to_abs(d):
    seq = NUM.findall(d)
    k, cmd, x, y, sx, sy, out = 0, None, 0.0, 0.0, 0.0, 0.0, []

    def num():
        nonlocal k
        v = float(seq[k]); k += 1
        return v

    while k < len(seq):
        if seq[k].isalpha():
            cmd = seq[k]; k += 1
            if cmd in "Zz":
                out.append(("Z", [])); x, y = sx, sy
                continue
        rel, c = cmd.islower(), cmd.upper()
        if c == "M":
            a, b = num(), num()
            x, y = (x + a, y + b) if rel else (a, b)
            sx, sy = x, y
            out.append(("M", [x, y]))
            cmd = "l" if rel else "L"
        elif c == "L":
            a, b = num(), num()
            x, y = (x + a, y + b) if rel else (a, b)
            out.append(("L", [x, y]))
        elif c == "H":
            a = num(); x = x + a if rel else a
            out.append(("L", [x, y]))
        elif c == "V":
            a = num(); y = y + a if rel else a
            out.append(("L", [x, y]))
        elif c in "CSQT":
            n = {"C": 6, "S": 4, "Q": 4, "T": 2}[c]
            v = [num() for _ in range(n)]
            if rel:
                v = [v[i] + (x if i % 2 == 0 else y) for i in range(n)]
            out.append((c, v)); x, y = v[-2], v[-1]
        else:
            raise ValueError("unsupported command " + cmd)
    return out


def emit(segs):
    return " ".join(c + " ".join(fmt(n) for n in v) for c, v in segs).replace(" -", "-")


def scale_at(y, keys):
    if y <= keys[0][0]:
        return keys[0][1]
    for (y0, s0), (y1, s1) in zip(keys, keys[1:]):
        if y <= y1:
            t = (y - y0) / (y1 - y0)
            t = t * t * (3 - 2 * t)
            return s0 + (s1 - s0) * t
    return keys[-1][1]


def warp(d, view, arm):
    cx = VIEWS[view]["cx"]
    res = []
    for c, v in to_abs(d):
        v = list(v)
        for i in range(0, len(v), 2):
            x, y = v[i], v[i + 1]
            if arm:
                side = 1 if x >= cx else -1
                a, b = VIEWS[view]["axis"][side]
                ax = a + b * y
                s = scale_at(y, ARM)
                v[i] = cx + (ax - cx) * s + (x - ax) * s * ARM_THIN
            else:
                v[i] = cx + (x - cx) * scale_at(y, TORSO)
        res.append((c, v))
    return emit(res)


def main():
    src = json.load(open(os.path.join(ROOT, "data", "bodymap.json")))
    out = {"license": "Derivative of data/bodymap.json: path data from body-muscles (https://github.com/vulovix/body-muscles), "
                      "Copyright 2024 Ivan Vulovic, Apache-2.0. Modified: female figure shaped from the male map by a horizontal "
                      "proportion warp (tools/build-female-bodymap.py); region ids unchanged."}
    out["license"] = out["license"].replace("Vulovic", "Vulovi\u0107")
    for view in ("front", "back"):
        paths = []
        for p in src[view]["paths"]:
            paths.append({"id": p["id"], "name": p["name"], "d": warp(p["d"], view, p["id"] in VIEWS[view]["arms"])})
        out[view] = {"viewBox": src[view]["viewBox"], "paths": paths}
    dst = os.path.join(ROOT, "data", "bodymap-female.json")
    with open(dst, "w") as f:
        f.write(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
    print("wrote", os.path.relpath(dst, ROOT), "front", len(out["front"]["paths"]), "back", len(out["back"]["paths"]))


if __name__ == "__main__":
    main()
