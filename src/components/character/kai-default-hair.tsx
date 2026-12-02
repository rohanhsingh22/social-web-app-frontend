import { BufferGeometry, Float32BufferAttribute } from "three";

// The bundled Kai GLB has no hair mesh. Shape a short, swept cut to its
// grounded head coordinates, with the hairline tapering into the scalp.
function buildKaiHairGeometry() {
  const sides = 80;
  const rows = 24;
  const positions = [0, 1.839, 0.028];
  const colors = [0.9, 0.9, 0.9];
  const indices: number[] = [];

  for (let row = 1; row <= rows; row += 1) {
    const distance = row / rows;
    const taper = Math.max(0, (distance - 0.88) / 0.12) ** 2;
    const ring = 1 + (row - 1) * sides;

    for (let side = 0; side < sides; side += 1) {
      const angle = (side / sides) * Math.PI * 2;
      const front = (Math.cos(angle) + 1) / 2;
      const temple = Math.exp(
        -((Math.abs(Math.sin(angle / 2)) - 0.47) ** 2) / 0.016,
      );
      const sweep = angle + 0.68 * distance;
      const strand = Math.cos(sweep * 19 + 3 * distance);
      const hairline =
        0.04 * Math.sin(angle) * front ** 3 + 0.005 * Math.cos(7 * sweep);
      const edge = 1.78 - 0.66 * front - 0.13 * temple + hairline;
      const arc = distance * edge;
      const radial = Math.sin(arc);
      const lift = Math.max(0, Math.cos(angle - 0.42)) ** 3;
      const ridge =
        radial *
        (1 - taper) *
        (0.0013 * strand + 0.016 * lift * (1 - distance));

      positions.push(
        Math.sin(angle) * radial * (0.096 + ridge - 0.02 * taper),
        1.724 + 0.115 * Math.cos(arc) + ridge,
        0.028 +
          Math.cos(angle) *
            radial *
            (0.106 + 0.011 * front + ridge - 0.011 * taper),
      );
      const tone = 0.81 + 0.1 * strand + 0.06 * lift;
      colors.push(tone, tone, tone);

      const next = (side + 1) % sides;
      if (row === 1) {
        indices.push(0, ring + side, ring + next);
      } else {
        const previousRing = ring - sides;
        indices.push(
          previousRing + side,
          ring + side,
          previousRing + next,
          previousRing + next,
          ring + side,
          ring + next,
        );
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const kaiHairGeometry = buildKaiHairGeometry();

export function KaiDefaultHair({
  color,
  opacity,
}: {
  color: string;
  opacity: number;
}) {
  return (
    <mesh castShadow receiveShadow>
      <primitive object={kaiHairGeometry} attach="geometry" />
      <meshStandardMaterial
        color={color}
        vertexColors
        roughness={0.72}
        opacity={opacity}
        transparent={opacity < 1}
      />
    </mesh>
  );
}
