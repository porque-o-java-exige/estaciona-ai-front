#!/usr/bin/env python3
"""Render Figma node JSON dumps into static HTML previews (absolute positioning).

Usage: python figma_to_html.py <section.json> [nameFilter ...]
Writes previews/<sanitized-frame-name>.html plus previews/index.html
"""
import json, sys, io, os, re, html

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
OUT = "previews"
os.makedirs(OUT, exist_ok=True)

def rgba(c, opacity=1.0):
    if not c:
        return "transparent"
    r, g, b = [round(c.get(k, 0) * 255) for k in ("r", "g", "b")]
    a = c.get("a", 1.0) * opacity
    if a >= 0.999:
        return f"#{r:02X}{g:02X}{b:02X}"
    return f"rgba({r},{g},{b},{a:.3f})"

def css_color(p):
    if not p:
        return None
    t = p.get("type")
    if t in ("SOLID", "SOLID_COLOR"):
        return rgba(p.get("color"), p.get("opacity", 1.0))
    if t == "IMAGE":
        return "#334155"  # placeholder
    if t == "GRADIENT_LINEAR":
        stops = ", ".join(f"{rgba(s['color'])} {s['position']*100:.1f}%" for s in p.get("gradientStops", []))
        return f"linear-gradient(90deg, {stops})"
    if t == "GRADIENT_RADIAL":
        stops = ", ".join(f"{rgba(s['color'])} {s['position']*100:.1f}%" for s in p.get("gradientStops", []))
        return f"radial-gradient(circle, {stops})"
    return None

def first_fill(node):
    for p in node.get("fills") or []:
        if p.get("visible", True):
            return css_color(p)
    return None

def stroke_css(node):
    parts = []
    for p in node.get("strokes") or []:
        if not p.get("visible", True):
            continue
        col = css_color(p)
        if col:
            parts.append(f"{col} {p.get('weight',1)}px {'dashed' if p.get('dashPattern') else 'solid'}")
    return ", ".join(parts) if parts else None

def txt_lines(chars):
    # split on \n keeping <br>
    return html.escape(chars).replace("\n", "<br>")

def render(node, ox, oy, out):
    bb = node.get("absoluteBoundingBox")
    if not bb or bb.get("width", 0) <= 0 or bb.get("height", 0) <= 0:
        # still recurse for children without bbox
        for ch in node.get("children", []) or []:
            render(ch, ox, oy, out)
        return
    x = bb["x"] - ox
    y = bb["y"] - oy
    w = bb["width"]
    h = bb["height"]
    t = node.get("type")
    name = node.get("name", "")

    if t in ("VECTOR", "BOOLEAN_OPERATION", "STAR", "LINE", "ELLIPSE"):
        fill = first_fill(node)
        if fill and fill != "transparent":
            out.append(f'<div class="el" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;background:{fill};border-radius:50%"></div>')
        return

    styles = [f"left:{x}px", f"top:{y}px", f"width:{w}px", f"height:{h}px"]
    fill = first_fill(node)
    if fill:
        styles.append(f"background:{fill}")
    st = stroke_css(node)
    if st:
        styles.append(f"border:{st}")
    cr = node.get("cornerRadius")
    if cr:
        styles.append(f"border-radius:{cr}px")
    if node.get("rectangleCornerRadii"):
        radii = node["rectangleCornerRadii"]
        if len(radii) == 4:
            styles.append(f"border-radius:{radii[0]}px {radii[1]}px {radii[2]}px {radii[3]}px")
    op = node.get("opacity", 1)
    if op != 1:
        styles.append(f"opacity:{op}")

    cls = "el"
    inner = ""
    if t == "TEXT":
        s = node.get("style", {})
        cls = "el txt"
        extra = []
        extra.append(f"font-family:'{s.get('fontFamily','Inter')}',sans-serif")
        extra.append(f"font-weight:{s.get('fontWeight',400)}")
        extra.append(f"font-size:{s.get('fontSize',14)}px")
        if s.get("letterSpacing"):
            extra.append(f"letter-spacing:{s['letterSpacing']}px")
        lh = s.get("lineHeightPx")
        if lh:
            extra.append(f"line-height:{lh}px")
        if s.get("textAlignHorizontal") in ("CENTER", "RIGHT", "LEFT"):
            extra.append(f"text-align:{s['textAlignHorizontal'].lower()}")
        tcol = None
        for p in s.get("fills") or []:
            if p.get("visible", True):
                tcol = css_color(p)
                break
        if tcol:
            extra.append(f"color:{tcol}")
        styles += extra
        inner = txt_lines(node.get("characters", ""))
        # text may have textCase
        if node.get("textCase") == "UPPER":
            inner = inner.upper()
    else:
        for ch in node.get("children", []) or []:
            render(ch, ox, oy, out)

    out.append(f'<div class="{cls}" style="{";".join(styles)}">{inner}</div>')

def main():
    path = sys.argv[1]
    filters = sys.argv[2:]
    section_label = os.path.basename(path).replace("figma-", "").replace(".json", "")
    d = json.load(open(path, encoding="utf-8"))
    index_entries = []
    for nid, n in d.get("nodes", {}).items():
        doc = n.get("document")
        if not doc:
            continue
        roots = doc.get("children") or [doc]
        for r in roots:
            name = r.get("name", "")
            if r.get("type") != "FRAME" or (w := (r.get("absoluteBoundingBox") or {}).get("width", 0)) < 400:
                continue
            if filters and not any(f.lower() in name.lower() for f in filters):
                continue
            bb = r.get("absoluteBoundingBox") or {}
            ox, oy = bb.get("x", 0), bb.get("y", 0)
            W, H = bb.get("width", 1920), bb.get("height", 1080)
            out = []
            for ch in r.get("children", []) or []:
                render(ch, ox, oy, out)
            fname = re.sub(r"[^\w\-]+", "-", name).strip("-").lower() + ".html"
            page = f"""<!doctype html><html><head><meta charset="utf-8"><style>
body{{margin:0;background:#111;display:flex;justify-content:center;padding:20px}}
.stage{{position:relative;width:{W}px;height:{H}px;background:#fff;transform-origin:top left;box-shadow:0 0 30px #0008;flex:none}}
.el{{position:absolute;box-sizing:border-box;overflow:hidden}}
.txt{{white-space:pre-wrap;word-break:break-word}}
</style></head><body><div class="stage" id="stage">
{chr(10).join(out)}
</div><script>
// fit to window width
const s=document.getElementById('stage');
function fit(){{const sc=Math.min(1,(innerWidth-40)/{W});s.style.transform=`scale(${{sc}})`;document.body.style.height={H}*sc+'px';}}
addEventListener('resize',fit);fit();
</script></body></html>"""
            open(os.path.join(OUT, fname), "w", encoding="utf-8").write(page)
            index_entries.append((section_label, name, fname))
            print("wrote", fname, f"({len(out)} els)")
    idx = ["<!doctype html><meta charset='utf-8'><body style='font-family:sans-serif;background:#222;color:#eee;padding:20px'><h1>Figma previews</h1><ul>"]
    for sec, nm, fn in index_entries:
        idx.append(f"<li><b>{sec}</b> — <a style='color:#8ab4ff' href='{fn}'>{nm}</a></li>")
    idx.append("</ul></body>")
    # append mode handled by caller merging; write per-section index
    open(os.path.join(OUT, f"index-{section_label}.html"), "w", encoding="utf-8").write("\n".join(idx))

main()
