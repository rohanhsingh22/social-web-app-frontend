import { useMemo } from "react";
import {
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  Shape,
  SRGBColorSpace,
} from "three";
import { hangarLighting, type HomeDisplayPreferences } from "./home-display-preferences";

const steel = "#253332";
const beam = "#495550";
const floorRotation: [number, number, number] = [-Math.PI / 2, 0, 0];

function makeDeckTexture() {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const index = (row * size + column) * 4;
      const grain = ((column * 73) ^ (row * 151) ^ (column * row * 11)) & 31;
      const shade = column === 0 || row === 0 ? 172 : 219 + grain;
      pixels.set([shade, shade, shade, 255], index);
    }
  }
  const texture = new DataTexture(pixels, size, size);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(6, 8);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const deckTexture = makeDeckTexture();

const skyline = [
  { depth: -40, peaks: [-0.2, 2, 2.7, 1, 1.8, 0.3, 2.2, 3.2, 1.5, 2.4, 0] },
  { depth: -30, peaks: [1.5, 2.9, 1.1, 1.4, 0, 0.2, 0.7, 2.3, 1.5, 2.7, 0.8] },
  { depth: -21, peaks: [1.7, 1.1, 0.9, 0.2, 0.1, -0.05, 0.1, 0.5, 1.1, 0.6, 1.3] },
].map(({ depth, peaks }) => {
  const shape = new Shape();
  shape.moveTo(-30, -2);
  shape.lineTo(30, -2);
  peaks.forEach((height, index) => shape.lineTo(30 - index * 6, height));
  shape.closePath();
  return { depth, shape };
});

const skyVertex = `
  varying vec2 skyUv;
  void main() {
    skyUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const skyFragment = `
  varying vec2 skyUv;
  uniform vec3 horizon;
  uniform vec3 zenith;
  uniform vec3 disc;
  uniform float discHeight;
  uniform float halo;
  void main() {
    vec3 sky = mix(horizon, zenith, smoothstep(0.09, 0.66, skyUv.y));
    float sun = length((skyUv - vec2(0.555, discHeight)) * vec2(2.67, 1.0));
    sky = mix(sky, disc, halo * (1.0 - smoothstep(0.016, 0.14, sun)));
    sky = mix(sky, disc, 1.0 - smoothstep(0.018, 0.022, sun));
    gl_FragColor = vec4(sky, 1.0);
    #include <colorspace_fragment>
  }
`;

function Cargo({ x, z, height }: { x: number; z: number; height: number }) {
  return (
    <group position={[x, 0, z]} rotation={[0, x < 0 ? 0.22 : -0.22, 0]}>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.12, height, 0.83]} />
        <meshStandardMaterial color="#656955" roughness={0.82} />
      </mesh>
      {[-0.38, 0.38].map((offset) => (
        <mesh key={offset} position={[offset, height / 2, 0.425]}>
          <boxGeometry args={[0.09, height, 0.025]} />
          <meshStandardMaterial color={steel} roughness={0.66} />
        </mesh>
      ))}
      <mesh position={[0, height * 0.7, 0.426]}>
        <planeGeometry args={[0.42, 0.09]} />
        <meshBasicMaterial color="#d4a661" />
      </mesh>
    </group>
  );
}

export function HomeHangarSet({
  showSky,
  lighting,
}: {
  showSky: boolean;
  lighting: HomeDisplayPreferences["lighting"];
}) {
  const palette = hangarLighting[lighting];
  const uniforms = useMemo(() => ({
    horizon: { value: new Color(palette.horizon) },
    zenith: { value: new Color(palette.sky) },
    disc: { value: new Color(palette.sun) },
    discHeight: { value: lighting === "sunset" ? 0.376 : 0.435 },
    halo: { value: lighting === "midnight" ? 0.24 : 0.38 },
  }), [lighting, palette]);

  return (
    <group>
      {showSky && (
        <mesh position={[0, 9, -52]}>
          <planeGeometry args={[144, 54]} />
          <shaderMaterial vertexShader={skyVertex} fragmentShader={skyFragment} uniforms={uniforms} />
        </mesh>
      )}
      {skyline.map(({ depth, shape }, index) => (
        <mesh key={depth} position={[0, 0, depth]}>
          <shapeGeometry args={[shape]} />
          <meshBasicMaterial color={palette.ridges[index]} fog={false} />
        </mesh>
      ))}
      <mesh receiveShadow position={[0, -0.035, -12]} rotation={floorRotation}>
        <planeGeometry args={[80, 68]} />
        <meshStandardMaterial color="#666454" roughness={0.94} />
      </mesh>
      <mesh receiveShadow position={[0, -0.02, -0.9]} rotation={floorRotation}>
        <planeGeometry args={[10.6, 16]} />
        <meshStandardMaterial map={deckTexture} color="#4b5754" roughness={0.78} metalness={0.14} />
      </mesh>
      <mesh receiveShadow position={[0, -0.015, 0]} rotation={floorRotation}>
        <circleGeometry args={[3.95, 8]} />
        <meshStandardMaterial map={deckTexture} color="#60706b" roughness={0.7} metalness={0.15} />
      </mesh>
      <mesh position={[0, -0.009, 0]} rotation={floorRotation}>
        <ringGeometry args={[3.82, 3.95, 8]} />
        <meshBasicMaterial color="#ba9464" />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * 4.55, -0.01, -2.4]} rotation={floorRotation}>
            <planeGeometry args={[0.11, 13]} />
            <meshBasicMaterial color="#e5b778" />
          </mesh>
          <mesh position={[side * 2.1, -0.018, -13.9]} rotation={floorRotation}>
            <planeGeometry args={[0.09, 12]} />
            <meshBasicMaterial color="#e0b383" />
          </mesh>
          <mesh position={[side * 5.25, 1.38, -4.2]} receiveShadow>
            <boxGeometry args={[0.42, 2.8, 7.7]} />
            <meshStandardMaterial color={steel} roughness={0.84} />
          </mesh>
          <Cargo x={side * 2.85} z={-5.65} height={0.76} />
          <Cargo x={side * 3.82} z={-7.1} height={1.12} />
          {[-8.8, -11.2, -14.2, -18].map((z) => (
            <group key={z} position={[side * 2.17, 0, z]}>
              <mesh position={[0, 0.07, 0]}>
                <boxGeometry args={[0.24, 0.16, 0.3]} />
                <meshStandardMaterial color={steel} />
              </mesh>
              <mesh position={[0, 0.145, 0]}>
                <boxGeometry args={[0.17, 0.08, 0.23]} />
                <meshBasicMaterial color={palette.lamps} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      {[-8.8, -4.6, -1.3].map((z) => (
        <group key={z} position={[0, 0, z]}>
          <mesh position={[0, 3.45, 0]}>
            <boxGeometry args={[10.3, 0.48, 0.55]} />
            <meshStandardMaterial color={steel} roughness={0.7} metalness={0.18} />
          </mesh>
          <mesh position={[0, 3.3, 0.281]}>
            <boxGeometry args={[6.4, 0.045, 0.02]} />
            <meshBasicMaterial color={palette.lamps} />
          </mesh>
          {[-4.18, 4.18].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh position={[0, 1.65, 0]} castShadow>
                <boxGeometry args={[0.47, 3.3, 0.62]} />
                <meshStandardMaterial color={beam} roughness={0.66} metalness={0.2} />
              </mesh>
              <mesh position={[0, 1.75, 0.319]}>
                <boxGeometry args={[0.07, 1.8, 0.025]} />
                <meshBasicMaterial color={palette.lamps} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}
