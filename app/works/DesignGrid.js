'use client';
import { useMemo, useState } from 'react';
import Image from 'next/image';
import { designCover } from '@/lib/workCategories';

// Graphic design work: thumbnail grid, filterable by design type.
// Clicking a design opens its PDF (or the full image if there is no PDF).
export default function DesignGrid({ designs }) {
  const types = useMemo(() => {
    const seen = new Map();
    for (const d of designs) for (const t of d.designTypes ?? []) seen.set(t, (seen.get(t) ?? 0) + 1);
    return [...seen.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  }, [designs]);
  const [active, setActive] = useState('All');
  const shown = active === 'All' ? designs : designs.filter((d) => d.designTypes?.includes(active));

  return (
    <>
      {types.length > 1 && (
        <div className="wk-switch" role="tablist" aria-label="Design types">
          {['All', ...types].map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={active === t}
              className={`wk-chip ${active === t ? 'wk-chip-active' : ''}`}
              onClick={() => setActive(t)}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      <ul className="wk-designs">
        {shown.map((d) => {
          const cover = designCover(d);
          const href = d.pdf || cover;
          return (
            <li key={d._id} className="wk-design">
              <a href={href} target="_blank" rel="noopener noreferrer" className="wk-design-link">
                <span className="wk-design-thumb">
                  {cover ? (
                    <Image src={cover} alt={d.title} fill sizes="(max-width: 720px) 50vw, 340px" style={{ objectFit: 'cover' }} />
                  ) : (
                    <span className="wk-design-noimg">No preview</span>
                  )}
                  {d.pdf && <span className="wk-design-badge">PDF</span>}
                </span>
                <span className="wk-design-body">
                  <span className="wk-design-title">{d.title}</span>
                  {d.designTypes?.length > 0 && (
                    <span className="wk-design-types">{d.designTypes.join(' · ')}</span>
                  )}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </>
  );
}
