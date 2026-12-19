"""
Cut and normalise side-scroller source art from art/side-scroller/ into
mobile-ready assets under assets/sprites/side/.

Usage:
    python tools/cut_side_art.py
"""

import json
import math
import os
from collections import deque
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "art", "side-scroller")
OUT = os.path.join(ROOT, "assets", "sprites", "side")
PROPS_OUT = os.path.join(OUT, "props")

POSES = ["ride", "push", "ollie", "duck", "bonked", "wave"]

PET_SHEETS = [
    ("dog_golden", "pet_sheet_golden_dog.jpg"),
    ("dog_dalmatian", "pet_sheet_dalmatian_dog.jpg"),
    ("dog_tan_cream", "pet_sheet_tan_cream_dog.jpg"),
    ("dog_black_lab", "pet_sheet_black_lab_dog.jpg"),
    ("dog_gold", "pet_sheet_gold_dog.jpg"),
    ("cat_grey_tabby", "pet_sheet_grey_tabby_cat.jpg"),
    ("cat_ginger_tabby", "pet_sheet_ginger_tabby_cat.jpg"),
    ("cat_calico", "pet_sheet_calico_cat.jpg"),
    ("cat_tuxedo", "pet_sheet_tuxedo_cat.jpg"),
    ("cat_gold", "pet_sheet_gold_cat.jpg"),
]

# Explicit pixel crops on the 3061x1312 prop bands so each prop is cleanly separated
# Optional erase rectangles in local crop coords (x0, y0, x1, y1) to clip touching neighbor corners
LOUNGE_PROPS = [
    ("home_sideboard", (278, 535, 636, 975), []),
    ("home_armchair", (636, 620, 968, 998), []),
    ("home_sofa_table", (968, 620, 1546, 1020), []),
    ("home_basket", (1544, 745, 1682, 965), [(126, 0, 138, 120)]),
    ("home_bed", (1750, 868, 1924, 995), [(0, 0, 34, 30), (138, 0, 174, 36)]),
    ("home_heater", (2306, 705, 2436, 965), []),
    ("home_lamp", (2400, 495, 2524, 965), [(0, 240, 38, 470), (78, 145, 124, 470)]),
]

PARK_PROPS = [
    ("park_bench_slat", (110, 705, 444, 1015), []),
    ("park_bin_wood", (446, 745, 544, 975), []),
    ("park_aloe", (718, 645, 892, 945), []),
    ("park_bench_flat", (890, 775, 1162, 990), []),
    ("park_sign", (1178, 695, 1298, 955), [(0, 120, 22, 260)]),
    ("park_birdbath", (1470, 625, 1622, 985), []),
    ("park_bench_straight", (1798, 695, 2124, 985), []),
    ("park_bin_green", (2120, 680, 2236, 985), []),
    ("park_bikerack", (2242, 825, 2502, 985), []),
]


def flood_fill_white_border(rgb_arr, white_thresh=232, chroma_max=28):
    """
    Flood-fill background ONLY from outer image borders, never keying interior
    white fur pixels. Feathers 1.5px edges and de-halos near-white fringe.
    """
    h, w, _ = rgb_arr.shape
    r = rgb_arr[:, :, 0].astype(np.int16)
    g = rgb_arr[:, :, 1].astype(np.int16)
    b = rgb_arr[:, :, 2].astype(np.int16)
    cmax = np.maximum(np.maximum(r, g), b)
    cmin = np.minimum(np.minimum(r, g), b)
    is_bg_candidate = (cmin >= white_thresh) & ((cmax - cmin) <= chroma_max)

    visited = np.zeros((h, w), dtype=bool)
    vis_flat = visited.ravel()
    bg_flat = is_bg_candidate.ravel()
    stack = []

    for x in range(w):
        if bg_flat[x] and not vis_flat[x]:
            vis_flat[x] = True
            stack.append(x)
        p = (h - 1) * w + x
        if bg_flat[p] and not vis_flat[p]:
            vis_flat[p] = True
            stack.append(p)
    for y in range(1, h - 1):
        p0 = y * w
        p1 = p0 + w - 1
        if bg_flat[p0] and not vis_flat[p0]:
            vis_flat[p0] = True
            stack.append(p0)
        if bg_flat[p1] and not vis_flat[p1]:
            vis_flat[p1] = True
            stack.append(p1)

    idx = 0
    while idx < len(stack):
        pos = stack[idx]
        idx += 1
        y = pos // w
        x = pos - y * w
        if x > 0:
            n = pos - 1
            if not vis_flat[n] and bg_flat[n]:
                vis_flat[n] = True
                stack.append(n)
        if x + 1 < w:
            n = pos + 1
            if not vis_flat[n] and bg_flat[n]:
                vis_flat[n] = True
                stack.append(n)
        if y > 0:
            n = pos - w
            if not vis_flat[n] and bg_flat[n]:
                vis_flat[n] = True
                stack.append(n)
        if y + 1 < h:
            n = pos + w
            if not vis_flat[n] and bg_flat[n]:
                vis_flat[n] = True
                stack.append(n)

    alpha = (~visited).astype(np.uint8) * 255
    fg = ~visited
    bg_pad = np.pad(visited, 1, mode="constant", constant_values=True)
    near_bg_1 = (
        bg_pad[:-2, 1:-1] | bg_pad[2:, 1:-1] | bg_pad[1:-1, :-2] | bg_pad[1:-1, 2:]
        | bg_pad[:-2, :-2] | bg_pad[:-2, 2:] | bg_pad[2:, :-2] | bg_pad[2:, 2:]
    )
    lum = (r * 0.299 + g * 0.587 + b * 0.114)
    ring1 = fg & near_bg_1 & (lum > 185) & ((cmax - cmin) < 42)
    alpha_f = alpha.astype(np.float32)
    ramp1 = np.clip((242.0 - lum) / 65.0, 0.0, 1.0) * 255.0
    alpha_f = np.where(ring1, np.minimum(alpha_f, ramp1), alpha_f)

    bg_or_weak = alpha_f < 160
    pad2 = np.pad(bg_or_weak, 1, mode="constant", constant_values=True)
    near_bg_2 = pad2[:-2, 1:-1] | pad2[2:, 1:-1] | pad2[1:-1, :-2] | pad2[1:-1, 2:]
    ring2 = fg & near_bg_2 & (~ring1) & (lum > 210) & ((cmax - cmin) < 35)
    ramp2 = np.clip((248.0 - lum) / 48.0, 0.25, 1.0) * 255.0
    alpha_f = np.where(ring2, np.minimum(alpha_f, ramp2), alpha_f)

    out = np.dstack([rgb_arr, np.clip(alpha_f, 0, 255).astype(np.uint8)])
    semi = (out[:, :, 3] > 0) & (out[:, :, 3] < 210) & (lum > 150)
    if np.any(semi):
        for ch, target in enumerate((58, 45, 40)):
            arr_c = out[:, :, ch].astype(np.float32)
            out[:, :, ch] = np.where(semi, arr_c * 0.45 + target * 0.55, arr_c).astype(np.uint8)
    return out


def connected_components(mask, connectivity=8):
    h, w = mask.shape
    labels = np.zeros((h, w), dtype=np.int32)
    flat_mask = mask.ravel()
    flat_lab = labels.ravel()
    stats = []
    cur = 0
    offsets = [-1, 1, -w, w] + ([-w - 1, -w + 1, w - 1, w + 1] if connectivity == 8 else [])
    for start in np.flatnonzero(flat_mask):
        if flat_lab[start] != 0:
            continue
        cur += 1
        flat_lab[start] = cur
        q = [int(start)]
        idx = 0
        minx = start % w
        maxx = minx
        miny = start // w
        maxy = miny
        while idx < len(q):
            p = q[idx]
            idx += 1
            py = p // w
            px = p - py * w
            if px < minx: minx = px
            if px > maxx: maxx = px
            if py < miny: miny = py
            if py > maxy: maxy = py
            for off in offsets:
                npix = p + off
                if 0 <= npix < h * w and flat_mask[npix] and flat_lab[npix] == 0:
                    ny = npix // w
                    nx = npix - ny * w
                    if abs(nx - px) <= 1:
                        flat_lab[npix] = cur
                        q.append(npix)
        stats.append({"id": cur, "area": len(q), "x0": minx, "y0": miny, "x1": maxx + 1, "y1": maxy + 1})
    return labels, stats


def split_pose_columns(alpha_mask, num_poses=6):
    w = alpha_mask.shape[1]
    col_has = np.any(alpha_mask > 24, axis=0)
    spans = []
    in_span = False
    start = 0
    for x in range(w):
        if col_has[x] and not in_span:
            in_span = True
            start = x
        elif not col_has[x] and in_span:
            if x - start > 40:
                spans.append((start, x))
            in_span = False
    if in_span and w - start > 40:
        spans.append((start, w))

    merged = []
    for s in spans:
        if merged and s[0] - merged[-1][1] <= 26:
            merged[-1] = (merged[-1][0], s[1])
        else:
            merged.append(s)

    if len(merged) != num_poses:
        slice_w = w / num_poses
        merged = [(int(round(i * slice_w)), int(round((i + 1) * slice_w))) for i in range(num_poses)]
    return merged


def clean_pet_pose(rgba, pose_name):
    """
    Remove detached & semi-attached pale-grey floor shadows under skateboard wheels
    and enclosed wheel-arch white pockets beneath the skateboard deck (never touching fur).
    """
    alpha = rgba[:, :, 3] > 20
    labels, stats = connected_components(alpha, connectivity=8)
    if not stats:
        return rgba
    main_comp = max(stats, key=lambda s: s["area"])
    main_bottom = main_comp["y1"]

    # Determine actual wheel bottom of main_comp (ignoring pale shadow pixels inside main_comp bottom)
    main_mask = labels == main_comp["id"]
    m_rgb = rgba[:, :, :3].astype(np.int16)
    m_lum = m_rgb[:, :, 0] * 0.299 + m_rgb[:, :, 1] * 0.587 + m_rgb[:, :, 2] * 0.114
    m_chroma = m_rgb.max(axis=2) - m_rgb.min(axis=2)
    solid_main = main_mask & ((m_lum < 195) | (m_chroma > 16))
    s_ys = np.where(solid_main)[0]
    wheel_bottom = int(s_ys.max()) if len(s_ys) else main_bottom

    cleaned = rgba.copy()
    for st in stats:
        if st["id"] == main_comp["id"]:
            continue
        sub_mask = labels == st["id"]
        sub_rgb = rgba[:, :, :3][sub_mask]
        min_lum = float(np.min(sub_rgb.mean(axis=1)))
        mean_lum = float(np.mean(sub_rgb.mean(axis=1)))
        cmax = sub_rgb.max(axis=1).astype(np.int16)
        cmin = sub_rgb.min(axis=1).astype(np.int16)
        mean_chroma = float(np.mean(cmax - cmin))
        # Any detached component below wheel_bottom - 20 is floor shadow; keep dizzy stars above head
        if st["y0"] >= wheel_bottom - 25 and mean_chroma < 24 and min_lum > 110:
            cleaned[sub_mask] = 0
        elif st["area"] < 80 and mean_chroma < 18 and min_lum > 155:
            cleaned[sub_mask] = 0

    # Strip pale-grey floor shadow attached directly under bottom edge of wheels only (never touch white fur)
    ys, xs = np.where(cleaned[:, :, 3] > 30)
    if len(ys):
        bot = min(wheel_bottom, int(ys.max()))
        rgb = cleaned[:, :, :3].astype(np.int16)
        lum = (rgb[:, :, 0] * 0.299 + rgb[:, :, 1] * 0.587 + rgb[:, :, 2] * 0.114)
        chroma = rgb.max(axis=2) - rgb.min(axis=2)
        h = cleaned.shape[0]
        rows = np.arange(h)[:, None]
        in_floor_band = rows >= (bot - 22)
        pale_shadow = in_floor_band & (cleaned[:, :, 3] > 0) & (chroma < 16) & (lum > 188)
        cleaned[pale_shadow] = 0

    # Kill ultra-faint semi-transparent alpha noise left after shadow stripping
    cleaned[cleaned[:, :, 3] < 28] = 0
    return cleaned


def find_wheel_baseline(rgba):
    a = rgba[:, :, 3] > 40
    ys, xs = np.where(a)
    if len(ys) == 0:
        return rgba.shape[0], rgba.shape[1] / 2.0
    baseline_y = int(ys.max()) + 1
    wheel_mask = ys >= (baseline_y - max(18, int((baseline_y - ys.min()) * 0.14)))
    cx = float(np.mean(xs[wheel_mask])) if np.any(wheel_mask) else float(np.mean(xs))
    return baseline_y, cx


def make_seamless_tile(img_pil, blend_w=200):
    arr = np.array(img_pil)
    h, w, c = arr.shape
    bw = min(blend_w, w // 4)
    if bw < 8:
        return img_pil
    out_w = w - bw
    left = arr[:, :bw].astype(np.float32)
    right = arr[:, out_w:].astype(np.float32)
    t = np.linspace(0.0, 1.0, bw, dtype=np.float32)[None, :, None]
    blended = right * (1.0 - t) + left * t
    res = np.concatenate([blended.astype(np.uint8), arr[:, bw:out_w]], axis=1)
    return Image.fromarray(res, mode="RGBA" if c == 4 else "RGB")


def process_pets():
    anchors = {}
    dark_cells = []
    light_cells = []
    raw_poses_all = []
    max_grounded_h = 1

    for pet_id, fname in PET_SHEETS:
        im = Image.open(os.path.join(SRC, fname)).convert("RGB")
        rgba = flood_fill_white_border(np.array(im))
        spans = split_pose_columns(rgba[:, :, 3], len(POSES))
        pet_poses = []
        for pose_name, (x0, x1) in zip(POSES, spans):
            sub = rgba[:, max(0, x0 - 6):min(rgba.shape[1], x1 + 6)]
            sub = clean_pet_pose(sub, pose_name)
            ys, xs = np.where(sub[:, :, 3] > 20)
            pad = 6
            ty0 = max(0, int(ys.min()) - pad)
            ty1 = min(sub.shape[0], int(ys.max()) + pad)
            tx0 = max(0, int(xs.min()) - pad)
            tx1 = min(sub.shape[1], int(xs.max()) + pad)
            trimmed = sub[ty0:ty1, tx0:tx1]
            if pose_name == "ride":
                max_grounded_h = max(max_grounded_h, trimmed.shape[0])
            pet_poses.append((pose_name, trimmed))
        raw_poses_all.append((pet_id, pet_poses))

    scale = 172.0 / float(max_grounded_h)

    for pet_id, pet_poses in raw_poses_all:
        anchors[pet_id] = {}
        row_d = []
        row_l = []
        for pose_name, trimmed in pet_poses:
            sh, sw, _ = trimmed.shape
            nw = max(16, int(round(sw * scale)))
            nh = max(16, int(round(sh * scale)))
            pil = Image.fromarray(trimmed, "RGBA").resize((nw, nh), Image.Resampling.LANCZOS)
            baseline_y, cx = find_wheel_baseline(np.array(pil))
            out_name = f"{pet_id}_{pose_name}.png"
            pil.save(os.path.join(OUT, out_name), optimize=True)
            anchors[pet_id][pose_name] = {
                "file": out_name,
                "w": nw,
                "h": nh,
                "cx": round(cx, 1),
                "baselineY": int(baseline_y),
            }
            row_d.append((pil, cx, baseline_y, f"{pet_id}\n{pose_name}"))
            row_l.append((pil, cx, baseline_y, f"{pet_id}\n{pose_name}"))
        dark_cells.append(row_d)
        light_cells.append(row_l)

    return anchors, dark_cells, light_cells


def extract_named_prop(band_rgba, box, erase_boxes=None, keep_largest_cluster=True, min_area=120):
    x0, y0, x1, y1 = box
    crop = band_rgba[y0:y1, x0:x1].copy()
    for ex0, ey0, ex1, ey1 in (erase_boxes or []):
        crop[max(0, ey0):min(crop.shape[0], ey1), max(0, ex0):min(crop.shape[1], ex1)] = 0
    alpha = crop[:, :, 3] > 20
    if keep_largest_cluster:
        labels, stats = connected_components(alpha, connectivity=8)
        stats.sort(key=lambda s: -s["area"])
        if stats:
            biggest = stats[0]
            # Keep components that sit mostly inside main horizontal span (avoids small stray neighbor tips)
            keep_ids = {s["id"] for s in stats if s["area"] >= min_area and (
                s["id"] == biggest["id"] or (
                    s["x0"] >= biggest["x0"] - 14 and s["x1"] <= biggest["x1"] + 14 and s["y1"] >= biggest["y0"] - 14
                )
            )}
            drop = (labels > 0) & (~np.isin(labels, list(keep_ids)))
            crop[drop] = 0
    ys, xs = np.where(crop[:, :, 3] > 16)
    if len(ys) == 0:
        return None
    return crop[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def process_backgrounds_and_props(anchors):
    os.makedirs(PROPS_OUT, exist_ok=True)
    bgs = {}

    wall_raw = np.array(Image.open(os.path.join(SRC, "bg_sa_lounge_wall_windows.jpg")).convert("RGB"))
    lum_w = wall_raw.mean(axis=(1, 2))
    content_rows = np.where(lum_w < 248)[0]
    wall_crop = Image.fromarray(wall_raw[int(content_rows[0]) + 4:int(content_rows[-1]) - 4, :], "RGB")
    wall_scaled = wall_crop.resize((int(round(wall_crop.width * (420.0 / wall_crop.height))), 420), Image.Resampling.LANCZOS)
    wall_tile = make_seamless_tile(wall_scaled, blend_w=160)
    wall_tile.save(os.path.join(OUT, "bg_lounge_wall.jpg"), quality=88)
    bgs["bg_lounge_wall"] = {"w": wall_tile.width, "h": wall_tile.height}

    lf_raw = np.array(Image.open(os.path.join(SRC, "bg_sa_lounge_floor_strip.png")).convert("RGBA"))
    lfy = np.where(np.any(lf_raw[:, :, 3] > 16, axis=1))[0]
    lf_crop = Image.fromarray(lf_raw[int(lfy[0]):int(lfy[-1]) + 1, :], "RGBA")
    lf_scaled = lf_crop.resize((int(round(lf_crop.width * (180.0 / lf_crop.height))), 180), Image.Resampling.LANCZOS)
    lf_tile = make_seamless_tile(lf_scaled, blend_w=140)
    lf_tile.save(os.path.join(OUT, "bg_lounge_floor.png"), optimize=True)
    bgs["bg_lounge_floor"] = {"w": lf_tile.width, "h": lf_tile.height}

    ps_raw = np.array(Image.open(os.path.join(SRC, "bg_sa_park_sky_horizon.jpg")).convert("RGB"))
    ps_rgba = flood_fill_white_border(ps_raw, white_thresh=238, chroma_max=22)
    psy = np.where(np.any(ps_rgba[:, :, 3] > 16, axis=1))[0]
    ps_crop = Image.fromarray(ps_rgba[:int(psy[-1]) + 1, :], "RGBA")
    ps_scaled = ps_crop.resize((int(round(ps_crop.width * (420.0 / ps_crop.height))), 420), Image.Resampling.LANCZOS)
    ps_tile = make_seamless_tile(ps_scaled, blend_w=160)
    ps_tile.save(os.path.join(OUT, "bg_park_sky.png"), optimize=True)
    bgs["bg_park_sky"] = {"w": ps_tile.width, "h": ps_tile.height}

    pf_raw = np.array(Image.open(os.path.join(SRC, "bg_sa_park_floor_strip.jpg")).convert("RGB"))
    pf_rgba = flood_fill_white_border(pf_raw, white_thresh=236, chroma_max=25)
    pfy = np.where(np.any(pf_rgba[:, :, 3] > 16, axis=1))[0]
    pf_crop = Image.fromarray(pf_rgba[int(pfy[0]):int(pfy[-1]) + 1, :], "RGBA")
    pf_scaled = pf_crop.resize((int(round(pf_crop.width * (180.0 / pf_crop.height))), 180), Image.Resampling.LANCZOS)
    pf_tile = make_seamless_tile(pf_scaled, blend_w=140)
    pf_tile.save(os.path.join(OUT, "bg_park_floor.png"), optimize=True)
    bgs["bg_park_floor"] = {"w": pf_tile.width, "h": pf_tile.height}

    lounge_band = np.array(Image.open(os.path.join(SRC, "bg_sa_lounge_furniture_band.png")).convert("RGBA"))
    park_band_rgb = np.array(Image.open(os.path.join(SRC, "bg_sa_park_props_band.jpg")).convert("RGB"))
    # Flood-fill internal gaps too inside park props band (like under benches / bike rack hoops) by running
    # flood_fill per cropped prop box!
    prop_scale = 0.44
    saved_props = {"home": [], "park": []}

    for pid, box, erases in LOUNGE_PROPS:
        sub = extract_named_prop(lounge_band, box, erase_boxes=erases, keep_largest_cluster=True)
        if sub is None:
            continue
        nw = max(12, int(round(sub.shape[1] * prop_scale)))
        nh = max(12, int(round(sub.shape[0] * prop_scale)))
        pil = Image.fromarray(sub, "RGBA").resize((nw, nh), Image.Resampling.LANCZOS)
        pil.save(os.path.join(PROPS_OUT, f"{pid}.png"), optimize=True)
        saved_props["home"].append({"id": pid, "file": f"props/{pid}.png", "w": nw, "h": nh})

    for pid, box, erases in PARK_PROPS:
        x0, y0, x1, y1 = box
        # Pad 4px white around crop before flood fill so open sides + underside bench gaps fill cleanly
        raw_crop = park_band_rgb[y0:y1, x0:x1]
        padded = np.full((raw_crop.shape[0] + 8, raw_crop.shape[1] + 8, 3), 255, dtype=np.uint8)
        padded[4:-4, 4:-4] = raw_crop
        rgba_crop = flood_fill_white_border(padded, white_thresh=232, chroma_max=26)[4:-4, 4:-4]
        sub = extract_named_prop(rgba_crop, (0, 0, rgba_crop.shape[1], rgba_crop.shape[0]), erase_boxes=erases, keep_largest_cluster=True)
        if sub is None:
            continue
        nw = max(12, int(round(sub.shape[1] * prop_scale)))
        nh = max(12, int(round(sub.shape[0] * prop_scale)))
        pil = Image.fromarray(sub, "RGBA").resize((nw, nh), Image.Resampling.LANCZOS)
        pil.save(os.path.join(PROPS_OUT, f"{pid}.png"), optimize=True)
        saved_props["park"].append({"id": pid, "file": f"props/{pid}.png", "w": nw, "h": nh})

    anchors["_backgrounds"] = bgs
    anchors["_props"] = saved_props
    return anchors


def save_check_sheets(dark_cells, light_cells, anchors):
    target_dir = r"C:\Users\omatt\.gemini\antigravity\brain\dc079243-b4e9-42ed-b69f-0cc647aefd4d"
    if not os.path.isdir(target_dir):
        target_dir = OUT

    cw, ch = 196, 240
    cols = len(POSES)
    rows = len(PET_SHEETS)
    for tag, bg_col, grid_cells in [
        ("cutout_check_dark.png", (30, 24, 54, 255), dark_cells),
        ("cutout_check_light.png", (255, 248, 238, 255), light_cells),
    ]:
        canvas = Image.new("RGBA", (cols * cw, rows * ch), bg_col)
        draw = ImageDraw.Draw(canvas)
        for r, row in enumerate(grid_cells):
            base_line_y = r * ch + ch - 24
            draw.line([(0, base_line_y), (cols * cw, base_line_y)], fill=(255, 212, 59, 130), width=1)
            for c, (pil, cx, baseline_y, label) in enumerate(row):
                px = int(round(c * cw + cw / 2 - cx))
                py = int(round(base_line_y - baseline_y))
                canvas.alpha_composite(pil, (px, py))
                txt_col = (240, 235, 255, 255) if tag.endswith("dark.png") else (36, 22, 74, 255)
                draw.text((c * cw + 8, r * ch + 6), label.replace("\n", " · "), fill=txt_col)
        out_path = os.path.join(target_dir, tag)
        canvas.save(out_path)
        print("Saved", out_path)

    props_all = []
    for pk in ("home", "park"):
        for info in anchors["_props"][pk]:
            props_all.append((info, Image.open(os.path.join(OUT, info["file"])).convert("RGBA")))
    pcw, pch = 220, 200
    pcols = 5
    prows = max(1, math.ceil(len(props_all) / pcols))
    p_canvas = Image.new("RGBA", (pcols * pcw, prows * pch), (40, 34, 66, 255))
    p_draw = ImageDraw.Draw(p_canvas)
    for idx, (info, pim) in enumerate(props_all):
        r, c = divmod(idx, pcols)
        sc = min((pcw - 20) / max(1, pim.width), (pch - 38) / max(1, pim.height), 1.0)
        sw, sh = max(4, int(pim.width * sc)), max(4, int(pim.height * sc))
        res = pim.resize((sw, sh), Image.Resampling.LANCZOS)
        px = c * pcw + (pcw - sw) // 2
        py = r * pch + (pch - 26 - sh)
        p_canvas.alpha_composite(res, (px, py))
        p_draw.text((c * pcw + 8, r * pch + pch - 20), f"{info['id']} ({info['w']}x{info['h']})", fill=(255, 240, 200, 255))
    p_path = os.path.join(target_dir, "cutout_props_check.png")
    p_canvas.save(p_path)
    print("Saved", p_path)


def main():
    os.makedirs(OUT, exist_ok=True)
    # Remove any old unnamed prop_XX.png files first
    if os.path.isdir(PROPS_OUT):
        for fn in os.listdir(PROPS_OUT):
            if fn.endswith(".png"):
                os.remove(os.path.join(PROPS_OUT, fn))
    anchors, dark_cells, light_cells = process_pets()
    anchors = process_backgrounds_and_props(anchors)
    with open(os.path.join(OUT, "anchors.json"), "w", encoding="utf-8") as f:
        json.dump(anchors, f, indent=2)
    print(f"Exported {len(PET_SHEETS) * len(POSES)} pet poses + {len(anchors['_props']['home'])} home props + {len(anchors['_props']['park'])} park props")
    save_check_sheets(dark_cells, light_cells, anchors)


if __name__ == "__main__":
    main()
