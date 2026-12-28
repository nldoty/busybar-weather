// Draws the app's state. Elements are replaced by id, so only what changed is sent.
import type { DisplayElement, DisplayDrawParams } from "@busy-app/busy-lib";
import { device } from "@shared/device";
import { errorText } from "@shared/errors";
import manifest from "./appmeta/manifest.json";
import { PANEL_WIDTH } from "./panel.ts";

export type View = {
  /** XPM2 of the temperature panel. */
  panel: string;
  /** The scenery to play, or two short lines of text in its place. */
  scenery: { animation: string } | { message: [string, string] };
};

type Elements = DisplayDrawParams["elements"];

const APP = manifest.id;
const TEXT_X = PANEL_WIDTH + 2;

function sceneryElements({ scenery }: View): Elements {
  if ("animation" in scenery) {
    return [{ id: "scenery", type: "animation", path: scenery.animation, x: PANEL_WIDTH, y: 0, loop: true }];
  }
  return scenery.message.map((text, i) => ({
    id: `message-${i}`,
    type: "text" as const,
    text,
    font: "small" as const,
    color: i === 0 ? "#FFFFFFFF" : "#FFFFFF90",
    x: TEXT_X,
    y: 1 + i * 7,
  }));
}

const idsOf = (view: View) => sceneryElements(view).map((element) => (element as DisplayElement).id);

let wanted: View | undefined;
let shown: View | undefined;
let sending = false;

async function send(view: View): Promise<void> {
  const changedScenery = JSON.stringify(view.scenery) !== JSON.stringify(shown?.scenery);
  const elements: Elements = [];

  if (shown && changedScenery) {
    const next = idsOf(view);
    const gone = idsOf(shown).filter((id) => !next.includes(id));
    if (gone.length > 0) await device.DisplayClear({ application_name: APP, element_ids: gone });
  }
  if (changedScenery) elements.push(...sceneryElements(view));
  if (view.panel !== shown?.panel) elements.push({ id: "panel", type: "xpmbitmap", data: view.panel, x: 0, y: 0 });

  if (elements.length > 0) await device.DisplayDraw({ application_name: APP, priority: 50, elements });
}

/** Shows the latest view, one request at a time. A failed draw is sent again with the next call. */
export async function show(view: View): Promise<void> {
  wanted = view;
  if (sending) return;
  sending = true;
  try {
    while (wanted) {
      const next = wanted;
      wanted = undefined;
      await send(next);
      shown = next;
    }
  } catch (err) {
    shown = undefined;
    console.error(`${APP}: draw failed: ${errorText(err)}`);
  } finally {
    sending = false;
  }
}
