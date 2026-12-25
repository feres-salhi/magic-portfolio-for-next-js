import { CatmullRomCurve3, type PerspectiveCamera, Vector3 } from "three";
import { SCENES, type SceneId } from "../state/store";
import { fitFov } from "./math";

export interface Pose {
  position: [number, number, number];
  target: [number, number, number];
  /** vertical, for a stage of this aspect; narrower stages widen it */
  fov: number;
  aspect: number;
}

export interface Anchors {
  poses: Record<SceneId, { landscape: Pose; portrait: Pose }>;
  atlases: Record<string, { base: number; lamp: number }>;
  lidOpen: number;
}

export interface View {
  progress: number;
  portrait: boolean;
  /** canvas size and the stage rectangle inside it, px */
  width: number;
  height: number;
  stage: { x: number; y: number; width: number; height: number };
  /** pointer parallax, -1..1 */
  parallax: [number, number];
  /** look-around, radians: yaw, pitch */
  look: [number, number];
}

const UP = new Vector3(0, 1, 0);

export function createRig(poses: Anchors["poses"]) {
  const track = (key: "landscape" | "portrait") => {
    const list = SCENES.map((id) => {
      const pose = poses[id]?.[key];
      if (!pose) throw new Error(`anchors.json: no ${key} pose for ${id}`);
      return pose;
    });
    return {
      fov: list.map((p) => p.fov),
      aspect: list.map((p) => p.aspect),
      position: new CatmullRomCurve3(list.map((p) => new Vector3(...p.position))),
      target: new CatmullRomCurve3(list.map((p) => new Vector3(...p.target))),
    };
  };
  const tracks = { landscape: track("landscape"), portrait: track("portrait") };
  const position = new Vector3();
  const dir = new Vector3();
  const right = new Vector3();

  return function apply(camera: PerspectiveCamera, v: View) {
    const t = tracks[v.portrait ? "portrait" : "landscape"];
    const u = v.progress / (SCENES.length - 1);
    // getPoint, not getPointAt: whole numbers must land on the poses
    t.position.getPoint(u, position);
    t.target.getPoint(u, dir);
    right.subVectors(dir, position).cross(UP).normalize();
    position.addScaledVector(right, v.parallax[0] * 0.03);
    position.y -= v.parallax[1] * 0.02;
    dir.sub(position).applyAxisAngle(UP, v.look[0]);
    right.copy(dir).cross(UP).normalize();
    dir.applyAxisAngle(right, v.look[1]);
    camera.position.copy(position);
    camera.lookAt(dir.add(position));

    const i = Math.floor(v.progress);
    const at = (list: number[]) => list[i] + ((list[i + 1] ?? list[i]) - list[i]) * (v.progress - i);
    const { stage } = v;
    camera.aspect = stage.width / stage.height;
    camera.fov = fitFov(at(t.fov), camera.aspect, at(t.aspect));
    // the composed frame is the stage; the canvas is a larger window around it
    camera.setViewOffset(stage.width, stage.height, -stage.x, -stage.y, v.width, v.height);
    camera.updateMatrixWorld();
  };
}
