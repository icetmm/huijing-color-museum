"""
Blender 5.3 馆藏级「汉代出廓谷纹玉璧」精细建模脚本
参考南越王博物院 / 国家博物馆汉代出廓双龙谷纹玉璧形制：
1. 玉璧主体：内外凸起方廓（廓），中心“好”孔双面斜切倒角
2. 中环分隔：立体绞丝绳纹（绹纹）凸环
3. 内区纹饰：高密度六方交错排布的浮雕谷纹/蒲纹（双面共 160+ 颗带卷尾凸起乳丁 + 网格刻线）
4. 外区纹饰：双面 12 组连续 S 形卷云浅浮雕（云气纹）
5. 顶部出廓：对称透雕瑞云双螭出廓冠饰（与玉璧外廓自然衔接）
"""

import os
import math
import bpy
import bmesh
from mathutils import Vector, Euler

OUT_PATH = r"e:\Neu-Class\Major Assignment\huijing\public\models\han_jade_bi.glb"
os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(name):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.17, 0.45, 0.69, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.16
        bsdf.inputs["Metallic"].default_value = 0.04
    return mat


def set_smooth(obj, smooth=True):
    for poly in obj.data.polygons:
        poly.use_smooth = smooth


def add_lathe_disc(mat):
    """玉璧本体：带精细阶梯内外廓、内区/外区凹槽以及双面斜切好孔"""
    half_t = 0.082
    rim_t = 0.118
    mid_rim_t = 0.104

    # 断面坐标 (radius_xz, y_depth)
    profile = [
        (0.32, -0.032),
        (0.34, -rim_t),        # 内廓顶面（前）
        (0.41, -rim_t),
        (0.43, -half_t),       # 进入内区谷纹带
        (0.76, -half_t),
        (0.775, -mid_rim_t),   # 中间绹纹凸台
        (0.815, -mid_rim_t),
        (0.83, -half_t),       # 进入外区云气纹带
        (1.06, -half_t),
        (1.08, -rim_t),        # 外廓顶面（前）
        (1.16, -rim_t),
        (1.20, -0.048),        # 外缘圆润倒角
        (1.20, 0.048),
        (1.16, rim_t),         # 外廓顶面（背）
        (1.08, rim_t),
        (1.06, half_t),
        (0.83, half_t),
        (0.815, mid_rim_t),    # 中间凸台（背）
        (0.775, mid_rim_t),
        (0.76, half_t),
        (0.43, half_t),
        (0.41, rim_t),         # 内廓顶面（背）
        (0.34, rim_t),
        (0.32, 0.032),         # 内孔壁
    ]

    segs = 120
    bm = bmesh.new()
    rings = []
    for rad, depth_y in profile:
        ring = []
        for i in range(segs):
            th = (i / segs) * math.tau
            ring.append(bm.verts.new((math.cos(th) * rad, depth_y, math.sin(th) * rad)))
        rings.append(ring)

    n_r = len(rings)
    for ri in range(n_r):
        r1 = rings[ri]
        r2 = rings[(ri + 1) % n_r]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r1[i], r1[ni], r2[ni], r2[i]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("HanJadeBiDisc")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("HanJadeBiDisc", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    set_smooth(obj, True)
    return obj


def add_twisted_rope_rings(mat):
    """中环立体绞丝绳纹（绹纹）：通过螺旋扭转圆环雕刻"""
    bm = bmesh.new()
    major_r = 0.795
    minor_r = 0.022
    major_segs = 144
    minor_segs = 10
    twists = 36

    for side in (-1.0, 1.0):
        y_base = side * 0.098
        rings = []
        for i in range(major_segs):
            u = (i / major_segs) * math.tau
            cu, su = math.cos(u), math.sin(u)
            ring = []
            for j in range(minor_segs):
                v = (j / minor_segs) * math.tau
                # 绞丝棱脊调制
                ridge = 1.0 + 0.34 * math.sin(v * 2.0 + u * twists)
                rr = minor_r * ridge
                r_local = major_r + math.cos(v) * rr
                y_local = y_base + math.sin(v) * rr * 0.75
                ring.append(bm.verts.new((cu * r_local, y_local, su * r_local)))
            rings.append(ring)

        for i in range(major_segs):
            r1 = rings[i]
            r2 = rings[(i + 1) % major_segs]
            for j in range(minor_segs):
                nj = (j + 1) % minor_segs
                bm.faces.new((r1[j], r2[j], r2[nj], r1[nj]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("TwistedRopeRings")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("TwistedRopeRings", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    set_smooth(obj, True)
    return obj


def add_dense_grain_relief(mat):
    """内区高密度六方交错蒲/谷纹浅浮雕（双面共约 168 颗雕刻谷纹乳丁）"""
    bm = bmesh.new()
    half_t = 0.080
    spacing = 0.098
    r_min = 0.455
    r_max = 0.735

    # 六方晶格点位，形成汉代典型的斜向三交网格谷纹
    coords = []
    for row in range(-9, 10):
        for col in range(-9, 10):
            x = (col + (0.5 if row % 2 != 0 else 0.0)) * spacing
            z = row * spacing * 0.8660254
            dist = math.hypot(x, z)
            if r_min <= dist <= r_max:
                coords.append((x, z))

    for side in (-1.0, 1.0):
        for x, z in coords:
            # 1. 六边形切面微凸谷芽主珠
            ret = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.032)
            for v in ret["verts"]:
                v.co.y *= 0.72
                v.co += Vector((x, side * (half_t + 0.008), z))

            # 2. 谷纹卷尾小勾（增加手工玉雕方向感）
            ang = math.atan2(z, x) + 0.65
            tx = x + math.cos(ang) * 0.022
            tz = z + math.sin(ang) * 0.022
            ret2 = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.017)
            for v in ret2["verts"]:
                v.co.y *= 0.6
                v.co += Vector((tx, side * (half_t + 0.004), tz))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("DenseGrainBosses")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("DenseGrainBosses", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    set_smooth(obj, True)
    return obj


def add_extruded_relief_tube(bm, points_3d, radius=0.020, segs=8):
    """沿 3D 曲线生成平滑浮雕脊线管体"""
    if len(points_3d) < 2:
        return
    rings = []
    for idx, p in enumerate(points_3d):
        if idx == 0:
            tangent = (points_3d[1] - p).normalized()
        elif idx == len(points_3d) - 1:
            tangent = (p - points_3d[idx - 1]).normalized()
        else:
            tangent = (points_3d[idx + 1] - points_3d[idx - 1]).normalized()

        # 构造局部法架
        up = Vector((0, 1, 0))
        if abs(tangent.dot(up)) > 0.92:
            up = Vector((1, 0, 0))
        binorm = tangent.cross(up).normalized()
        norm = binorm.cross(tangent).normalized()

        # 两端自然收尖，更具玉雕刀法韵味
        t = idx / (len(points_3d) - 1)
        taper = math.sin(t * math.pi) ** 0.45
        r_cur = max(0.005, radius * taper)

        ring = []
        for s in range(segs):
            ang = (s / segs) * math.tau
            offset = (binorm * math.cos(ang) + norm * math.sin(ang)) * r_cur
            ring.append(bm.verts.new(p + offset))
        rings.append(ring)

    for i in range(len(rings) - 1):
        r1, r2 = rings[i], rings[i + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((r1[s], r1[ns], r2[ns], r2[s]))


def add_outer_cloud_scrolls(mat):
    """外区双面 12 组连续 S 形卷云浅浮雕（云气纹 / 螭纹意象）"""
    bm = bmesh.new()
    half_t = 0.083
    count = 12
    steps = 18

    for side in (-1.0, 1.0):
        y_pos = side * half_t
        for k in range(count):
            base_ang = (k / count) * math.tau
            span = (math.tau / count) * 0.88
            pts = []
            for s in range(steps):
                t = s / (steps - 1)
                ang = base_ang + t * span
                # S 形波浪在 0.86 ~ 1.03 之间舒展卷曲
                rad = 0.945 + 0.075 * math.sin(t * math.tau)
                pts.append(Vector((math.cos(ang) * rad, y_pos, math.sin(ang) * rad)))
            add_extruded_relief_tube(bm, pts, radius=0.024, segs=8)

            # 每组云纹中心加一颗浮雕云眼圆珠
            mid_ang = base_ang + span * 0.5
            ret = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.025)
            for v in ret["verts"]:
                v.co.y *= 0.65
                v.co += Vector((math.cos(mid_ang) * 0.945, side * (half_t + 0.006), math.sin(mid_ang) * 0.945))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("OuterCloudScrolls")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("OuterCloudScrolls", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    set_smooth(obj, True)
    return obj


def add_openwork_crest(mat):
    """顶部对称出廓透雕瑞云双螭冠饰（汉代出廓玉璧最具辨识度的博物馆特征）"""
    bm = bmesh.new()

    def build_mirrored_curve(ctrl_pts_xz, radius=0.048):
        for mirror in (-1.0, 1.0):
            pts = [Vector((x * mirror, 0.0, z)) for (x, z) in ctrl_pts_xz]
            # 沿 Y 压扁成玉片质感，再沿曲线生成管体
            rings = []
            segs = 12
            for idx, p in enumerate(pts):
                if idx == 0:
                    tangent = (pts[1] - p).normalized()
                elif idx == len(pts) - 1:
                    tangent = (p - pts[idx - 1]).normalized()
                else:
                    tangent = (pts[idx + 1] - pts[idx - 1]).normalized()

                binorm = Vector((0, 1, 0))
                norm = tangent.cross(binorm).normalized()

                t = idx / (len(pts) - 1)
                taper = 0.55 + 0.55 * math.sin(t * math.pi)
                r_cur = radius * taper

                ring = []
                for s in range(segs):
                    ang = (s / segs) * math.tau
                    # Y 方向略扁，贴合玉璧厚度
                    offset = binorm * (math.cos(ang) * r_cur * 1.15) + norm * (math.sin(ang) * r_cur * 0.95)
                    ring.append(bm.verts.new(p + offset))
                rings.append(ring)

            for i in range(len(rings) - 1):
                r1, r2 = rings[i], rings[i + 1]
                for s in range(segs):
                    ns = (s + 1) % segs
                    bm.faces.new((r1[s], r1[ns], r2[ns], r2[s]))

            # 端点圆头封口
            for cap_ring, rev in ((rings[0], True), (rings[-1], False)):
                bm.faces.new(list(reversed(cap_ring)) if rev else cap_ring)

    # 主拱形双螭身躯曲线（从外廓左右肩部升起，向中心合抱回卷）
    main_arch = [
        (0.62, 1.00),
        (0.68, 1.18),
        (0.56, 1.36),
        (0.36, 1.48),
        (0.16, 1.54),
        (0.04, 1.48),
        (0.14, 1.35),
        (0.28, 1.28),
        (0.22, 1.18),
    ]
    build_mirrored_curve(main_arch, radius=0.056)

    # 外侧展翼云尾卷须
    outer_curl = [
        (0.66, 1.14),
        (0.84, 1.22),
        (0.92, 1.35),
        (0.82, 1.45),
        (0.66, 1.41),
        (0.58, 1.32),
    ]
    build_mirrored_curve(outer_curl, radius=0.042)

    # 中心祥云宝珠与悬孔顶饰
    ret = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.075)
    for v in ret["verts"]:
        v.co.y *= 0.82
        v.co += Vector((0.0, 0.0, 1.58))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("OpenworkDragonCloudCrest")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("OpenworkDragonCloudCrest", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    set_smooth(obj, True)
    return obj


def build_han_jade_bi():
    clear_scene()
    jade_mat = make_material("ArtifactMain")
    add_lathe_disc(jade_mat)
    add_twisted_rope_rings(jade_mat)
    add_dense_grain_relief(jade_mat)
    add_outer_cloud_scrolls(jade_mat)
    add_openwork_crest(jade_mat)

    bpy.ops.export_scene.gltf(
        filepath=OUT_PATH,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_materials='EXPORT'
    )
    print(f"[OK] Exported high-detail Han Jade Bi -> {OUT_PATH}")


if __name__ == "__main__":
    build_han_jade_bi()
