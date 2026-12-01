#!/usr/bin/env python3
"""Dump a Figma node tree (from /v1/files/:key/nodes response) as a readable spec.

Usage: python figma_dump.py figma-home.json [nodeIdSubstring ...]
Coordinates are relative to each FRAME/SECTION root (absoluteBoundingBox minus root box).
"""
import json, sys, io, colorsys

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

def rgba(c, opacity=1.0):
    if not c:
        return None
    r, g, b = [round(c.get(k, 0) * 255) for k in ("r", "g", "b")]
    a = c.get("a", 1.0) * opacity
    if a >= 0.999:
        return f"#{r:02X}{g:02X}{b:02X}"
    return f"rgba({r},{g},{b},{a:.2f})"

def paint_str(p):
    if not p:
        return ""
    t = p.get("type")
    if t in ("SOLID", "SOLID_COLOR"):
        return rgba(p.get("color"), p.get("opacity", 1.0)) or "?"
    if t == "IMAGE":
        return f"IMAGE({p.get('imageRef','?')[:8]})"
    if t == "GRADIENT_LINEAR":
        stops = ",".join(f"{rgba(s['color'])}@{s['position']:.2f}" for s in p.get("gradientStops", []))
        return f"LINEAR({stops})"
    if t == "GRADIENT_RADIAL":
        stops = ",".join(f"{rgba(s['color'])}@{s['position']:.2f}" for s in p.get("gradientStops", []))
        return f"RADIAL({stops})"
    return t or "?"

def short_paints(node):
    out = []
    fills = [paint_str(p) for p in (node.get("fills") or []) if p.get("visible", True)]
    strokes = [paint_str(p) for p in (node.get("strokes") or []) if p.get("visible", True)]
    if fills:
        out.append("fill=" + ",".join(dict.fromkeys(fills)))
    if strokes:
        w = node.get("strokeWeight")
        sw = f"/{w:g}" if w else ""
        out.append(f"stroke{sw}=" + ",".join(dict.fromkeys(strokes)))
    return out

def fmt_num(v):
    if v is None:
        return "-"
    return f"{v:.1f}".rstrip("0").rstrip(".")

def walk(node, depth, ox, oy, lines, maxdepth=99):
    if depth > maxdepth:
        return
    bb = node.get("absoluteBoundingBox")
    x = y = w = h = None
    if bb:
        x, y, w, h = bb["x"] - ox, bb["y"] - oy, bb["width"], bb["height"]
    t = node.get("type")
    name = node.get("name", "")
    indent = "  " * depth
    parts = [f"{indent}{t} '{name}'"]
    if bb:
        parts.append(f"[{fmt_num(x)},{fmt_num(y)} {fmt_num(w)}x{fmt_num(h)}]")
    paints = short_paints(node)
    if paints:
        parts.append("fill/stroke=" + ",".join(dict.fromkeys(paints)))
    # corner radius
    cr = node.get("cornerRadius")
    if cr:
        parts.append(f"r={fmt_num(cr)}")
    if node.get("rectangleCornerRadii"):
        parts.append("radii=" + ",".join(fmt_num(v) for v in node["rectangleCornerRadii"]))
    if node.get("layoutMode"):
        parts.append(f"layout={node['layoutMode']} gap={fmt_num(node.get('itemSpacing'))} pad={fmt_num(node.get('paddingLeft'))},{fmt_num(node.get('paddingTop'))},{fmt_num(node.get('paddingRight'))},{fmt_num(node.get('paddingBottom'))} align={node.get('primaryAxisAlignItems')}/{node.get('counterAxisAlignItems')}")
    if t == "TEXT":
        st = node.get("style", {})
        parts.append(f"TEXT='{node.get('characters','')[:80]}' font={st.get('fontFamily')}/{st.get('fontWeight')} {st.get('fontSize')}px ls={st.get('letterSpacing')} lh={st.get('lineHeightPx')}")
        col = st.get("fills") or []
        if col:
            parts.append("color=" + ",".join(paint_str(p) for p in col))
    if node.get("opacity", 1) != 1:
        parts.append(f"op={node['opacity']}")
    lines.append(" ".join(parts))
    if t in ("FRAME", "SECTION", "GROUP", "INSTANCE", "COMPONENT") or node.get("children"):
        for ch in node.get("children", []):
            walk(ch, depth + 1, ox, oy, lines, maxdepth)

def main():
    path = sys.argv[1]
    filters = sys.argv[2:]
    d = json.load(open(path, encoding="utf-8"))
    for nid, n in d.get("nodes", {}).items():
        doc = n.get("document")
        if not doc:
            continue
        # roots: frames inside the section
        roots = doc.get("children") or [doc]
        for r in roots:
            name = r.get("name", "")
            if filters and not any(f.lower() in name.lower() for f in filters):
                continue
            bb = r.get("absoluteBoundingBox") or {}
            ox, oy = bb.get("x", 0), bb.get("y", 0)
            lines = []
            walk(r, 0, ox, oy, lines)
            print("\n".join(lines))
            print("-" * 60)

main()
