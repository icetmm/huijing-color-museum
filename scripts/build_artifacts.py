"""
Blender 5.3 高细节 3D 文物建模脚本
自动生成三个传统色试色实体并导出为 GLB：
1. song_vase.glb       — 宋代梅瓶（莲瓣浮雕 + 弦纹 + 卷唇圈足）
2. mineral_crystal.glb — 天然矿物晶簇（14 根六棱尖晶 + 斜切晶面 + 共生母岩）
3. han_jade_bi.glb     — 汉代谷纹玉璧（双面内外凸廓 + 96 颗雕刻谷纹乳丁 + 弦纹分隔）
"""

import os
import math
import random
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

OUT_DIR = r"e:\Neu-Class\Major Assignment\huijing\public\models"
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(name, base_color=(0.17, 0.45, 0.69, 1.0), roughness=0.15, metallic=0.05):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = base_color
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
    return mat


def set_smooth(obj, smooth=True):
    mesh = obj.data
    if hasattr(mesh, "polygons"):
        for poly in mesh.polygons:
            poly.use_smooth = smooth


def export_glb(filepath):
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_materials='EXPORT'
    )
    print(f"[OK] Exported {filepath}")


# =========================================================================
# 1. 宋代梅瓶（Song Dynasty Meiping Vase with Lotus Relief & Bowstring Rings）
# =========================================================================
def build_song_vase():
    clear_scene()
    glaze_mat = make_material("ArtifactMain", (0.17, 0.45, 0.69, 1.0), roughness=0.12, metallic=0.05)

    # 梅瓶高密度轮廓点 (radius, z)，中心对称，z 从 -1.35 到 +1.38
    profile = [
        (0.01, -1.30),
        (0.42, -1.30),
        (0.45, -1.36),   # 圈足内壁
        (0.55, -1.36),   # 圈足底面
        (0.57, -1.27),   # 圈足外缘
        (0.54, -1.18),   # 足部收束
        (0.59, -0.95),
        (0.66, -0.65),
        (0.76, -0.30),
        (0.87, 0.05),
        (0.96, 0.36),
        (1.01, 0.60),    # 丰肩最高点
        (0.98, 0.78),
        (0.87, 0.94),
        (0.69, 1.07),
        (0.47, 1.15),
        (0.30, 1.20),    # 短颈
        (0.26, 1.27),
        (0.29, 1.33),
        (0.35, 1.38),    # 卷唇外沿
        (0.33, 1.42),    # 唇顶
        (0.27, 1.42),    # 口沿内转
        (0.22, 1.35),    # 瓶口内壁
        (0.21, 1.16),
        (0.16, 0.95)
    ]

    segs = 96
    bm = bmesh.new()
    rings = []

    for r_base, z in profile:
        ring = []
        for i in range(segs):
            theta = (i / segs) * math.tau
            r = r_base

            # 下腹莲瓣浮雕（z 在 -1.10 到 -0.35 之间，24 瓣柔和起棱）
            if -1.10 <= z <= -0.35 and r_base > 0.50:
                v_env = math.sin(((z + 1.10) / 0.75) * math.pi)
                petal = abs(math.cos(theta * 12.0)) ** 0.7
                r += 0.022 * v_env * petal

            # 丰肩弦纹装饰带（两道精细凸起弦纹）
            if abs(z - 0.78) < 0.025 and r_base > 0.5:
                r += 0.014
            if abs(z - 0.94) < 0.025 and r_base > 0.5:
                r += 0.013

            # 肩部仰莲瓣刻花（z 在 0.80 到 1.10）
            if 0.80 <= z <= 1.10 and r_base > 0.4:
                v_env = math.sin(((z - 0.80) / 0.30) * math.pi)
                petal = abs(math.sin(theta * 16.0)) ** 0.8
                r += 0.012 * v_env * petal

            v = bm.verts.new((math.cos(theta) * r, math.sin(theta) * r, z))
            ring.append(v)
        rings.append(ring)

    for r_idx in range(len(rings) - 1):
        r1 = rings[r_idx]
        r2 = rings[r_idx + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r1[i], r1[ni], r2[ni], r2[i]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    mesh = bpy.data.meshes.new("SongMeipingVase")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("SongMeipingVase", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(glaze_mat)
    set_smooth(obj, True)

    # 额外添加三道精细凸起弦纹环（颈部、肩部、近足部）增强器物工艺层次
    ring_specs = [
        (0.285, 0.012, 1.23),
        (0.995, 0.014, 0.70),
        (0.562, 0.013, -1.16),
    ]
    for idx, (maj_r, min_r, z_pos) in enumerate(ring_specs):
        bpy.ops.mesh.primitive_torus_add(
            major_segments=72,
            minor_segments=16,
            major_radius=maj_r,
            minor_radius=min_r,
            location=(0, 0, z_pos)
        )
        t_obj = bpy.context.active_object
        t_obj.name = f"BowstringRing_{idx}"
        t_obj.data.materials.append(glaze_mat)
        set_smooth(t_obj, True)

    export_glb(os.path.join(OUT_DIR, "song_vase.glb"))


# =========================================================================
# 2. 天然矿物晶簇（Detailed Hexagonal Mineral Crystal Cluster + Host Rock）
# =========================================================================
def create_hex_crystal(name, radius, height, tip_height, location, rotation, mat):
    bm = bmesh.new()
    sides = 6
    base_z = 0.0
    shaft_top_z = height

    # 加入 3 层横向生长阶梯（晶面横纹细节）
    z_levels = [
        (base_z, radius * 1.06),
        (shaft_top_z * 0.35, radius * 1.02),
        (shaft_top_z * 0.37, radius * 0.985),
        (shaft_top_z * 0.72, radius * 0.96),
        (shaft_top_z * 0.74, radius * 0.93),
        (shaft_top_z, radius * 0.89),
    ]

    rings = []
    for zl, rad in z_levels:
        ring = []
        for i in range(sides):
            ang = (i / sides) * math.tau
            # 轻微非对称使晶体更像天然矿物而非机械柱体
            asym = 1.0 + 0.06 * math.sin(ang * 2.0 + radius * 10.0)
            v = bm.verts.new((math.cos(ang) * rad * asym, math.sin(ang) * rad * asym, zl))
            ring.append(v)
        rings.append(ring)

    for r_i in range(len(rings) - 1):
        r1, r2 = rings[r_i], rings[r_i + 1]
        for i in range(sides):
            ni = (i + 1) % sides
            bm.faces.new((r1[i], r1[ni], r2[ni], r2[i]))

    # 底面封口
    bm.faces.new(list(reversed(rings[0])))

    # 顶面六棱锥尖端（轻微偏心斜切，呈现自然晶尖）
    tip = bm.verts.new((radius * 0.08, -radius * 0.05, shaft_top_z + tip_height))
    top_ring = rings[-1]
    for i in range(sides):
        ni = (i + 1) % sides
        bm.faces.new((top_ring[i], top_ring[ni], tip))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    # 精细棱边倒角（高光在晶棱处锐利反射）
    bmesh.ops.bevel(
        bm,
        geom=bm.edges[:],
        offset=radius * 0.055,
        segments=2,
        affect='EDGES',
        clamp_overlap=True
    )

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(location)
    obj.rotation_euler = Euler(rotation, 'XYZ')
    obj.data.materials.append(mat)
    set_smooth(obj, False)  # 硬朗晶面保持刻面质感
    return obj


def build_mineral_crystal():
    clear_scene()
    crystal_mat = make_material("ArtifactMain", (0.17, 0.45, 0.69, 1.0), roughness=0.22, metallic=0.18)
    rock_mat = make_material("RockMatrix", (0.13, 0.11, 0.10, 1.0), roughness=0.88, metallic=0.04)

    # 1. 共生母岩底座（不规则多面体岩石）
    rng = random.Random(42)
    bm_rock = bmesh.new()
    bmesh.ops.create_icosphere(bm_rock, subdivisions=3, radius=0.95)
    for v in bm_rock.verts:
        # 压扁为稳重岩座并添加自然矿物起伏
        v.co.z *= 0.42
        if v.co.z < -0.15:
            v.co.z = -0.26 + (v.co.z + 0.15) * 0.2
        noise = 0.86 + 0.28 * rng.random()
        v.co.x *= noise
        v.co.y *= noise
        v.co.z += (rng.random() - 0.5) * 0.12
    bmesh.ops.recalc_face_normals(bm_rock, faces=bm_rock.faces)
    rock_mesh = bpy.data.meshes.new("HostRockMatrix")
    bm_rock.to_mesh(rock_mesh)
    bm_rock.free()

    rock_obj = bpy.data.objects.new("HostRockMatrix", rock_mesh)
    bpy.context.collection.objects.link(rock_obj)
    rock_obj.location = Vector((0, 0, -0.96))
    rock_obj.data.materials.append(rock_mat)
    set_smooth(rock_obj, False)

    # 2. 14 根主次分明、错落放射的六棱晶柱
    crystals = [
        # (radius, height, tip, (x, y, z), (rx, ry, rz))
        (0.32, 1.85, 0.48, (0.00, 0.00, -1.02), (0.05, -0.04, 0.2)),
        (0.24, 1.48, 0.38, (0.34, 0.18, -1.04), (-0.18, 0.28, 0.8)),
        (0.23, 1.38, 0.36, (-0.36, 0.12, -1.04), (-0.12, -0.32, 1.4)),
        (0.21, 1.24, 0.33, (0.08, -0.36, -1.04), (0.30, 0.12, 2.1)),
        (0.20, 1.15, 0.30, (-0.24, -0.32, -1.04), (0.28, -0.24, 0.5)),
        (0.18, 1.05, 0.28, (0.22, 0.38, -1.04), (-0.34, 0.16, 1.9)),
        (0.17, 0.92, 0.25, (-0.14, 0.42, -1.05), (-0.38, -0.14, 2.6)),
        (0.16, 0.84, 0.22, (0.54, -0.12, -1.05), (0.12, 0.52, 0.3)),
        (0.15, 0.78, 0.22, (-0.54, -0.10, -1.05), (0.08, -0.50, 1.1)),
        (0.13, 0.66, 0.19, (0.42, -0.38, -1.06), (0.42, 0.38, 2.3)),
        (0.13, 0.62, 0.18, (-0.42, 0.36, -1.06), (-0.42, -0.35, 0.7)),
        (0.11, 0.52, 0.16, (0.14, 0.58, -1.06), (-0.58, 0.10, 1.6)),
        (0.11, 0.48, 0.15, (-0.08, -0.58, -1.06), (0.58, -0.08, 2.9)),
        (0.10, 0.44, 0.14, (0.58, 0.26, -1.06), (-0.28, 0.62, 0.9)),
    ]

    for idx, (r, h, tip, loc, rot) in enumerate(crystals):
        create_hex_crystal(f"Crystal_{idx}", r, h, tip, loc, rot, crystal_mat)

    export_glb(os.path.join(OUT_DIR, "mineral_crystal.glb"))


# =========================================================================
# 3. 汉代谷纹玉璧（Han Dynasty Grain-Pattern Jade Bi Disc）
# =========================================================================
def build_han_jade_bi():
    clear_scene()
    jade_mat = make_material("ArtifactMain", (0.17, 0.45, 0.69, 1.0), roughness=0.18, metallic=0.04)

    # 玉璧竖直放置（法线朝向 Y 轴，在 Three.js 中面向镜头）
    # 先用高分辨率断面旋转生成带内外凸廓与凹槽纹饰带的玉璧主体
    # 断面坐标 (radius_xy, depth_y)
    half_t = 0.095
    rim_t = 0.125
    cross_profile = [
        (0.36, -rim_t),     # 内孔边缘（前）
        (0.45, -rim_t),     # 内廓顶面
        (0.47, -half_t),    # 内廓斜坡
        (0.75, -half_t),    # 中间弦纹槽前
        (0.77, -half_t - 0.012),
        (0.79, -half_t),
        (1.04, -half_t),    # 外廓内坡
        (1.06, -rim_t),     # 外廓顶面
        (1.16, -rim_t),     # 外缘斜角
        (1.20, -0.045),
        (1.20, 0.045),
        (1.16, rim_t),      # 背面外廓
        (1.06, rim_t),
        (1.04, half_t),
        (0.79, half_t),
        (0.77, half_t + 0.012),
        (0.75, half_t),
        (0.47, half_t),
        (0.45, rim_t),      # 背面内廓
        (0.36, rim_t),
        (0.33, 0.045),      # 中心“好”孔壁
        (0.33, -0.045),
    ]

    segs = 96
    bm = bmesh.new()
    rings = []
    for rad, depth_y in cross_profile:
        ring = []
        for i in range(segs):
            theta = (i / segs) * math.tau
            # 竖立于 X-Z 平面，厚度沿 Y 轴
            x = math.cos(theta) * rad
            z = math.sin(theta) * rad
            ring.append(bm.verts.new((x, depth_y, z)))
        rings.append(ring)

    n_rings = len(rings)
    for r_i in range(n_rings):
        r1 = rings[r_i]
        r2 = rings[(r_i + 1) % n_rings]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((r1[i], r1[ni], r2[ni], r2[i]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("HanJadeBiBody")
    bm.to_mesh(mesh)
    bm.free()

    body = bpy.data.objects.new("HanJadeBiBody", mesh)
    bpy.context.collection.objects.link(body)
    body.data.materials.append(jade_mat)
    set_smooth(body, True)

    # 双面雕刻谷纹乳丁（内环 18 颗 + 外环 30 颗，前后共 96 颗浮雕谷纹）
    boss_rings = [
        (0.61, 18, 0.042, 0.032),
        (0.91, 30, 0.045, 0.034),
    ]

    bm_boss = bmesh.new()
    for ring_r, count, b_rad, b_height in boss_rings:
        for side in (-1.0, 1.0):
            for i in range(count):
                ang = (i / count) * math.tau + (0.15 if ring_r > 0.7 else 0.0)
                cx = math.cos(ang) * ring_r
                cz = math.sin(ang) * ring_r
                cy = side * half_t

                # 创建半球形浮雕乳丁
                ret = bmesh.ops.create_uvsphere(bm_boss, u_segments=12, v_segments=8, radius=b_rad)
                for v in ret["verts"]:
                    # 压扁为玉雕浅浮雕凸起
                    v.co.y *= (b_height / b_rad)
                    v.co += Vector((cx, cy, cz))

    bmesh.ops.recalc_face_normals(bm_boss, faces=bm_boss.faces)
    boss_mesh = bpy.data.meshes.new("HanJadeGrainBosses")
    bm_boss.to_mesh(boss_mesh)
    bm_boss.free()

    boss_obj = bpy.data.objects.new("HanJadeGrainBosses", boss_mesh)
    bpy.context.collection.objects.link(boss_obj)
    boss_obj.data.materials.append(jade_mat)
    set_smooth(boss_obj, True)

    export_glb(os.path.join(OUT_DIR, "han_jade_bi.glb"))


if __name__ == "__main__":
    build_song_vase()
    build_mineral_crystal()
    build_han_jade_bi()
    print("[ALL DONE] 3 Blender GLB artifacts generated successfully.")
