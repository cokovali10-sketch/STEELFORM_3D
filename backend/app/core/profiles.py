"""Steel profile catalog (geometric properties stored separately from design parameters).

Sources: Standard EN 10365 / EN 10219 / EN 10056 reference nominal values.
NOTE: Values are provided for preliminary mass and surface area estimation only.
Final member verification requires official rolling-mill tables and structural design per applicable codes.
"""
from dataclasses import asdict, dataclass
from typing import Literal

ProfileFamily = Literal["IPE", "HEA", "HEB", "RHS", "SHS", "ANGLE", "CHANNEL", "PIPE"]


@dataclass(frozen=True)
class SteelProfile:
    code: str
    family: ProfileFamily
    name: str
    height_mm: float
    width_mm: float
    thickness_mm: float
    area_cm2: float
    mass_kg_per_m: float
    perimeter_m: float  # External painting/surface perimeter per meter of length


PROFILES: list[SteelProfile] = [
    # IPE (European I-beams)
    SteelProfile("IPE160", "IPE", "Двутавр IPE 160", 160, 82, 5.0, 20.1, 15.8, 0.623),
    SteelProfile("IPE200", "IPE", "Двутавр IPE 200", 200, 100, 5.6, 28.5, 22.4, 0.768),
    SteelProfile("IPE240", "IPE", "Двутавр IPE 240", 240, 120, 6.2, 39.1, 30.7, 0.922),
    SteelProfile("IPE300", "IPE", "Двутавр IPE 300", 300, 150, 7.1, 53.8, 42.2, 1.16),
    SteelProfile("IPE360", "IPE", "Двутавр IPE 360", 360, 170, 8.0, 72.7, 57.1, 1.35),
    SteelProfile("IPE400", "IPE", "Двутавр IPE 400", 400, 180, 8.6, 84.5, 66.3, 1.47),
    # HEA (Wide flange light)
    SteelProfile("HEA160", "HEA", "Двутавр HEA 160", 152, 160, 6.0, 38.8, 30.4, 0.906),
    SteelProfile("HEA200", "HEA", "Двутавр HEA 200", 190, 200, 6.5, 53.8, 42.3, 1.14),
    SteelProfile("HEA240", "HEA", "Двутавр HEA 240", 230, 240, 7.5, 76.8, 60.3, 1.37),
    SteelProfile("HEA300", "HEA", "Двутавр HEA 300", 290, 300, 8.5, 112.5, 88.3, 1.72),
    # HEB (Wide flange standard)
    SteelProfile("HEB160", "HEB", "Двутавр HEB 160", 160, 160, 8.0, 54.3, 42.6, 0.918),
    SteelProfile("HEB200", "HEB", "Двутавр HEB 200", 200, 200, 9.0, 78.1, 61.3, 1.15),
    SteelProfile("HEB240", "HEB", "Двутавр HEB 240", 240, 240, 10.0, 106.0, 83.2, 1.38),
    SteelProfile("HEB300", "HEB", "Двутавр HEB 300", 300, 300, 11.0, 149.1, 117.0, 1.73),
    # RHS (Rectangular hollow sections)
    SteelProfile("RHS120x60x4", "RHS", "Труба проф. RHS 120×60×4", 120, 60, 4.0, 13.5, 10.6, 0.346),
    SteelProfile("RHS160x80x5", "RHS", "Труба проф. RHS 160×80×5", 160, 80, 5.0, 22.6, 17.7, 0.463),
    SteelProfile("RHS200x100x6", "RHS", "Труба проф. RHS 200×100×6", 200, 100, 6.0, 33.9, 26.6, 0.579),
    # SHS (Square hollow sections)
    SteelProfile("SHS80x80x4", "SHS", "Труба кв. SHS 80×80×4", 80, 80, 4.0, 11.9, 9.3, 0.306),
    SteelProfile("SHS100x100x5", "SHS", "Труба кв. SHS 100×100×5", 100, 100, 5.0, 18.6, 14.6, 0.383),
    SteelProfile("SHS120x120x6", "SHS", "Труба кв. SHS 120×120×6", 120, 120, 6.0, 26.7, 21.0, 0.459),
    SteelProfile("SHS160x160x6", "SHS", "Труба кв. SHS 160×160×6", 160, 160, 6.0, 36.3, 28.5, 0.619),
    # Angles (L)
    SteelProfile("L50x50x5", "ANGLE", "Уголок L 50×50×5", 50, 50, 5.0, 4.8, 3.77, 0.197),
    SteelProfile("L63x63x6", "ANGLE", "Уголок L 63×63×6", 63, 63, 6.0, 7.28, 5.72, 0.249),
    SteelProfile("L75x75x6", "ANGLE", "Уголок L 75×75×6", 75, 75, 6.0, 8.73, 6.85, 0.296),
    # Channels (UPE)
    SteelProfile("UPE120", "CHANNEL", "Швеллер UPE 120", 120, 60, 5.0, 15.4, 12.1, 0.464),
    SteelProfile("UPE160", "CHANNEL", "Швеллер UPE 160", 160, 70, 5.5, 21.7, 17.0, 0.584),
    SteelProfile("UPE200", "CHANNEL", "Швеллер UPE 200", 200, 80, 6.0, 29.0, 22.8, 0.704),
    # Circular pipes (CHS)
    SteelProfile("CHS60.3x3.2", "PIPE", "Труба кругл. Ø60.3×3.2", 60.3, 60.3, 3.2, 5.74, 4.51, 0.189),
    SteelProfile("CHS88.9x4", "PIPE", "Труба кругл. Ø88.9×4", 88.9, 88.9, 4.0, 10.7, 8.38, 0.279),
    SteelProfile("CHS114.3x5", "PIPE", "Труба кругл. Ø114.3×5", 114.3, 114.3, 5.0, 17.2, 13.5, 0.359),
]

PROFILE_MAP: dict[str, SteelProfile] = {p.code: p for p in PROFILES}


def get_profile(code: str, fallback: str = "HEA240") -> SteelProfile:
    if code in PROFILE_MAP:
        return PROFILE_MAP[code]
    return PROFILE_MAP[fallback]


def list_profiles_dict() -> list[dict]:
    return [asdict(p) for p in PROFILES]
