import { describe, expect, it } from "vitest";
import {
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import { applyCharacterMaterials } from "./character-materials";
import { styleHomeFallback } from "./home-fallback-presentation";

function meshWith(meshName: string, materialName: string, color: string): Mesh {
  const mesh = new Mesh(
    new SphereGeometry(1),
    new MeshStandardMaterial({ name: materialName, color }),
  );
  mesh.name = meshName;
  return mesh;
}

describe("applyCharacterMaterials", () => {
  it("maps known Wolf3D material names first", () => {
    const root = new Group();
    root.add(
      meshWith("anything", "Wolf3D_Skin", "#ffffff"),
      meshWith("anything", "Wolf3D_Hair", "#ffffff"),
      meshWith("anything", "Wolf3D_Outfit_Top", "#ffffff"),
      meshWith("anything", "Wolf3D_Outfit_Bottom", "#ffffff"),
    );

    applyCharacterMaterials(root, {
      gender: "female",
      skinColor: "#111111",
      hairColor: "#222222",
      outfitColor: "#333333",
    });

    const colors = root.children.map((child) =>
      ((child as Mesh).material as MeshStandardMaterial).color.getHexString(),
    );
    expect(colors).toEqual(["111111", "222222", "333333", "333333"]);
  });

  it("falls back to mesh names and never mutates shared materials", () => {
    const shared = new MeshStandardMaterial({ color: "#ffffff" });
    const mesh = new Mesh(new SphereGeometry(1), shared);
    mesh.name = "Shirt_Mesh";
    const root = new Group();
    root.add(mesh);

    const mystery = meshWith("mystery_part", "MysteryMat", "#abcdef");
    root.add(mystery);

    applyCharacterMaterials(root, {
      gender: "male",
      skinColor: "#111111",
      hairColor: "#222222",
      outfitColor: "#444444",
    });

    // Instance owns its tinted clone; the cached original is untouched.
    expect(mesh.material).not.toBe(shared);
    expect(shared.color.getHexString()).toBe("ffffff");
    expect((mesh.material as MeshStandardMaterial).color.getHexString()).toBe(
      "444444",
    );
    // Unknown materials pass through.
    expect(
      (mystery.material as MeshStandardMaterial).color.getHexString(),
    ).toBe("abcdef");
  });
});

it("relaxes Home demo arms and only alters instance-owned outfit materials", () => {
  const scene = new Group();
  const arm = new Group();
  arm.name = "LeftArm";
  const helmet = meshWith("Wolf3D_Headwear", "Headwear", "#333333");
  const jacket = meshWith("Wolf3D_Outfit_Top", "Outfit", "#ffffff");
  const original = jacket.material as MeshStandardMaterial;
  original.metalness = 0.9;
  scene.add(arm, helmet, jacket);

  styleHomeFallback(scene);

  expect(new Vector3(1, 0, 0).applyQuaternion(arm.quaternion).y).toBeLessThan(
    0,
  );
  expect(helmet.visible).toBe(false);
  expect(jacket.material).not.toBe(original);
  expect((jacket.material as MeshStandardMaterial).metalness).toBeLessThan(0.1);
  expect(original.metalness).toBe(0.9);
});
