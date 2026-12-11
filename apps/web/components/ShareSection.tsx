'use client';

import type { SessionAnalysis } from '@wave-tally/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Units } from '@/lib/format';
import {
  cardData,
  drawCard,
  FORMATS,
  loadKit,
  TEMPLATES,
  type CardData,
  type CardKit,
  type Format,
  type Template,
} from '@/lib/share-card';

/** Renders one card into a canvas at `scale` of its 1080-wide output size. */
function useCard(
  ref: React.RefObject<HTMLCanvasElement | null>,
  template: Template,
  format: Format,
  data: CardData,
  kit: CardKit | null,
  scale = 1,
) {
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !kit) return;
    const f = FORMATS.find((x) => x.id === format)!;
    canvas.width = Math.round(f.w * scale);
    canvas.height = Math.round(f.h * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drawCard(ctx, template, format, data, kit);
  }, [ref, template, format, data, kit, scale]);
}

function Thumb({
  template,
  format,
  data,
  kit,
}: {
  template: Template;
  format: Format;
  data: CardData;
  kit: CardKit | null;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useCard(ref, template, format, data, kit, 0.2);
  return <canvas ref={ref} aria-hidden className="block h-auto w-full rounded-s border-2 border-line" />;
}

function isoDay(t: number) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Share: Instagram-sized session images in several templates, made in the browser and saved or shared. */
export default function ShareSection({
  analysis,
  name,
  units,
}: {
  analysis: SessionAnalysis;
  name: string;
  units: Units;
}) {
  const [template, setTemplate] = useState<Template>('tally');
  const [format, setFormat] = useState<Format>('story');
  const [title, setTitle] = useState(name);
  const [kit, setKit] = useState<CardKit | null>(null);
  const [failed, setFailed] = useState(false);
  // This page only renders in the browser (SessionView), so navigator is available here.
  const [canShare] = useState(() => {
    const probe = new File([''], 'probe.png', { type: 'image/png' });
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [probe] });
  });
  const [busy, setBusy] = useState(false);
  const preview = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    loadKit().then(setKit, () => setFailed(true));
  }, []);

  const data = useMemo(() => cardData(analysis, title, units), [analysis, title, units]);
  useCard(preview, template, format, data, kit);

  const f = FORMATS.find((x) => x.id === format)!;
  const filename = `wave-tally-${isoDay(analysis.summary.start)}-${template}-${format}.png`;

  async function toFile() {
    if (!kit) return null;
    // Draw a fresh full-size copy rather than trusting the preview's current frame.
    const canvas = document.createElement('canvas');
    canvas.width = f.w;
    canvas.height = f.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    drawCard(ctx, template, format, data, kit);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    return blob && new File([blob], filename, { type: 'image/png' });
  }

  async function download() {
    setBusy(true);
    try {
      const file = await toFile();
      if (!file) return;
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setBusy(false);
    }
  }

  async function share() {
    setBusy(true);
    try {
      const file = await toFile();
      if (file) await navigator.share({ files: [file] });
    } catch {
      // Cancelled from the share sheet: nothing to do.
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="share" aria-labelledby="share-heading" className="tile scroll-mt-6 p-5 sm:p-6">
      <h2 id="share-heading" className="display-m">
        Share
      </h2>
      <p className="body-s mt-1 text-ink-muted">
        Sized for Instagram. The image is made in your browser and downloaded to your device.
      </p>

      <div className="mt-5 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="flex items-start justify-center rounded-m bg-foam p-4">
          {failed ? (
            <p className="body-s self-center">Couldn’t prepare the image. Try reloading the page.</p>
          ) : (
            <canvas
              ref={preview}
              role="img"
              aria-label={`${TEMPLATES.find((t) => t.id === template)!.name} card, ${f.name.toLowerCase()} size: ${data.count} waves`}
              className="block h-auto max-h-[70vh] w-auto max-w-full rounded-s border-2 border-line"
              style={{ aspectRatio: `${f.w} / ${f.h}` }}
            />
          )}
        </div>

        <div className="space-y-5">
          <fieldset>
            <legend className="label uppercase text-ink-muted">Template</legend>
            <div className="mt-2 grid grid-cols-3 gap-3">
              {TEMPLATES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTemplate(t.id)}
                  aria-pressed={template === t.id}
                  title={t.hint}
                  className={`focus-ring rounded-m border-2 p-1.5 text-left ${template === t.id ? 'border-line bg-ink text-foam' : 'border-transparent hover:border-line'}`}
                >
                  <Thumb template={t.id} format={format} data={data} kit={kit} />
                  <span className="body-s mt-1.5 block text-center font-semibold">{t.name}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="label uppercase text-ink-muted">Size</legend>
            <div role="group" className="mt-2 flex overflow-hidden rounded-m border-2 border-line">
              {FORMATS.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => setFormat(x.id)}
                  aria-pressed={format === x.id}
                  className={`focus-ring body-s min-h-11 flex-1 px-2 font-semibold ${format === x.id ? 'bg-ink text-foam' : 'hover:bg-foam'}`}
                >
                  {x.name} <span className="mono font-normal opacity-80">{x.ratio}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <label className="block">
            <span className="label uppercase text-ink-muted">Title on the card</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={40}
              placeholder="Spot or session name"
              className="focus-ring body mt-2 block min-h-11 w-full rounded-m border-2 border-line bg-paper px-3"
            />
          </label>

          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={download} disabled={!kit || busy} className="btn btn-primary">
              Save
            </button>
            {canShare && (
              <button type="button" onClick={share} disabled={!kit || busy} className="btn btn-secondary">
                Share…
              </button>
            )}
          </div>
          <p className="body-s text-ink-muted">
            {f.w} × {f.h} px PNG.{' '}
            {canShare
              ? 'Use Share to send it straight to Instagram.'
              : 'On your phone, Share sends it straight to Instagram.'}
          </p>
        </div>
      </div>
    </section>
  );
}
