// Draws the app's state. Elements are replaced by id, so only what changed is sent.
import type { DisplayDrawParams } from "@busy-app/busy-lib";
import { device } from "@shared/device";
import { errorText } from "@shared/errors";
import manifest from "./appmeta/manifest.json";
import { WIDTH, type Bitmaps } from "./temperature.ts";

/** Scenery with the temperature over it, or two short lines of text. */
export type View = { animation: string; temperature: Bitmaps } | { message: [string, string] };

type Element = DisplayDrawParams["elements"][number];

const APP = manifest.id;
const SCREEN_WIDTH = 72;

function elementsOf(view: View): Element[] {
  if ("animation" in view) {
    const x = SCREEN_WIDTH - WIDTH;
    return [
      { id: "scenery", type: "animation", path: view.animation, x: 0, y: 0, z_index: 0, loop: true },
      { id: "outline", type: "xpmbitmap", data: view.temperature.outline, x, y: 0, z_index: 1, opacity: 75 },
      { id: "digits", type: "xpmbitmap", data: view.temperature.digits, x, y: 0, z_index: 2 },
    ];
  }
  return view.message.map((text, i) => ({
    id: `message-${i}`,
    type: "text" as const,
    text,
    font: "small" as const,
    color: i === 0 ? "#FFFFFFFF" : "#FFFFFF90",
    align: "top_mid" as const,
    x: SCREEN_WIDTH / 2,
    y: 1 + i * 7,
  }));
}

let wanted: View | undefined;
let sending = false;
/** What is on the screen: element id to the element as sent. */
let shown = new Map<string, string>();

async function send(view: View): Promise<void> {
  const elements = elementsOf(view);
  const next = new Map(elements.map((element) => [element.id, JSON.stringify(element)]));

  const gone = [...shown.keys()].filter((id) => !next.has(id));
  if (gone.length > 0) await device.DisplayClear({ application_name: APP, element_ids: gone });

  const changed = elements.filter((element) => shown.get(element.id) !== next.get(element.id));
  if (changed.length > 0) await device.DisplayDraw({ application_name: APP, priority: 50, elements: changed });
  shown = next;
}

/** Shows the latest view, one request at a time. After a failure the next call sends everything again. */
export async function show(view: View): Promise<void> {
  wanted = view;
  if (sending) return;
  sending = true;
  try {
    while (wanted) {
      const next = wanted;
      wanted = undefined;
      await send(next);
    }
  } catch (err) {
    shown = new Map();
    console.error(`${APP}: draw failed: ${errorText(err)}`);
  } finally {
    sending = false;
  }
}
