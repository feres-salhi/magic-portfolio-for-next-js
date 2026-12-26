import posters from "@/content/posters.json";
import { ITEMS } from "@/state/items";

/** The room as a picture: shown until the 3D room is live, and instead of it where 3D cannot run. Then the things in it are links. */
export function Picture() {
  return (
    <div className="poster">
      {Object.entries(posters.spots as unknown as Record<string, Record<string, number[]>>).flatMap(([side, spots]) =>
        Object.entries(spots).map(([id, [x, y, w, h]]) => (
          <a
            key={side + id}
            className={side}
            href={`#${id}`}
            aria-label={ITEMS.find((i) => i.id === id)?.label}
            style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }}
          />
        )),
      )}
    </div>
  );
}
