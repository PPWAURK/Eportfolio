'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import type { FeatureCollection, Geometry, MultiPolygon, Polygon, Position } from 'geojson';
import countriesTopology from 'world-atlas/countries-110m.json';
import styles from './PhotoGlobe.module.css';

export type GlobeZoomStage = 'earth' | 'country' | 'region';

export interface GlobeCountry {
  key: string;
  label: string;
  countryCode: string;
  lat: number;
  lng: number;
  count: number;
  regionCount: number;
  color: string;
}

export interface GlobeLocation {
  key: string;
  countryKey: string;
  label: string;
  country: string;
  region: string;
  lat: number;
  lng: number;
  count: number;
  color: string;
}

interface PhotoGlobeProps {
  countries: GlobeCountry[];
  locations: GlobeLocation[];
  activeCountryKey: string | null;
  activeLocationKey: string | null;
  zoomStage: GlobeZoomStage;
  onSelectCountry: (key: string) => void;
  onSelectLocation: (key: string) => void;
}

type MarkerMode = 'country' | 'location';

type MarkerRuntime = {
  key: string;
  countryKey: string;
  mode: MarkerMode;
  root: THREE.Group;
  dot: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  pulse: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  label: THREE.Sprite;
};

const EARTH_RADIUS = 2;
const FRONT = new THREE.Vector3(0, 0, 1);
const countryTopology = countriesTopology as unknown as Topology;
const countryFeatureCollection = feature(
  countryTopology,
  countryTopology.objects.countries as GeometryCollection,
) as FeatureCollection;
const countryGeometries = new Map<string, Geometry>();

countryFeatureCollection.features.forEach(({ id, geometry }) => {
  if (id !== undefined && id !== null && geometry) {
    countryGeometries.set(String(id), geometry);
  }
});

function cameraDistanceForStage(stage: GlobeZoomStage) {
  if (stage === 'country') return 3.48;
  if (stage === 'region') return 2.92;
  return 5.85;
}

function cameraBoundsForStage(stage: GlobeZoomStage) {
  if (stage === 'country') return { min: 3.05, max: 4.5 };
  if (stage === 'region') return { min: 2.62, max: 3.75 };
  return { min: 3.1, max: 6.8 };
}

function latLngToVector3(lat: number, lng: number, radius = EARTH_RADIUS) {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lng + 180);

  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

function targetQuaternionForPoint(lat: number, lng: number) {
  const markerPosition = latLngToVector3(lat, lng, 1).normalize();
  return new THREE.Quaternion().setFromUnitVectors(markerPosition, FRONT);
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function createLabelSprite(
  title: string,
  meta: string,
  color: string,
  wide = false,
) {
  const canvas = document.createElement('canvas');
  canvas.width = wide ? 680 : 560;
  canvas.height = 164;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    return new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, opacity: 0 }));
  }

  ctx.fillStyle = 'rgba(4, 8, 12, 0.84)';
  roundedRect(ctx, 12, 12, canvas.width - 24, canvas.height - 24, 28);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  roundedRect(ctx, 12, 12, canvas.width - 24, canvas.height - 24, 28);
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.font = '700 25px Space Mono, monospace';
  ctx.fillText(meta.toUpperCase(), 38, 58);
  ctx.fillStyle = '#f1ead9';
  ctx.font = '700 46px Bricolage Grotesque, sans-serif';
  ctx.fillText(title, 38, 119);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(wide ? 1.55 : 1.26, wide ? 0.37 : 0.36, 1);
  return sprite;
}

function createLocationBadgeSprite(index: number, color: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    return new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, opacity: 0 }));
  }

  ctx.fillStyle = 'rgba(4, 8, 12, 0.9)';
  ctx.beginPath();
  ctx.arc(64, 64, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.fillStyle = '#f1ead9';
  ctx.font = '700 40px Space Mono, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(index + 1).padStart(2, '0'), 64, 66);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(0.092, 0.092, 1);
  return sprite;
}

function polygonsForCountry(countryCode: string) {
  const geometry = countryGeometries.get(countryCode);
  if (!geometry) return [] as Position[][][];

  if (geometry.type === 'Polygon') {
    return [(geometry as Polygon).coordinates];
  }

  if (geometry.type === 'MultiPolygon') {
    return (geometry as MultiPolygon).coordinates;
  }

  return [] as Position[][][];
}

function createCountryOutline(country: GlobeCountry) {
  const group = new THREE.Group();
  const polygons = polygonsForCountry(country.countryCode);

  polygons.forEach((polygon) => {
    const outerRing = polygon[0];
    if (outerRing && outerRing.length > 2) {
      const points2D = outerRing.slice(0, -1).flatMap(([lng, lat]) => (
        typeof lat === 'number' && typeof lng === 'number'
          ? [new THREE.Vector2(lng, lat)]
          : []
      ));
      const triangles = THREE.ShapeUtils.triangulateShape(points2D, []);

      if (triangles.length > 0) {
        const positions = points2D.flatMap((point) => {
          const vector = latLngToVector3(point.y, point.x, EARTH_RADIUS * 1.024);
          return [vector.x, vector.y, vector.z];
        });
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setIndex(triangles.flat());
        geometry.computeVertexNormals();

        const fill = new THREE.Mesh(
          geometry,
          new THREE.MeshBasicMaterial({
            color: country.color,
            transparent: true,
            opacity: 0,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        fill.userData.countryPart = 'fill';
        fill.userData.countryKey = country.key;
        fill.renderOrder = 2;
        group.add(fill);
      }
    }

    polygon.forEach((ring) => {
    const points = ring.flatMap((position) => {
      const [lng, lat] = position;
      return typeof lat === 'number' && typeof lng === 'number'
        ? [latLngToVector3(lat, lng, EARTH_RADIUS * 1.032)]
        : [];
    });

    if (points.length < 2) return;

    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const glow = new THREE.Line(
      geometry,
      new THREE.LineBasicMaterial({
        color: country.color,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    glow.userData.countryPart = 'glow';
    glow.renderOrder = 3;
    const edge = new THREE.Line(
      geometry.clone(),
      new THREE.LineBasicMaterial({
        color: '#f7f4eb',
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    edge.userData.countryPart = 'edge';
    edge.renderOrder = 4;
    group.add(glow, edge);
    });
  });

  return group;
}

function pointInRing(lng: number, lat: number, ring: Position[]) {
  let inside = false;

  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index, index += 1) {
    const [currentLng, currentLat] = ring[index];
    const [previousLng, previousLat] = ring[previous];
    if (
      typeof currentLng !== 'number'
      || typeof currentLat !== 'number'
      || typeof previousLng !== 'number'
      || typeof previousLat !== 'number'
    ) continue;

    const intersects = (currentLat > lat) !== (previousLat > lat)
      && lng < ((previousLng - currentLng) * (lat - currentLat))
        / (previousLat - currentLat) + currentLng;
    if (intersects) inside = !inside;
  }

  return inside;
}

function countryContainsPoint(country: GlobeCountry, lng: number, lat: number) {
  return polygonsForCountry(country.countryCode).some((polygon) => {
    const [outerRing, ...holes] = polygon;
    return Boolean(outerRing)
      && pointInRing(lng, lat, outerRing)
      && !holes.some((hole) => pointInRing(lng, lat, hole));
  });
}

function vectorToLatLng(vector: THREE.Vector3) {
  const normal = vector.normalize();
  const lat = THREE.MathUtils.radToDeg(Math.asin(normal.y));
  let lng = THREE.MathUtils.radToDeg(Math.atan2(normal.z, -normal.x)) - 180;
  if (lng < -180) lng += 360;
  if (lng > 180) lng -= 360;
  return { lat, lng };
}

const SPHERE_VERTEX_SHADER = `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldTangent;
  varying vec3 vWorldPosition;

  void main() {
    vUv = uv;
    mat3 rotation = mat3(modelMatrix);
    vWorldNormal = normalize(rotation * normal);
    // East-pointing tangent; degenerate only at the poles.
    vWorldTangent = normalize(rotation * cross(vec3(0.0, 1.0, 0.0), normal) + vec3(1e-5, 0.0, 0.0));
    vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// The cloud texture is a full "earth with clouds" picture, so the mask is what it adds over the ground.
const CLOUD_MASK_GLSL = `
  float luma(vec3 color) {
    return dot(color, vec3(0.299, 0.587, 0.114));
  }

  float cloudAmount(sampler2D cloudMap, sampler2D dayMap, vec2 uv) {
    return luma(max(texture2D(cloudMap, uv).rgb - texture2D(dayMap, uv).rgb, vec3(0.0)));
  }

  float cloudMaskAt(sampler2D cloudMap, sampler2D dayMap, vec2 uv) {
    return smoothstep(0.03, 0.4, cloudAmount(cloudMap, dayMap, uv));
  }

  // Five taps: subtracting two JPEGs leaves block noise that a single sample shows as hard edges.
  float cloudMaskSoft(sampler2D cloudMap, sampler2D dayMap, vec2 uv) {
    vec2 texel = vec2(1.4 / 2048.0, 1.4 / 1024.0);
    float amount = cloudAmount(cloudMap, dayMap, uv) * 0.4
      + cloudAmount(cloudMap, dayMap, uv + vec2(texel.x, texel.y)) * 0.15
      + cloudAmount(cloudMap, dayMap, uv + vec2(-texel.x, texel.y)) * 0.15
      + cloudAmount(cloudMap, dayMap, uv + vec2(texel.x, -texel.y)) * 0.15
      + cloudAmount(cloudMap, dayMap, uv + vec2(-texel.x, -texel.y)) * 0.15;
    return smoothstep(0.03, 0.4, amount);
  }
`;

function createSurfaceMaterial(
  dayMap: THREE.Texture,
  nightMap: THREE.Texture,
  cloudMap: THREE.Texture,
  sunDirection: THREE.Vector3,
) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDayMap: { value: dayMap },
      uNightMap: { value: nightMap },
      uCloudMap: { value: cloudMap },
      uSunDirection: { value: sunDirection },
      uCloudShift: { value: 0 },
      uTexel: { value: new THREE.Vector2(1.5 / 2048, 1.5 / 1024) },
      uReveal: { value: 0 },
    },
    vertexShader: SPHERE_VERTEX_SHADER,
    fragmentShader: `
      uniform sampler2D uDayMap;
      uniform sampler2D uNightMap;
      uniform sampler2D uCloudMap;
      uniform vec3 uSunDirection;
      uniform float uCloudShift;
      uniform vec2 uTexel;
      uniform float uReveal;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldTangent;
      varying vec3 vWorldPosition;
      ${CLOUD_MASK_GLSL}

      void main() {
        vec3 normal = normalize(vWorldNormal);
        vec3 sun = normalize(uSunDirection);
        vec3 view = normalize(cameraPosition - vWorldPosition);
        vec3 dayColor = texture2D(uDayMap, vUv).rgb;
        vec3 nightColor = texture2D(uNightMap, vUv).rgb;

        // Water is where blue clearly dominates and the pixel is not ice-bright.
        float brightness = luma(dayColor);
        float ocean = smoothstep(0.008, 0.045, dayColor.b - dayColor.r) * (1.0 - smoothstep(0.35, 0.6, brightness));

        // Fake terrain relief: treat brightness changes on land as slopes.
        float east = luma(texture2D(uDayMap, vUv + vec2(uTexel.x, 0.0)).rgb);
        float north = luma(texture2D(uDayMap, vUv + vec2(0.0, uTexel.y)).rgb);
        vec3 tangent = normalize(vWorldTangent);
        vec3 bitangent = cross(normal, tangent);
        vec3 relief = normalize(
          normal + (tangent * (brightness - east) + bitangent * (brightness - north)) * 5.0 * (1.0 - ocean)
        );

        float solar = dot(normal, sun);
        float daylight = smoothstep(-0.12, 0.3, solar);
        float shape = mix(0.62, 1.06, smoothstep(0.0, 0.9, solar)); // gentle falloff toward the terminator
        float slope = clamp(1.0 + (dot(relief, sun) - solar) * 2.6, 0.55, 1.45);

        // Shadow cast by the drifting cloud layer.
        vec2 cloudUv = vec2(vUv.x - uCloudShift, vUv.y);
        float cloudMask = cloudMaskAt(uCloudMap, uDayMap, cloudUv);

        vec3 color = dayColor * (0.03 + daylight * shape * slope);
        color *= 1.0 - cloudMask * 0.38 * daylight;

        // Sun glint on open water.
        vec3 halfway = normalize(sun + view);
        float glint = pow(max(dot(normal, halfway), 0.0), 110.0);
        float sheen = pow(max(dot(normal, halfway), 0.0), 14.0);
        color += vec3(1.0, 0.94, 0.82) * (glint * 0.6 + sheen * 0.035) * ocean * daylight * (1.0 - cloudMask);

        // City lights on the night side, dimmed under cloud.
        vec3 cityLights = pow(max(nightColor, vec3(0.0)), vec3(1.25)) * 1.7;
        color += cityLights * (1.0 - daylight) * (1.0 - cloudMask * 0.6);

        // Air: blue haze thickening toward the limb, warm band along the terminator.
        float fresnel = pow(1.0 - max(dot(normal, view), 0.0), 3.0);
        vec3 haze = mix(vec3(0.03, 0.07, 0.2), vec3(0.3, 0.6, 1.0), daylight);
        color = mix(color, haze, fresnel * (0.2 + 0.5 * daylight));
        float terminator = smoothstep(-0.16, 0.04, solar) * (1.0 - smoothstep(0.04, 0.34, solar));
        color += vec3(0.95, 0.38, 0.14) * terminator * (0.05 + fresnel * 0.22);

        gl_FragColor = vec4(color * uReveal, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createCloudMaterial(
  dayMap: THREE.Texture,
  cloudMap: THREE.Texture,
  sunDirection: THREE.Vector3,
) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDayMap: { value: dayMap },
      uCloudMap: { value: cloudMap },
      uSunDirection: { value: sunDirection },
      uReveal: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: SPHERE_VERTEX_SHADER,
    fragmentShader: `
      uniform sampler2D uDayMap;
      uniform sampler2D uCloudMap;
      uniform vec3 uSunDirection;
      uniform float uReveal;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPosition;
      ${CLOUD_MASK_GLSL}

      void main() {
        vec3 normal = normalize(vWorldNormal);
        vec3 view = normalize(cameraPosition - vWorldPosition);
        float cloudMask = cloudMaskSoft(uCloudMap, uDayMap, vUv);
        float solar = dot(normal, normalize(uSunDirection));
        float daylight = smoothstep(-0.2, 0.35, solar);
        float terminator = smoothstep(-0.2, 0.05, solar) * (1.0 - smoothstep(0.05, 0.4, solar));
        vec3 lit = mix(vec3(0.05, 0.07, 0.12), vec3(1.0), daylight);
        lit = mix(lit, vec3(1.0, 0.62, 0.4), terminator * 0.45);
        // Thicker cloud reads brighter; grazing angles pile it up toward the limb.
        float grazing = pow(1.0 - max(dot(normal, view), 0.0), 2.0);
        float alpha = cloudMask * (0.1 + daylight * 0.82) * (1.0 + grazing * 0.3);
        gl_FragColor = vec4(lit * (0.82 + cloudMask * 0.3), clamp(alpha, 0.0, 1.0) * uReveal);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createAtmosphereMaterial(sunDirection: THREE.Vector3) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDirection: { value: sunDirection },
      uReveal: { value: 0 },
    },
    transparent: true,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    vertexShader: SPHERE_VERTEX_SHADER,
    fragmentShader: `
      uniform vec3 uSunDirection;
      uniform float uReveal;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPosition;

      void main() {
        vec3 normal = normalize(vWorldNormal);
        vec3 view = normalize(cameraPosition - vWorldPosition);
        // Back faces: 0 at the shell's outer edge, ~0.5 where the planet's limb hides it.
        float depth = max(dot(-normal, view), 0.0);
        float glow = pow(smoothstep(0.0, 0.5, depth), 2.4);
        float sunlit = smoothstep(-0.55, 0.6, dot(normal, normalize(uSunDirection)));
        vec3 color = mix(vec3(0.1, 0.26, 0.85), vec3(0.36, 0.7, 1.0), sunlit);
        gl_FragColor = vec4(color, glow * (0.1 + 0.9 * sunlit) * uReveal);
        #include <colorspace_fragment>
      }
    `,
  });
}

export default function PhotoGlobe({
  countries,
  locations,
  activeCountryKey,
  activeLocationKey,
  zoomStage,
  onSelectCountry,
  onSelectLocation,
}: PhotoGlobeProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const activeCountryKeyRef = useRef(activeCountryKey);
  const activeLocationKeyRef = useRef(activeLocationKey);
  const zoomStageRef = useRef(zoomStage);
  const onSelectCountryRef = useRef(onSelectCountry);
  const onSelectLocationRef = useRef(onSelectLocation);
  const targetQuaternionRef = useRef<THREE.Quaternion | null>(null);
  const zoomOffsetRef = useRef(0);
  const transitionSequenceRef = useRef(0);

  useEffect(() => {
    activeCountryKeyRef.current = activeCountryKey;
    activeLocationKeyRef.current = activeLocationKey;

    const country = countries.find((entry) => entry.key === activeCountryKey);
    const location = locations.find((entry) => entry.key === activeLocationKey);
    const focus = zoomStage === 'region' ? location : country;
    targetQuaternionRef.current = focus
      ? targetQuaternionForPoint(focus.lat, focus.lng)
      : null;
  }, [activeCountryKey, activeLocationKey, countries, locations, zoomStage]);

  useEffect(() => {
    if (zoomStageRef.current !== zoomStage) {
      zoomOffsetRef.current = 0;
      if (zoomStage !== 'earth') transitionSequenceRef.current += 1;
    }
    zoomStageRef.current = zoomStage;
  }, [zoomStage]);

  useEffect(() => {
    onSelectCountryRef.current = onSelectCountry;
    onSelectLocationRef.current = onSelectLocation;
  }, [onSelectCountry, onSelectLocation]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#030609', 0.065);

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0.12, 5.85);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.domElement.className = styles.canvas;
    host.appendChild(renderer.domElement);

    const globeGroup = new THREE.Group();
    globeGroup.quaternion.copy(targetQuaternionForPoint(44, 7));
    scene.add(globeGroup);

    // Fade the planet in once all three maps have arrived, instead of popping from black.
    let texturesReady = false;
    const loadingManager = new THREE.LoadingManager(() => {
      texturesReady = true;
    });
    const textureLoader = new THREE.TextureLoader(loadingManager);
    const loadTexture = (path: string) => {
      const texture = textureLoader.load(path);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = THREE.RepeatWrapping; // the cloud shadow samples across the date line
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return texture;
    };
    const dayTexture = loadTexture('/images/globe/earth-day.jpg');
    const cloudTexture = loadTexture('/images/globe/earth-clouds.jpg');
    const nightTexture = loadTexture('/images/globe/earth-night.jpg');
    const sunDirection = new THREE.Vector3(-3, 3, 5).normalize();

    const earthMaterial = createSurfaceMaterial(dayTexture, nightTexture, cloudTexture, sunDirection);
    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_RADIUS, 128, 96),
      earthMaterial,
    );
    globeGroup.add(earth);

    const cloudMaterial = createCloudMaterial(dayTexture, cloudTexture, sunDirection);
    const clouds = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_RADIUS * 1.012, 96, 96),
      cloudMaterial,
    );
    globeGroup.add(clouds);

    const atmosphereMaterial = createAtmosphereMaterial(sunDirection);
    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_RADIUS * 1.14, 96, 64),
      atmosphereMaterial,
    );
    globeGroup.add(atmosphere);

    const entryAtmosphereMaterial = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        uOpacity: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;

        void main() {
          vUv = uv;
          vNormal = normal;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNormal;

        float hash(vec2 point) {
          return fract(sin(dot(point, vec2(12.9898, 78.233))) * 43758.5453);
        }

        float smoothNoise(vec2 point) {
          vec2 cell = floor(point);
          vec2 local = fract(point);
          local = local * local * (3.0 - 2.0 * local);
          return mix(
            mix(hash(cell), hash(cell + vec2(1.0, 0.0)), local.x),
            mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), local.x),
            local.y
          );
        }

        void main() {
          float bands = sin(vUv.y * 20.0 + uTime * 2.0) * 0.5 + 0.5;
          float cloud = smoothNoise(vUv * 8.0 + vec2(uTime * 0.018, 0.0));
          cloud += smoothNoise(vUv * 17.0 - vec2(uTime * 0.026, 0.0)) * 0.55;
          cloud /= 1.55;
          float rim = pow(1.0 - abs(vNormal.z), 1.6);
          float density = smoothstep(0.34, 0.84, bands * 0.38 + cloud * 0.82);
          vec3 color = mix(vec3(0.15, 0.55, 0.95), vec3(0.8, 0.96, 1.0), cloud);
          gl_FragColor = vec4(color, density * (0.48 + rim * 0.52) * uOpacity);
        }
      `,
    });
    const entryAtmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 64, 48),
      entryAtmosphereMaterial,
    );
    entryAtmosphere.visible = false;
    entryAtmosphere.renderOrder = 10;
    scene.add(entryAtmosphere);

    const countryOutlines = new Map<string, THREE.Group>();
    countries.forEach((country) => {
      const outline = createCountryOutline(country);
      outline.visible = false;
      globeGroup.add(outline);
      countryOutlines.set(country.key, outline);
    });

    const countryDotGeometry = new THREE.SphereGeometry(0.062, 28, 28);
    const countryRingGeometry = new THREE.RingGeometry(0.13, 0.205, 48);
    const countryPulseGeometry = new THREE.RingGeometry(0.21, 0.31, 56);
    const locationDotGeometry = new THREE.SphereGeometry(0.03, 24, 24);
    const locationRingGeometry = new THREE.RingGeometry(0.047, 0.073, 40);
    const locationPulseGeometry = new THREE.RingGeometry(0.078, 0.108, 48);
    const countryHitGeometry = new THREE.SphereGeometry(0.42, 20, 20);
    const locationHitGeometry = new THREE.SphereGeometry(0.32, 18, 18);
    const hitMaterial = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const markers: MarkerRuntime[] = [];
    const hitTargets: THREE.Object3D[] = [];

    const addMarker = (
      mode: MarkerMode,
      entry: GlobeCountry | GlobeLocation,
      countryKey: string,
    ) => {
      const normal = latLngToVector3(entry.lat, entry.lng, 1).normalize();
      const root = new THREE.Group();
      root.position.copy(normal.multiplyScalar(EARTH_RADIUS * 1.02));
      root.quaternion.setFromUnitVectors(FRONT, normal);
      root.userData.markerKey = entry.key;
      root.userData.markerMode = mode;

      const color = new THREE.Color(entry.color);
      const dot = new THREE.Mesh(
        mode === 'country' ? countryDotGeometry : locationDotGeometry,
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.96,
          depthWrite: false,
        }),
      );
      dot.position.z = 0.028;

      const ring = new THREE.Mesh(
        mode === 'country' ? countryRingGeometry : locationRingGeometry,
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.64,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      ring.position.z = 0.034;

      const pulse = new THREE.Mesh(
        mode === 'country' ? countryPulseGeometry : locationPulseGeometry,
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      pulse.position.z = 0.037;

      const label = mode === 'country'
        ? createLabelSprite(
          entry.label,
          `${'regionCount' in entry ? entry.regionCount : 0} regions / ${entry.count} photos`,
          entry.color,
          true,
        )
        : createLocationBadgeSprite(
          locations
            .filter((location) => location.countryKey === countryKey)
            .findIndex((location) => location.key === entry.key),
          entry.color,
        );
      label.position.set(
        mode === 'country' ? 0.44 : 0,
        mode === 'country' ? 0.32 : 0,
        mode === 'country' ? 0.32 : 0.06,
      );

      const hit = new THREE.Mesh(
        mode === 'country' ? countryHitGeometry : locationHitGeometry,
        hitMaterial,
      );
      hit.position.z = 0.07;
      hit.userData.markerKey = entry.key;
      hit.userData.markerMode = mode;
      hit.userData.countryKey = countryKey;

      root.add(pulse, ring, dot, label, hit);
      globeGroup.add(root);
      markers.push({ key: entry.key, countryKey, mode, root, dot, ring, pulse, label });
      hitTargets.push(hit);
    };

    countries.forEach((country) => addMarker('country', country, country.key));
    locations.forEach((location) => addMarker('location', location, location.countryKey));

    const makeStars = (count: number, size: number, opacity: number) => {
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const tint = new THREE.Color();
      for (let i = 0; i < count; i += 1) {
        const radius = 18 + Math.random() * 18;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = radius * Math.cos(phi);
        positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
        // Mostly cool white, a few warm; brightness skewed toward faint.
        tint.setHSL(Math.random() < 0.2 ? 0.08 : 0.6, 0.35, 0.72).multiplyScalar(0.25 + Math.random() ** 2.2 * 0.75);
        colors[i * 3] = tint.r;
        colors[i * 3 + 1] = tint.g;
        colors[i * 3 + 2] = tint.b;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      return new THREE.Points(
        geometry,
        new THREE.PointsMaterial({ size, vertexColors: true, transparent: true, opacity, sizeAttenuation: true, fog: false }),
      );
    };
    const stars = new THREE.Group();
    stars.add(makeStars(1500, 0.022, 0.9), makeStars(90, 0.06, 0.95));
    scene.add(stars);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const dragState = {
      dragging: false,
      moved: false,
      x: 0,
      y: 0,
      pointerId: 0,
    };
    const activePointers = new Map<number, { x: number; y: number }>();
    let pinchDistance: number | null = null;

    const adjustZoom = (amount: number) => {
      const stage = zoomStageRef.current;
      const baseDistance = cameraDistanceForStage(stage);
      const bounds = cameraBoundsForStage(stage);
      zoomOffsetRef.current = THREE.MathUtils.clamp(
        zoomOffsetRef.current + amount,
        bounds.min - baseDistance,
        bounds.max - baseDistance,
      );
    };

    const resize = () => {
      const width = Math.max(host.clientWidth, 1);
      const height = Math.max(host.clientHeight, 1);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    const handlePointerDown = (event: PointerEvent) => {
      activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      dragState.dragging = true;
      dragState.moved = false;
      dragState.x = event.clientX;
      dragState.y = event.clientY;
      dragState.pointerId = event.pointerId;
      renderer.domElement.setPointerCapture(event.pointerId);

      if (activePointers.size === 2) {
        const [firstPointer, secondPointer] = Array.from(activePointers.values());
        pinchDistance = Math.hypot(
          firstPointer.x - secondPointer.x,
          firstPointer.y - secondPointer.y,
        );
        dragState.moved = true;
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      const activePointer = activePointers.get(event.pointerId);
      if (!activePointer) return;

      activePointer.x = event.clientX;
      activePointer.y = event.clientY;

      if (activePointers.size === 2) {
        const [firstPointer, secondPointer] = Array.from(activePointers.values());
        const nextDistance = Math.hypot(
          firstPointer.x - secondPointer.x,
          firstPointer.y - secondPointer.y,
        );
        if (pinchDistance !== null) adjustZoom((pinchDistance - nextDistance) * 0.008);
        pinchDistance = nextDistance;
        dragState.moved = true;
        return;
      }

      if (!dragState.dragging || dragState.pointerId !== event.pointerId) return;

      const dx = event.clientX - dragState.x;
      const dy = event.clientY - dragState.y;
      if (Math.abs(dx) + Math.abs(dy) > 8) dragState.moved = true;
      dragState.x = event.clientX;
      dragState.y = event.clientY;

      const spin = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        dx * 0.006,
      );
      const tilt = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(1, 0, 0),
        dy * 0.0045,
      );
      globeGroup.quaternion.premultiply(spin).premultiply(tilt);
      targetQuaternionRef.current = null;
    };

    const handlePointerUp = (event: PointerEvent) => {
      const startedDrag = dragState.pointerId === event.pointerId;
      activePointers.delete(event.pointerId);
      try {
        renderer.domElement.releasePointerCapture(event.pointerId);
      } catch {
        // The browser may release pointer capture before this handler runs.
      }

      if (activePointers.size > 0) {
        const [nextPointerId, nextPointer] = Array.from(activePointers.entries())[0];
        dragState.dragging = true;
        dragState.moved = true;
        dragState.pointerId = nextPointerId;
        dragState.x = nextPointer.x;
        dragState.y = nextPointer.y;
        pinchDistance = null;
        return;
      }

      pinchDistance = null;
      if (!startedDrag || !dragState.dragging) return;
      dragState.dragging = false;

      if (dragState.moved) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const stage = zoomStageRef.current;
      const hit = raycaster.intersectObjects(hitTargets, false).find((candidate) => {
        const mode = candidate.object.userData.markerMode as MarkerMode | undefined;
        const countryKey = candidate.object.userData.countryKey as string | undefined;
        const markerIsVisible = candidate.object.parent?.visible;

        if (!markerIsVisible) return false;
        if (stage === 'earth') return mode === 'country';
        return mode === 'location' && countryKey === activeCountryKeyRef.current;
      });
      const key = hit?.object.userData.markerKey;
      const mode = hit?.object.userData.markerMode;
      const hitCountryKey = hit?.object.userData.countryKey;

      if (typeof key === 'string' && mode === 'country' && stage === 'earth') {
        onSelectCountryRef.current(key);
        return;
      }
      if (
        typeof key === 'string'
        && mode === 'location'
        && stage !== 'earth'
        && hitCountryKey === activeCountryKeyRef.current
      ) {
        onSelectLocationRef.current(key);
        return;
      }

      if (stage === 'earth') {
        const countryAreaHit = raycaster
          .intersectObjects(Array.from(countryOutlines.values()), true)
          .find((candidate) => candidate.object.userData.countryPart === 'fill');
        const countryKey = countryAreaHit?.object.userData.countryKey;
        if (typeof countryKey === 'string') {
          onSelectCountryRef.current(countryKey);
          return;
        }

        const earthHit = raycaster.intersectObject(earth, false)[0];
        if (!earthHit) return;

        const { lat, lng } = vectorToLatLng(earth.worldToLocal(earthHit.point.clone()));
        const selectedCountry = countries.find((country) => countryContainsPoint(country, lng, lat));
        if (selectedCountry) onSelectCountryRef.current(selectedCountry.key);
      }
    };

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      adjustZoom(event.deltaY * 0.0025);
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointercancel', handlePointerUp);
    renderer.domElement.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('resize', resize);
    resize();

    let frameId = 0;
    const timer = new THREE.Timer();
    let cloudAngle = 0;
    let reveal = 0;
    let onScreen = true;
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
    });
    visibilityObserver.observe(host);
    let seenTransitionSequence = transitionSequenceRef.current;
    let transitionStartedAt = Number.NEGATIVE_INFINITY;

    const animate = () => {
      frameId = window.requestAnimationFrame(animate);
      if (!onScreen || document.hidden) return; // nothing to draw: skip the frame
      timer.update();
      const elapsed = timer.getElapsed();
      const delta = Math.min(timer.getDelta(), 0.05);

      if (texturesReady && reveal < 1) {
        reveal = Math.min(1, reveal + delta * 1.4);
        earthMaterial.uniforms.uReveal.value = reveal;
        cloudMaterial.uniforms.uReveal.value = reveal;
        atmosphereMaterial.uniforms.uReveal.value = reveal;
      }
      const stage = zoomStageRef.current;

      if (seenTransitionSequence !== transitionSequenceRef.current) {
        seenTransitionSequence = transitionSequenceRef.current;
        transitionStartedAt = elapsed;
        entryAtmosphere.visible = true;
      }

      const transitionProgress = THREE.MathUtils.clamp(
        (elapsed - transitionStartedAt) / 1.05,
        0,
        1,
      );
      const transitionEase = 1 - (1 - transitionProgress) ** 3;
      const isTransitioning = transitionProgress < 1;

      if (isTransitioning) {
        entryAtmosphere.visible = true;
        entryAtmosphere.scale.setScalar(6.4 + (2.12 - 6.4) * transitionEase);
        entryAtmosphere.rotation.y = elapsed * 0.25;
        entryAtmosphereMaterial.uniforms.uTime.value = elapsed;
        entryAtmosphereMaterial.uniforms.uOpacity.value = Math.sin(Math.PI * transitionProgress) * 0.46;
        renderer.toneMappingExposure = 1.1 + Math.sin(Math.PI * transitionProgress) * 0.3;
      } else {
        entryAtmosphere.visible = false;
        renderer.toneMappingExposure = 1.1;
      }

      const activeCountry = activeCountryKeyRef.current;
      const activeLocation = activeLocationKeyRef.current;
      const targetQuaternion = targetQuaternionRef.current;

      if (targetQuaternion) {
        globeGroup.quaternion.slerp(targetQuaternion, 0.055);
      }

      cloudAngle += delta * 0.017;
      clouds.rotation.y = cloudAngle;
      earthMaterial.uniforms.uCloudShift.value = cloudAngle / (Math.PI * 2);
      stars.rotation.y += delta * 0.007;

      const bounds = cameraBoundsForStage(stage);
      const targetZ = THREE.MathUtils.clamp(
        cameraDistanceForStage(stage) + zoomOffsetRef.current,
        bounds.min,
        bounds.max,
      );
      camera.position.z += (targetZ - camera.position.z) * (isTransitioning ? 0.045 : 0.08);

      countryOutlines.forEach((outline, key) => {
        const selected = stage !== 'earth' && key === activeCountry;
        const countryPulse = (Math.sin(elapsed * 2.1 + countries.findIndex((country) => country.key === key)) + 1) / 2;
        outline.visible = stage === 'earth' || selected;
        outline.children.forEach((part) => {
          const material = (part as THREE.Mesh | THREE.Line).material as THREE.MeshBasicMaterial | THREE.LineBasicMaterial;
          const role = part.userData.countryPart;

          if (role === 'fill') {
            material.opacity = stage === 'earth'
              ? 0.42 + countryPulse * 0.1
              : 0.55 + countryPulse * 0.08;
          } else if (role === 'glow') {
            material.opacity = stage === 'earth'
              ? 0.56 + countryPulse * 0.18
              : 0.72 + countryPulse * 0.12;
          } else {
            material.opacity = stage === 'earth'
              ? 0.88 + countryPulse * 0.12
              : 0.96;
          }
        });
      });

      markers.forEach((marker, index) => {
        const isCountry = marker.mode === 'country';
        const shouldShow = stage === 'earth'
          ? isCountry
          : stage === 'country'
            ? (isCountry && marker.key === activeCountry)
              || (!isCountry && marker.countryKey === activeCountry)
            : !isCountry && marker.key === activeLocation;
        const isActive = stage === 'country'
          ? isCountry && marker.key === activeCountry
          : stage === 'region' && !isCountry && marker.key === activeLocation;
        const focusedCountryBeacon = isCountry && stage === 'country';
        const pulse = (Math.sin(elapsed * 2.25 + index * 0.72) + 1) / 2;

        marker.root.visible = shouldShow;
        if (!shouldShow) return;

        const countryOverview = stage === 'earth' && isCountry;
        const regionOverview = stage === 'country' && !isCountry;
        marker.root.scale.setScalar(
          countryOverview ? 0.38 : regionOverview ? 0.72 : focusedCountryBeacon ? 0.58 : isActive ? 1.22 : 1,
        );
        marker.dot.material.opacity = focusedCountryBeacon
          ? 0
          : countryOverview
            ? 0.9
            : isActive ? 1 : 0.74 + pulse * 0.22;
        marker.dot.scale.setScalar(
          countryOverview || regionOverview
            ? 0.72
            : isActive && !focusedCountryBeacon ? 1.36 : 1 + pulse * 0.18,
        );
        marker.ring.material.opacity = countryOverview || regionOverview || focusedCountryBeacon
          ? 0
          : isActive ? 0.96 : 0.42 + pulse * 0.25;
        marker.ring.scale.setScalar(isActive && !focusedCountryBeacon ? 1.22 : 1 + pulse * 0.16);
        marker.pulse.material.opacity = countryOverview || regionOverview || focusedCountryBeacon
          ? 0
          : (isActive ? 0.58 : 0.34) * (1 - pulse);
        marker.pulse.scale.setScalar(1.02 + pulse * (isCountry ? 1.28 : 0.95));
        const labelOpacity = window.innerWidth <= 680
          ? 0
          : stage === 'country'
            ? Number(!isCountry && marker.countryKey === activeCountry)
            : stage === 'region'
              ? Number(!isCountry && marker.key === activeLocation)
              : 0;
        marker.label.material.opacity += (labelOpacity - marker.label.material.opacity) * 0.08;
        marker.label.visible = marker.label.material.opacity > 0.02;
      });

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(frameId);
      visibilityObserver.disconnect();
      timer.dispose();
      window.removeEventListener('resize', resize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointercancel', handlePointerUp);
      renderer.domElement.removeEventListener('wheel', handleWheel);
      host.removeChild(renderer.domElement);

      earth.geometry.dispose();
      earthMaterial.dispose();
      clouds.geometry.dispose();
      cloudMaterial.dispose();
      atmosphere.geometry.dispose();
      atmosphereMaterial.dispose();
      entryAtmosphere.geometry.dispose();
      entryAtmosphereMaterial.dispose();
      countryOutlines.forEach((outline) => {
        outline.children.forEach((line) => {
          const countryLine = line as THREE.Line;
          countryLine.geometry.dispose();
          (countryLine.material as THREE.Material).dispose();
        });
      });
      countryDotGeometry.dispose();
      countryRingGeometry.dispose();
      countryPulseGeometry.dispose();
      locationDotGeometry.dispose();
      locationRingGeometry.dispose();
      locationPulseGeometry.dispose();
      countryHitGeometry.dispose();
      locationHitGeometry.dispose();
      hitMaterial.dispose();
      markers.forEach((marker) => {
        marker.dot.material.dispose();
        marker.ring.material.dispose();
        marker.pulse.material.dispose();
        const labelMaterial = marker.label.material as THREE.SpriteMaterial;
        labelMaterial.map?.dispose();
        labelMaterial.dispose();
      });
      stars.children.forEach((layer) => {
        const points = layer as THREE.Points;
        points.geometry.dispose();
        (points.material as THREE.Material).dispose();
      });
      dayTexture.dispose();
      cloudTexture.dispose();
      nightTexture.dispose();
      renderer.dispose();
    };
  }, [countries, locations]);

  return <div ref={hostRef} className={styles.globe} aria-hidden="true" />;
}
