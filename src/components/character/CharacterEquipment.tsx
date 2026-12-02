import type { ReactNode } from "react";
import {
  CatmullRomCurve3,
  Path,
  QuadraticBezierCurve3,
  Shape,
  Vector3,
} from "three";
import type { CharacterLoadout } from "./character-types";
import { ITEM_MAP } from "./character-item-manifest";
import { placementForAttachment } from "./character-equipment-slots";

const BILL = new Shape();
BILL.moveTo(-0.083, 0.047);
BILL.bezierCurveTo(-0.104, 0.09, -0.075, 0.155, -0.04, 0.171);
BILL.quadraticCurveTo(0, 0.188, 0.04, 0.171);
BILL.bezierCurveTo(0.075, 0.155, 0.104, 0.09, 0.083, 0.047);
BILL.quadraticCurveTo(0, 0.079, -0.083, 0.047);

const BILL_DEPTH = {
  depth: 0.003,
  bevelEnabled: true,
  bevelSegments: 2,
  bevelSize: 0.0014,
  bevelThickness: 0.0014,
  curveSegments: 12,
};

function Cap({ characterId }: { characterId: string }) {
  const kai = characterId === "character-02";
  const [width, height, depth] = kai
    ? [0.09, 0.08, 0.107]
    : [0.114, 0.09, 0.134];
  return (
    <group>
      <mesh castShadow scale={[width, height, depth]}>
        <sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#414b55" roughness={0.92} />
      </mesh>
      <mesh position={[0, -0.003, 0]} scale={[width, 1, depth]}>
        <cylinderGeometry args={[1, 0.987, 0.009, 32, 1, true]} />
        <meshStandardMaterial color="#343d46" roughness={0.97} />
      </mesh>
      <mesh
        castShadow
        rotation={[Math.PI / 2 + 0.085, 0, 0]}
        scale={kai ? [0.85, 0.91, 1] : [1, 1, 1]}
      >
        <extrudeGeometry args={[BILL, BILL_DEPTH]} />
        <meshStandardMaterial color="#38414a" roughness={0.9} />
      </mesh>
      <mesh position={[0, height, 0]} scale={[0.006, 0.0025, 0.006]}>
        <sphereGeometry args={[1, 10, 6]} />
        <meshStandardMaterial color="#343d46" roughness={0.95} />
      </mesh>
    </group>
  );
}

function roundedLens(
  path: Path,
  width: number,
  height: number,
  radius: number,
  direction = 1,
) {
  const x = width / 2;
  const y = height / 2;
  path.moveTo(direction * (-x + radius), y);
  path.lineTo(direction * (x - radius), y);
  path.quadraticCurveTo(direction * x, y, direction * x, y - radius);
  path.lineTo(direction * x, -y + radius);
  path.quadraticCurveTo(direction * x, -y, direction * (x - radius), -y);
  path.lineTo(direction * (-x + radius), -y);
  path.quadraticCurveTo(direction * -x, -y, direction * -x, -y + radius);
  path.lineTo(direction * -x, y - radius);
  path.quadraticCurveTo(direction * -x, y, direction * (-x + radius), y);
}

const RIM = new Shape();
roundedLens(RIM, 0.06, 0.037, 0.013);
const LENS_OPENING = new Path();
roundedLens(LENS_OPENING, 0.055, 0.032, 0.01, -1);
RIM.holes.push(LENS_OPENING);

const RIM_DEPTH = {
  depth: 0.0024,
  bevelEnabled: true,
  bevelSegments: 1,
  bevelSize: 0.00045,
  bevelThickness: 0.00045,
  curveSegments: 8,
};
const BRIDGE = new QuadraticBezierCurve3(
  new Vector3(-0.01, 0.004, 0.005),
  new Vector3(0, 0.013, 0.008),
  new Vector3(0.01, 0.004, 0.005),
);
const TEMPLES = [-1, 1].map((side) => ({
  side,
  curve: new CatmullRomCurve3([
    new Vector3(side * 0.069, 0.008, -0.005),
    new Vector3(side * 0.083, 0.008, -0.032),
    new Vector3(side * 0.09, 0.004, -0.095),
    new Vector3(side * 0.085, -0.012, -0.107),
  ]),
}));
const FRAME_MATERIAL = { color: "#342f2b", roughness: 0.56, metalness: 0.18 };

function Glasses() {
  return (
    <group>
      {TEMPLES.map(({ side, curve }) => (
        <group key={side}>
          <mesh position={[side * 0.039, 0, 0]} rotation={[0, side * 0.14, 0]}>
            <extrudeGeometry args={[RIM, RIM_DEPTH]} />
            <meshStandardMaterial {...FRAME_MATERIAL} />
          </mesh>
          <mesh>
            <tubeGeometry args={[curve, 12, 0.0019, 6, false]} />
            <meshStandardMaterial {...FRAME_MATERIAL} />
          </mesh>
        </group>
      ))}
      <mesh>
        <tubeGeometry args={[BRIDGE, 10, 0.0018, 6, false]} />
        <meshStandardMaterial {...FRAME_MATERIAL} />
      </mesh>
    </group>
  );
}

// Launch procedural visuals keyed by item ID. Real equipment GLBs resolve
// through the same slot switch later (placement comes from the manifest
// attachment descriptor) — no Home or renderer changes needed.
const PROCEDURAL: Record<
  string,
  (props: { characterId: string }) => ReactNode
> = {
  "headwear-base-cap-01": Cap,
  "eyewear-base-glasses-01": Glasses,
};

// Equipment layer (spec §7): attachment behavior lives here. Every equipped
// item resolves through the item manifest: unknown IDs render nothing (they
// were already dropped with warnings by validateLoadoutItems), socket/bone
// items mount at their resolved placement, skinned items follow the body.
export function CharacterEquipment({ loadout }: { loadout: CharacterLoadout }) {
  const fields = [
    loadout.skinId,
    loadout.hairId,
    loadout.outfitTopId,
    loadout.outfitBottomId,
    loadout.fullOutfitId,
    loadout.headwearId,
    loadout.eyewearId,
    loadout.facewearId,
    loadout.footwearId,
    ...loadout.accessoryIds,
  ];
  return (
    <group>
      {fields.map((itemId) => {
        if (!itemId) {
          return null;
        }
        const item = ITEM_MAP.get(itemId);
        if (!item) {
          return null;
        }
        const Visual = PROCEDURAL[item.id];
        if (!Visual) {
          return null;
        }
        const characterId = loadout.characterId;
        const placement = placementForAttachment(item.attachment, characterId);
        if (placement.kind === "body") {
          return <Visual key={item.id} characterId={characterId} />;
        }
        return (
          <group key={item.id} position={placement.position}>
            <Visual characterId={characterId} />
          </group>
        );
      })}
    </group>
  );
}
