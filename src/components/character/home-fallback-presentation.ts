import {
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
  type Object3D,
} from "three";

// These accessories belong to the bundled demo models. Wardrobe items mount separately.
const DEMO_ACCESSORIES = new Set([
  "Wolf3D_Facewear",
  "Wolf3D_Headwear",
  "Wolf3D_Glasses",
]);
const WORLD_Z = new Vector3(0, 0, 1);

export function styleHomeFallback(root: Object3D) {
  for (const [name, angle] of [
    ["LeftArm", -0.28],
    ["RightArm", 0.28],
  ] as const) {
    const arm = root.getObjectByName(name);
    if (!arm?.parent) continue;
    const parentSpaceZ = WORLD_Z.clone().applyQuaternion(
      arm.parent.getWorldQuaternion(new Quaternion()).invert(),
    );
    arm.quaternion.premultiply(
      new Quaternion().setFromAxisAngle(parentSpaceZ, angle),
    );
  }

  root.traverse((object) => {
    if (DEMO_ACCESSORIES.has(object.name)) {
      object.visible = false;
    }
    if (
      !(object instanceof Mesh) ||
      !object.name.startsWith("Wolf3D_Outfit") ||
      !(object.material instanceof MeshStandardMaterial)
    ) {
      return;
    }
    const original = object.material;
    const fabric = original.userData.hirotoliOwned
      ? original
      : original.clone();
    fabric.userData.hirotoliOwned = true;
    fabric.metalness = 0.03;
    fabric.metalnessMap = null;
    fabric.roughness = Math.max(0.78, fabric.roughness);
    object.material = fabric;
  });
}
