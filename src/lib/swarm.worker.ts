/// <reference lib="webworker" />
import { createEngine, type EngineConfig, type EngineMsg } from './engine';

let engine: ReturnType<typeof createEngine> | null = null;

self.onmessage = (e: MessageEvent) => {
  const m = e.data as { type: 'init'; canvas: OffscreenCanvas; cfg: EngineConfig } | EngineMsg;
  if (m.type === 'init') engine = createEngine(m.canvas, m.cfg);
  else engine?.handle(m);
};
