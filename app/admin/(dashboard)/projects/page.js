'use client';
import './page.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { WORK_CATEGORIES, FIELDS, categorize, getCategory, projectImages } from '@/lib/workCategories';
import { CATEGORY_ICONS } from '@/app/components/WorkIcons';
import { resizeImage, uploadImage, uploadPdf } from '@/lib/uploadImage';

// ─── Form state helpers ─────────────────────────────────────────────────────

const MAX_IMAGE_MB = 10;

const emptyForm = (slug = '') => ({
  slug,
  title: '',
  description: '',
  role: '',
  tools: '',
  images: [],
  link: '',
  source: '',
  playStore: '',
  appStore: '',
  download: '',
  platforms: [],
  designTypes: [],
  thumbnail: '',
  pdf: '',
});

// Project document → form state
function toForm(p) {
  return {
    ...emptyForm(categorize(p.category)),
    _id: p._id,
    title: p.title ?? '',
    description: p.description ?? '',
    role: p.role ?? '',
    tools: (p.tools ?? []).join(', '),
    images: p.images ?? [],
    link: p.link ?? '',
    source: p.links?.source ?? '',
    playStore: p.links?.playStore ?? '',
    appStore: p.links?.appStore ?? '',
    download: p.links?.download ?? '',
    platforms: p.platforms ?? [],
    designTypes: p.designTypes ?? [],
    thumbnail: p.thumbnail ?? '',
    pdf: p.pdf ?? '',
  };
}

// Form state → API payload (server keeps only the category's fields)
function toPayload(f) {
  const cat = getCategory(f.slug);
  return {
    ...(f._id && { id: f._id }),
    title: f.title,
    category: cat.label,
    description: f.description,
    role: f.role,
    tools: f.tools,
    images: f.images,
    link: f.link,
    platforms: f.platforms,
    designTypes: f.designTypes,
    thumbnail: f.thumbnail,
    pdf: f.pdf,
    links: { source: f.source, playStore: f.playStore, appStore: f.appStore, download: f.download },
  };
}

const fileName = (url) => decodeURIComponent(url.split('/').pop()?.split('?')[0] ?? 'file.pdf');

// ─── Small field components ─────────────────────────────────────────────────

function Field({ label, hint, required, children }) {
  return (
    <label className="ap-field">
      <span className="ap-label">
        {label}
        {required && <em> *</em>}
        {hint && <small>{hint}</small>}
      </span>
      {children}
    </label>
  );
}

/** Toggle chips; optionally lets the admin add their own value. */
function ChipSelect({ options, value, onChange, allowCustom }) {
  const [custom, setCustom] = useState('');
  const all = [...options, ...value.filter((v) => !options.includes(v))];
  const toggle = (v) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  const addCustom = () => {
    const v = custom.trim();
    if (v && !value.includes(v)) onChange([...value, v]);
    setCustom('');
  };
  return (
    <div className="ap-chips-wrap">
      <div className="ap-chips">
        {all.map((o) => (
          <button
            type="button"
            key={o}
            className={`ap-chip ${value.includes(o) ? 'is-on' : ''}`}
            aria-pressed={value.includes(o)}
            onClick={() => toggle(o)}
          >
            {value.includes(o) && <i className="fa-solid fa-check" />}
            {o}
          </button>
        ))}
      </div>
      {allowCustom && (
        <div className="ap-custom">
          <input
            value={custom}
            placeholder="Add another type…"
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); addCustom(); }
            }}
          />
          <button type="button" className="modern-btn secondary ap-small-btn" onClick={addCustom}>Add</button>
        </div>
      )}
    </div>
  );
}

/** Single image (e.g. the design thumbnail). */
function SingleImage({ value, onChange, onError, busy, setBusy }) {
  const ref = useRef(null);
  const pick = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return onError('Thumbnail must be an image');
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) return onError(`Image is larger than ${MAX_IMAGE_MB} MB`);
    setBusy(true);
    try {
      const blob = await resizeImage(file, 1600, 0.85);
      onChange(await uploadImage(blob, { folder: 'portfolio_designs', name: file.name }));
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = '';
    }
  };
  return (
    <div
      className={`ap-drop ap-drop-single ${value ? 'has-file' : ''}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}
    >
      {value ? (
        <div className="ap-thumb-preview">
          <Image src={value} alt="Thumbnail" fill sizes="320px" style={{ objectFit: 'cover' }} />
        </div>
      ) : (
        <div className="ap-drop-empty">
          <i className="fa-regular fa-image" />
          <span>{busy ? 'Uploading…' : 'Drop an image or browse'}</span>
          <small>JPG / PNG / WebP · up to {MAX_IMAGE_MB} MB · resized to 1600px</small>
        </div>
      )}
      <div className="ap-drop-actions">
        <button type="button" className="modern-btn secondary ap-small-btn" disabled={busy} onClick={() => ref.current?.click()}>
          {value ? 'Replace' : 'Browse'}
        </button>
        {value && (
          <button type="button" className="modern-btn secondary ap-small-btn" onClick={() => onChange('')}>Remove</button>
        )}
      </div>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files[0])} />
    </div>
  );
}

/** PDF upload (direct to Cloudinary, with progress). */
function PdfUpload({ value, onChange, onError, busy, setBusy }) {
  const ref = useRef(null);
  const [progress, setProgress] = useState(0);
  const pick = async (file) => {
    if (!file) return;
    setBusy(true);
    setProgress(0);
    try {
      onChange(await uploadPdf(file, { onProgress: setProgress }));
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = '';
    }
  };
  return (
    <div
      className={`ap-drop ap-drop-pdf ${value ? 'has-file' : ''}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}
    >
      <div className="ap-pdf-row">
        <i className="fa-regular fa-file-pdf ap-pdf-icon" />
        <div className="ap-pdf-info">
          {busy ? (
            <>
              <span>Uploading… {Math.round(progress * 100)}%</span>
              <span className="ap-progress"><span style={{ width: `${progress * 100}%` }} /></span>
            </>
          ) : value ? (
            <>
              <span className="ap-pdf-name">{fileName(value)}</span>
              <a href={value} target="_blank" rel="noopener noreferrer">Open PDF ↗</a>
            </>
          ) : (
            <>
              <span>Drop a PDF or browse</span>
              <small>Up to 10 MB · uploaded straight to Cloudinary</small>
            </>
          )}
        </div>
        <div className="ap-drop-actions">
          <button type="button" className="modern-btn secondary ap-small-btn" disabled={busy} onClick={() => ref.current?.click()}>
            {value ? 'Replace' : 'Browse'}
          </button>
          {value && !busy && (
            <button type="button" className="modern-btn secondary ap-small-btn" onClick={() => onChange('')}>Remove</button>
          )}
        </div>
      </div>
      <input ref={ref} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => pick(e.target.files[0])} />
    </div>
  );
}

/** Multiple screenshots. */
function ImagesUpload({ value, onChange, onError, busy, setBusy }) {
  const ref = useRef(null);
  const pick = async (files) => {
    const list = Array.from(files ?? []);
    if (!list.length) return;
    const ok = [];
    for (const f of list) {
      if (!f.type.startsWith('image/')) onError(`"${f.name}" is not an image`);
      else if (f.size > MAX_IMAGE_MB * 1024 * 1024) onError(`"${f.name}" is larger than ${MAX_IMAGE_MB} MB`);
      else ok.push(f);
    }
    if (!ok.length) return;
    setBusy(true);
    try {
      const urls = await Promise.all(
        ok.map(async (f) => uploadImage(await resizeImage(f, 1600, 0.82), { folder: 'portfolio_projects', name: f.name }))
      );
      onChange([...value, ...urls]);
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = '';
    }
  };
  const move = (i, d) => {
    const next = [...value];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div>
      <div
        className="ap-drop"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files); }}
        onClick={() => !busy && ref.current?.click()}
        role="button"
        tabIndex={0}
      >
        <div className="ap-drop-empty">
          <i className="fa-regular fa-images" />
          <span>{busy ? 'Uploading…' : 'Drop screenshots or click to browse'}</span>
          <small>Up to {MAX_IMAGE_MB} MB each · resized to 1600px · first one is the cover</small>
        </div>
        <input ref={ref} type="file" accept="image/*" multiple hidden onChange={(e) => pick(e.target.files)} />
      </div>
      {value.length > 0 && (
        <ul className="ap-gallery">
          {value.map((src, i) => (
            <li key={src + i} className="ap-gallery-item">
              <Image src={src} alt="" fill sizes="120px" style={{ objectFit: 'cover' }} />
              {i === 0 && <span className="ap-cover-badge">Cover</span>}
              <div className="ap-gallery-tools">
                <button type="button" aria-label="Move left" onClick={() => move(i, -1)} disabled={i === 0}>‹</button>
                <button type="button" aria-label="Remove" onClick={() => onChange(value.filter((_, k) => k !== i))}>✕</button>
                <button type="button" aria-label="Move right" onClick={() => move(i, 1)} disabled={i === value.length - 1}>›</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ─── Page ───────────────────────────────────────────────────────────────────

export default function AdminProjects() {
  const [projects, setProjects] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [busy, setBusy] = useState(false);       // an upload is running
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);       // { type, msg }
  const [filter, setFilter] = useState('all');
  const [toDelete, setToDelete] = useState(null);
  const formRef = useRef(null);

  useEffect(() => {
    fetch('/api/projects')
      .then((r) => r.json())
      .then((d) => setProjects(Array.isArray(d) ? d : []))
      .finally(() => setLoaded(true));
  }, []);

  const notify = (type, msg) => {
    setToast({ type, msg });
    setTimeout(() => setToast((t) => (t?.msg === msg ? null : t)), 5000);
  };
  const onError = (msg) => notify('error', msg);
  const set = (key) => (v) => setForm((f) => ({ ...f, [key]: v?.target ? v.target.value : v }));

  const cat = getCategory(form.slug);
  const editing = Boolean(form._id);

  const counts = useMemo(() => {
    const c = Object.fromEntries(WORK_CATEGORIES.map((x) => [x.slug, 0]));
    for (const p of projects) c[categorize(p.category)] += 1;
    return c;
  }, [projects]);

  const visible = filter === 'all' ? projects : projects.filter((p) => categorize(p.category) === filter);

  const chooseCategory = (slug) => setForm((f) => ({ ...f, slug }));

  const startEdit = (p) => {
    setForm(toForm(p));
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const reset = () => setForm(emptyForm());

  const submit = async (e) => {
    e.preventDefault();
    if (!cat) return onError('Choose a category first');
    if (cat.fields.includes('thumbnail') && !form.thumbnail) return onError('Add a thumbnail image');
    setSaving(true);
    try {
      const res = await fetch('/api/projects', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(toPayload(form)),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save');
      setProjects((list) => (editing ? list.map((p) => (p._id === data._id ? data : p)) : [data, ...list]));
      notify('success', editing ? 'Project updated' : 'Project added');
      reset();
    } catch (err) {
      onError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    const p = toDelete;
    setToDelete(null);
    const before = projects;
    setProjects((list) => list.filter((x) => x._id !== p._id));
    if (form._id === p._id) reset();
    const res = await fetch(`/api/projects?id=${p._id}`, { method: 'DELETE' });
    if (!res.ok) {
      setProjects(before);
      onError('Delete failed');
    }
  };

  // Renders one field from the category config
  const renderField = (key) => {
    const def = FIELDS[key];
    const common = { onError, busy, setBusy };
    switch (def.type) {
      case 'textarea':
        return (
          <Field key={key} label={def.label}>
            <textarea rows={5} value={form[key]} onChange={set(key)} placeholder="What it is, what you did, the result…" />
          </Field>
        );
      case 'tags':
        return (
          <Field key={key} label={def.label} hint="comma separated">
            <input value={form[key]} onChange={set(key)} placeholder={def.placeholder} />
          </Field>
        );
      case 'url':
        return (
          <Field key={key} label={def.label}>
            <input type="url" inputMode="url" value={form[key]} onChange={set(key)} placeholder={def.placeholder} />
          </Field>
        );
      case 'multi':
        return (
          <Field key={key} label={def.label} hint={def.allowCustom ? 'pick any, or add your own' : 'pick all that apply'}>
            <ChipSelect options={cat.options?.[key] ?? []} value={form[key]} onChange={set(key)} allowCustom={def.allowCustom} />
          </Field>
        );
      case 'images':
        return (
          <Field key={key} label={def.label}>
            <ImagesUpload value={form.images} onChange={set('images')} {...common} />
          </Field>
        );
      case 'image':
        return (
          <Field key={key} label={def.label} required={def.required} hint="shown on the Work page">
            <SingleImage value={form[key]} onChange={set(key)} {...common} />
          </Field>
        );
      case 'pdf':
        return (
          <Field key={key} label={def.label} hint="opens when visitors click the design">
            <PdfUpload value={form[key]} onChange={set(key)} {...common} />
          </Field>
        );
      default:
        return (
          <Field key={key} label={def.label}>
            <input value={form[key]} onChange={set(key)} placeholder={def.placeholder} />
          </Field>
        );
    }
  };

  // Group short URL fields into a two-column block
  const urlKeys = cat ? cat.fields.filter((k) => FIELDS[k].type === 'url') : [];
  const otherKeys = cat ? cat.fields.filter((k) => FIELDS[k].type !== 'url') : [];

  return (
    <div className="ap-layout">
      {toast && (
        <div className={`ap-toast ap-toast-${toast.type}`} role="status">
          <i className={`fa-solid ${toast.type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-check'}`} />
          <span>{toast.msg}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss">✕</button>
        </div>
      )}

      {/* ── Form ── */}
      <section className="ap-panel" ref={formRef}>
        <header className="ap-panel-head">
          <h2>{editing ? 'Edit project' : 'Add project'}</h2>
          {editing && (
            <button type="button" className="modern-btn secondary ap-small-btn" onClick={reset}>Cancel edit</button>
          )}
        </header>

        <p className="ap-step ap-step-first">1 · Category</p>
        <div className="ap-cats" role="radiogroup" aria-label="Category">
          {WORK_CATEGORIES.map((c) => {
            const Icon = CATEGORY_ICONS[c.slug];
            const on = form.slug === c.slug;
            return (
              <button
                type="button"
                key={c.slug}
                role="radio"
                aria-checked={on}
                className={`ap-cat ${on ? 'is-on' : ''}`}
                onClick={() => chooseCategory(c.slug)}
              >
                <Icon />
                <span>{c.label}</span>
              </button>
            );
          })}
        </div>

        {!cat ? (
          <p className="ap-hint-empty">Choose a category to see its fields.</p>
        ) : (
          <form onSubmit={submit} className="ap-form">
            <p className="ap-step">2 · Details</p>
            <Field label="Title" required>
              <input value={form.title} onChange={set('title')} required placeholder={cat.slug === 'graphic-design' ? 'e.g. Café rebrand' : 'e.g. Portfolio CMS'} />
            </Field>

            {otherKeys.map(renderField)}

            {urlKeys.length > 0 && (
              <>
                <p className="ap-step">3 · Links</p>
                <div className="ap-grid-2">{urlKeys.map(renderField)}</div>
              </>
            )}

            <div className="ap-actions">
              {editing && (
                <button type="button" className="modern-btn secondary" onClick={reset}>Cancel</button>
              )}
              <button type="submit" className="modern-btn" disabled={saving || busy}>
                {busy ? 'Waiting for upload…' : saving ? 'Saving…' : editing ? 'Save changes' : `Add to ${cat.label}`}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* ── List ── */}
      <section className="ap-panel">
        <header className="ap-panel-head">
          <h2>Projects <span className="ap-count">{projects.length}</span></h2>
        </header>

        <div className="ap-filter">
          <button type="button" className={`ap-chip ${filter === 'all' ? 'is-on' : ''}`} onClick={() => setFilter('all')}>
            All · {projects.length}
          </button>
          {WORK_CATEGORIES.map((c) => (
            <button
              type="button"
              key={c.slug}
              className={`ap-chip ${filter === c.slug ? 'is-on' : ''}`}
              onClick={() => setFilter(c.slug)}
            >
              {c.label} · {counts[c.slug]}
            </button>
          ))}
        </div>

        {!loaded ? (
          <ul className="ap-list">
            {[0, 1, 2].map((i) => <li key={i} className="skeleton ap-item-skeleton" />)}
          </ul>
        ) : visible.length === 0 ? (
          <p className="ap-hint-empty">No projects here yet.</p>
        ) : (
          <ul className="ap-list">
            {visible.map((p) => {
              const c = getCategory(categorize(p.category));
              const cover = projectImages(p)[0];
              const meta =
                c.slug === 'graphic-design'
                  ? (p.designTypes ?? []).join(' · ') || 'Graphic design'
                  : [p.role, (p.platforms ?? []).join(', ')].filter(Boolean).join(' · ') || c.label;
              return (
                <li key={p._id} className={`ap-item ${form._id === p._id ? 'is-editing' : ''}`}>
                  <div className="ap-item-thumb">
                    {cover ? (
                      <Image src={cover} alt="" fill sizes="64px" style={{ objectFit: 'cover' }} />
                    ) : (
                      <i className="fa-regular fa-image" />
                    )}
                  </div>
                  <div className="ap-item-info">
                    <strong>{p.title}</strong>
                    <span className="ap-item-cat">{c.label}</span>
                    <span className="ap-item-meta">{meta}</span>
                  </div>
                  <div className="ap-item-actions">
                    {p.pdf && (
                      <a href={p.pdf} target="_blank" rel="noopener noreferrer" aria-label="Open PDF" title="Open PDF">
                        <i className="fa-regular fa-file-pdf" />
                      </a>
                    )}
                    <button type="button" onClick={() => startEdit(p)} aria-label={`Edit ${p.title}`} title="Edit">
                      <i className="fa-solid fa-pen" />
                    </button>
                    <button type="button" className="is-danger" onClick={() => setToDelete(p)} aria-label={`Delete ${p.title}`} title="Delete">
                      <i className="fa-solid fa-trash-can" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {toDelete && (
        <div className="ap-modal-overlay" onClick={() => setToDelete(null)}>
          <div className="ap-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h3>Delete “{toDelete.title}”?</h3>
            <p>It will be removed from your portfolio. Uploaded files stay in Cloudinary.</p>
            <div className="ap-actions">
              <button type="button" className="modern-btn secondary" onClick={() => setToDelete(null)}>Keep it</button>
              <button type="button" className="modern-btn ap-danger-btn" onClick={confirmDelete}>Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
