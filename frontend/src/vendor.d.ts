// three 0.134 and vanta ship no types.
declare module "three";
declare module "vanta/dist/vanta.globe.min" {
  interface VantaEffect { destroy(): void; resize(): void }
  const GLOBE: (options: Record<string, unknown>) => VantaEffect;
  export default GLOBE;
}
