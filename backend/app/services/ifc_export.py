"""Extended IFC4 BIM Export Service (v3.0 — ISO-10303-21 STEP).

Exports valid IFC4 spatial hierarchy:
IfcProject -> IfcSite -> IfcBuilding -> IfcBuildingStorey
containing:
- IfcColumn (primary & inner columns at exact frame grid coordinates)
- IfcBeam (longitudinal eave tie beams)
- IfcWall (4 perimeter sandwich-panel walls)
- IfcSlab (base floor slab)
- IfcPropertySet (STEELFORM_Metadata with element marks & profiles)
"""

from datetime import UTC, datetime

from app.schemas.building import BuildingCalculationResult, BuildingConfiguration


class _StepBuilder:
    def __init__(self) -> None:
        self._id = 0
        self.lines: list[str] = []

    def add(self, entity: str) -> str:
        self._id += 1
        ref = f"#{self._id}"
        self.lines.append(f"{ref}={entity};")
        return ref


def export_ifc4(config: BuildingConfiguration, result: BuildingCalculationResult) -> bytes:
    sb = _StepBuilder()
    now_iso = datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:%S")
    proj_name = config.project_name.replace("'", "")

    # Units & geometric context
    si_len = sb.add("IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)")
    si_area = sb.add("IFCSIUNIT(*,.AREAUNIT.,$,.SQUARE_METRE.)")
    si_vol = sb.add("IFCSIUNIT(*,.VOLUMEUNIT.,$,.CUBIC_METRE.)")
    si_mass = sb.add("IFCSIUNIT(*,.MASSUNIT.,$,.GRAM.)")
    units = sb.add(f"IFCUNITASSIGNMENT(({si_len},{si_area},{si_vol},{si_mass}))")

    origin = sb.add("IFCCARTESIANPOINT((0.,0.,0.))")
    dir_z = sb.add("IFCDIRECTION((0.,0.,1.))")
    dir_x = sb.add("IFCDIRECTION((1.,0.,0.))")
    world_axis = sb.add(f"IFCAXIS2PLACEMENT3D({origin},{dir_z},{dir_x})")
    ctx = sb.add(f"IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,{world_axis},$)")
    body_ctx = sb.add(f"IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,{ctx},$,.MODEL_VIEW.,$)")

    # Spatial hierarchy
    person = sb.add("IFCPERSON($,'STEELFORM','Engineer',$,$,$,$,$)")
    org = sb.add("IFCORGANIZATION($,'STEELFORM 3D',$,$,$)")
    p_org = sb.add(f"IFCPERSONANDORGANIZATION({person},{org},$)")
    app_ent = sb.add(f"IFCAPPLICATION({org},'3.0','STEELFORM 3D','STEELFORM3D')")
    owner = sb.add(f"IFCOWNERHISTORY({p_org},{app_ent},$,.ADDED.,$,$,$,0)")

    project = sb.add(f"IFCPROJECT('0SF3D00000000000000001',{owner},'{proj_name}',$,$,$,$,({ctx}),{units})")
    site_pl = sb.add(f"IFCLOCALPLACEMENT($,{world_axis})")
    site = sb.add(f"IFCSITE('0SF3D00000000000000002',{owner},'Site',$,$,{site_pl},$,$,.ELEMENT.,$,$,$,$,$)")
    bld_pl = sb.add(f"IFCLOCALPLACEMENT({site_pl},{world_axis})")
    building = sb.add(f"IFCBUILDING('0SF3D00000000000000003',{owner},'{proj_name}',$,$,{bld_pl},$,$,.ELEMENT.,$,$,$)")
    st_pl = sb.add(f"IFCLOCALPLACEMENT({bld_pl},{world_axis})")
    storey = sb.add(f"IFCBUILDINGSTOREY('0SF3D00000000000000004',{owner},'Level 0.000',$,$,{st_pl},$,$,.ELEMENT.,0.)")

    sb.add(f"IFCRELAGGREGATES('0SF3D00000000000000005',{owner},$,$,{project},({site}))")
    sb.add(f"IFCRELAGGREGATES('0SF3D00000000000000006',{owner},$,$,{site},({building}))")
    sb.add(f"IFCRELAGGREGATES('0SF3D00000000000000007',{owner},$,$,{building},({storey}))")

    contained_elements: list[str] = []
    elem_counter = 10
    g = config.geometry
    hw = g.width_m / 2.0
    hl = g.length_m / 2.0
    wall_t = max(0.08, config.panels.wall.thickness_mm / 1000.0)

    def _box(x: float, y: float, z: float, sx: float, sy: float, sz: float) -> tuple[str, str]:
        pt = sb.add(f"IFCCARTESIANPOINT(({x:.3f},{y:.3f},{z:.3f}))")
        ax = sb.add(f"IFCAXIS2PLACEMENT3D({pt},{dir_z},{dir_x})")
        pl = sb.add(f"IFCLOCALPLACEMENT({st_pl},{ax})")
        prof = sb.add(f"IFCRECTANGLEPROFILEDEF(.AREA.,'Rect',$,{sx:.3f},{sy:.3f})")
        solid = sb.add(f"IFCEXTRUDEDAREASOLID({prof},{world_axis},{dir_z},{sz:.3f})")
        shape = sb.add(f"IFCSHAPEREPRESENTATION({body_ctx},'Body','SweptSolid',({solid}))")
        prod_shape = sb.add(f"IFCPRODUCTDEFINITIONSHAPE($,$,({shape}))")
        return pl, prod_shape

    # Columns (IfcColumn)
    for fi, z in enumerate(result.layout.frame_z_positions):
        for ci, x in enumerate(result.layout.column_x_positions):
            elem_counter += 1
            gid = f"0SF3DCOL{elem_counter:014d}"[:22]
            pl, ps = _box(x, z, 0.0, 0.24, 0.24, g.eave_height_m)
            col = sb.add(
                f"IFCCOLUMN('{gid}',{owner},'COL-{fi + 1}-{ci + 1}','{config.structural.column_profile}',$,{pl},{ps},'COL-{fi + 1}-{ci + 1}',.COLUMN.)"
            )
            contained_elements.append(col)

    # Eave longitudinal beams (IfcBeam)
    for side_name, bx in (("L", -hw), ("R", hw)):
        elem_counter += 1
        gid = f"0SF3DBM{elem_counter:015d}"[:22]
        pl, ps = _box(bx, 0.0, g.eave_height_m, 0.16, g.length_m, 0.22)
        beam = sb.add(
            f"IFCBEAM('{gid}',{owner},'EAVE-{side_name}','{config.structural.purlin_profile}',$,{pl},{ps},'EAVE-{side_name}',.BEAM.)"
        )
        contained_elements.append(beam)

    # Perimeter Walls (IfcWall)
    wall_defs = [
        ("WALL-L", -hw - 0.15, 0.0, wall_t, g.length_m),
        ("WALL-R", hw + 0.15, 0.0, wall_t, g.length_m),
        ("WALL-F", 0.0, hl + 0.15, g.width_m, wall_t),
        ("WALL-B", 0.0, -hl - 0.15, g.width_m, wall_t),
    ]
    for wname, wx, wy, wsx, wsy in wall_defs:
        elem_counter += 1
        gid = f"0SF3DWL{elem_counter:015d}"[:22]
        pl, ps = _box(wx, wy, 0.0, wsx, wsy, g.eave_height_m)
        wall = sb.add(
            f"IFCWALL('{gid}',{owner},'{wname}','Sandwich {config.panels.wall.insulation_type} {config.panels.wall.thickness_mm}mm',$,{pl},{ps},'{wname}',.STANDARD.)"
        )
        contained_elements.append(wall)

    # Base slab (IfcSlab)
    elem_counter += 1
    slab_gid = f"0SF3DSLAB{elem_counter:013d}"[:22]
    pl, ps = _box(0.0, 0.0, -0.15, g.width_m, g.length_m, 0.15)
    slab = sb.add(
        f"IFCSLAB('{slab_gid}',{owner},'FloorSlab','Concrete Base',$,{pl},{ps},'SLAB-01',.FLOOR.)"
    )
    contained_elements.append(slab)

    # Project-level PropertySet (metadata)
    p_mass = sb.add(f"IFCPROPERTYSINGLEVALUE('SteelMassTons',$,IFCREAL({result.steel.total_steel_mass_tons:.3f}),$)")
    p_prof = sb.add(f"IFCPROPERTYSINGLEVALUE('ColumnProfile',$,IFCLABEL('{config.structural.column_profile}'),$)")
    pset = sb.add(f"IFCPROPERTYSET('0SF3DPSET0000000000001',{owner},'STEELFORM_Structural',$,({p_mass},{p_prof}))")
    sb.add(f"IFCRELDEFINESBYPROPERTIES('0SF3DREL00000000000001',{owner},$,$,({building}),{pset})")

    if contained_elements:
        refs = ",".join(contained_elements)
        sb.add(f"IFCRELCONTAINEDINSPATIALSTRUCTURE('0SF3D00000000000000999',{owner},'BuildingStoreyContainer',$,({refs}),{storey})")

    header = [
        "ISO-10303-21;",
        "HEADER;",
        "FILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');",
        f"FILE_NAME('{proj_name}.ifc','{now_iso}',('STEELFORM 3D'),('STEELFORM 3D'),'STEELFORM IFC4 Exporter','STEELFORM 3D v3.0','');",
        "FILE_SCHEMA(('IFC4'));",
        "ENDSEC;",
        "DATA;",
        *sb.lines,
        "ENDSEC;",
        "END-ISO-10303-21;",
    ]
    return ("\n".join(header) + "\n").encode("utf-8")
