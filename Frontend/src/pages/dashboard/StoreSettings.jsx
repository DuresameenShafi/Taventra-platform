import { useState } from 'react';
import { Copy, ExternalLink, Globe, EyeOff, CheckCircle2, Circle, Trash2 } from 'lucide-react';
import { useBusiness } from '../../context/BusinessContext';
import { useToast } from '../../context/ToastContext';
import useAsync from '../../hooks/useAsync';
import { getProducts, updateStoreSettings, updateStoreBranding } from '../../services/api';
import { prepareImage } from '../../utils/image';
import { readableOn } from '../../utils/color';
import { required, minLength, email, phone, validateAll } from '../../utils/validators';
import PageHeader from '../../components/dashboard/PageHeader';
import StatusBadge from '../../components/dashboard/StatusBadge';
import FormField from '../../components/common/FormField';
import Button from '../../components/common/Button';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import '../../components/dashboard/Dashboard.css';
import './StoreSettings.css';

const rules = {
  name: [required('Enter your business name.'), minLength(2)],
  description: [required('Describe your business.'), minLength(10, 'Write at least 10 characters.')],
  contactEmail: [required('Enter a contact email.'), email()],
  contactPhone: [required('Enter a contact number.'), phone()],
};
const TAGLINE_MAX = 120, PROMO_MAX = 80;
const LOGO = { maxSide: 256, mime: 'image/png' };
const BANNER = { maxSide: 1400, mime: 'image/jpeg', quality: 0.8 };

function StoreForm({ business: b }) {
  const { refresh } = useBusiness();
  const { notify } = useToast();
  const s = b.storeSettings;
  const published = !!s.published;
  const { data: products } = useAsync(() => getProducts(b.id), [b.id]);
  const activeCount = (products || []).filter((p) => p.status === 'active').length;

  const [f, setF] = useState(() => ({
    name: b.name, description: b.description, address: b.address || '', logo: b.logo || '',
    brandColor: s.brandColor || '#0f4c3a', tagline: s.tagline || '', banner: s.banner || '', promoText: s.promoText || '',
    contactEmail: s.contactEmail || b.email, contactPhone: s.contactPhone || b.phone,
  }));
  const [errors, setErrors] = useState({});
  const [imgErr, setImgErr] = useState({});
  const [saving, setSaving] = useState(false);
  const [pubBusy, setPubBusy] = useState(false);
  const [confirm, setConfirm] = useState(null); // 'unpublish' | 'publish-empty'
  const set = (k, v) => { setF((x) => ({ ...x, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };
  const onChange = (e) => set(e.target.name, e.target.value);
  const url = `${window.location.origin}/store/${b.slug}`;

  const pickImage = (key, opts) => async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // lets the owner re-pick the same file later
    if (!file) return;
    setImgErr((x) => ({ ...x, [key]: '' }));
    try { set(key, await prepareImage(file, opts)); } catch (err) { setImgErr((x) => ({ ...x, [key]: err.message })); }
  };

  const save = async (e) => {
    e.preventDefault();
    const errs = validateAll(f, rules);
    if (f.tagline.length > TAGLINE_MAX) errs.tagline = `Keep it under ${TAGLINE_MAX} characters.`;
    if (f.promoText.length > PROMO_MAX) errs.promoText = `Keep it under ${PROMO_MAX} characters.`;
    setErrors(errs);
    if (Object.keys(errs).length) return notify('Fix the highlighted fields and save again.', 'error');
    setSaving(true);
    try {
      await updateStoreBranding(b.id, {
        profile: { name: f.name, description: f.description, address: f.address, logo: f.logo },
        settings: { brandColor: f.brandColor, tagline: f.tagline.trim(), banner: f.banner, promoText: f.promoText.trim(), contactEmail: f.contactEmail.trim(), contactPhone: f.contactPhone.trim() },
      });
      await refresh();
      notify('Store settings saved.');
    } catch (err) {
      notify(/quota|storage/i.test(err.name + err.message) ? 'Browser storage is full. Use a smaller banner or remove some product images.' : err.message, 'error');
    } finally { setSaving(false); }
  };

  const setPublished = async (next) => {
    setPubBusy(true);
    try {
      await updateStoreSettings(b.id, { published: next });
      await refresh();
      notify(next ? 'Your store is now live.' : 'Your store is unpublished and hidden from customers.');
    } catch (err) { notify(err.message, 'error'); } finally { setPubBusy(false); setConfirm(null); }
  };
  const requestPublish = () => (activeCount === 0 ? setConfirm('publish-empty') : setPublished(true));
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); notify('Store link copied.'); } catch { notify('Could not copy automatically. Select the link and copy it.', 'error'); }
  };

  const checks = [
    { ok: activeCount > 0, label: 'At least one active product', hint: 'Products set to Draft are hidden from customers.' },
    { ok: !!f.logo, label: 'Logo added' },
    { ok: !!f.tagline.trim(), label: 'Tagline written' },
  ];

  return (
    <>
      <form onSubmit={save} noValidate>
        <PageHeader title="Store settings" subtitle="Publish your store and control how it looks to customers."
          action={<Button type="submit" loading={saving}>Save changes</Button>} />

        <section className="card" aria-labelledby="publish-h">
          <div className="card__head"><h2 id="publish-h">Store status</h2><StatusBadge status={published ? 'Live' : 'Draft'} tone={published ? 'delivered' : 'pending'} /></div>
          <p className="muted">{published ? 'Your store is visible to everyone with the link and accepts orders.' : 'Only you can preview your store. Customers cannot see it or place orders.'}</p>
          <div className="store-url">
            <code>{url}</code>
            <Button type="button" variant="secondary" onClick={copy}><Copy size={16} /> Copy link</Button>
            <a className="btn btn--secondary" href={`/store/${b.slug}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} /> {published ? 'View store' : 'Preview draft'}</a>
          </div>
          <ul className="checklist" aria-label="Store readiness">
            {checks.map((c) => (
              <li key={c.label} className={c.ok ? 'is-ok' : ''}>
                {c.ok ? <CheckCircle2 size={18} aria-hidden="true" /> : <Circle size={18} aria-hidden="true" />}
                <span>{c.label}{!c.ok && c.hint ? <small> {c.hint}</small> : null}</span>
                <span className="visually-hidden">{c.ok ? 'Done' : 'Not done'}</span>
              </li>
            ))}
          </ul>
          {published
            ? <Button type="button" variant="secondary" loading={pubBusy} onClick={() => setConfirm('unpublish')}><EyeOff size={16} /> Unpublish store</Button>
            : <Button type="button" loading={pubBusy} onClick={requestPublish}><Globe size={16} /> Publish store</Button>}
          <p className="muted small">Your store address <strong>/store/{b.slug}</strong> never changes, even if you rename your business.</p>
        </section>

        <div className="store-grid">
          <div>
            <section className="card">
              <h2>Branding</h2>
              <div className="upload">
                <FormField label="Logo" name="logo-file" type="file" accept="image/*" onChange={pickImage('logo', LOGO)} error={imgErr.logo} hint="PNG, JPG, WebP or SVG. Resized automatically." />
                {f.logo && <div className="upload__preview"><img src={f.logo} alt="Logo preview" /><button type="button" className="link-btn upload__remove" onClick={() => set('logo', '')}><Trash2 size={14} /> Remove logo</button></div>}
              </div>
              <div className="field"><label htmlFor="brandColor">Brand color</label><input id="brandColor" name="brandColor" type="color" value={f.brandColor} onChange={onChange} /><span className="field__hint">Used for buttons, links and the header of your store. Text color adjusts automatically.</span></div>
              <FormField label="Tagline" name="tagline" value={f.tagline} onChange={onChange} error={errors.tagline} maxLength={TAGLINE_MAX + 20} hint={`Shown on your store's home page. ${f.tagline.length}/${TAGLINE_MAX}`} />
              <div className="upload">
                <FormField label="Banner image" name="banner-file" type="file" accept="image/*" onChange={pickImage('banner', BANNER)} error={imgErr.banner} hint="Wide image for the top of your home page. Optional." />
                {f.banner && <div className="upload__preview upload__preview--wide"><img src={f.banner} alt="Banner preview" /><button type="button" className="link-btn upload__remove" onClick={() => set('banner', '')}><Trash2 size={14} /> Remove banner</button></div>}
              </div>
              <FormField label="Promotion headline" name="promoText" value={f.promoText} onChange={onChange} error={errors.promoText} hint={`Optional. Replaces the default promo bar on your home page. ${f.promoText.length}/${PROMO_MAX}`} />
            </section>

            <section className="card">
              <h2>Business details</h2>
              <FormField label="Business name" name="name" value={f.name} onChange={onChange} error={errors.name} />
              <FormField as="textarea" label="Description" name="description" value={f.description} onChange={onChange} error={errors.description} hint="Shown in your store footer and used by your AI assistant." />
              <FormField label="Address (optional)" name="address" value={f.address} onChange={onChange} />
              <div className="form-row">
                <FormField label="Contact email" name="contactEmail" type="email" value={f.contactEmail} onChange={onChange} error={errors.contactEmail} />
                <FormField label="Contact phone" name="contactPhone" type="tel" value={f.contactPhone} onChange={onChange} error={errors.contactPhone} />
              </div>
            </section>
          </div>

          <aside>
            <section className="card store-preview-card">
              <h2>Preview</h2>
              <div className="store-preview" style={{ '--brand': f.brandColor, '--brand-contrast': readableOn(f.brandColor) }} aria-hidden="true">
                <div className="store-preview__bar">{f.logo && <img src={f.logo} alt="" />}<strong>{f.name || 'Your store'}</strong></div>
                <div className="store-preview__hero" style={f.banner ? { backgroundImage: `linear-gradient(rgba(0,0,0,.5),rgba(0,0,0,.5)), url(${f.banner})` } : undefined}>
                  <strong>{f.name || 'Your store'}</strong>
                  <span>{f.tagline || f.description || 'Your tagline appears here'}</span>
                  <i>Shop all products</i>
                </div>
              </div>
              <p className="muted small">Approximate preview. Save, then open your store to see the real thing.</p>
            </section>
          </aside>
        </div>
      </form>

      <ConfirmDialog open={confirm === 'unpublish'} title="Unpublish your store?" confirmLabel="Unpublish" loading={pubBusy}
        message="Customers will no longer be able to visit your store or place orders. Your products and orders are kept, and you can publish again at any time."
        onConfirm={() => setPublished(false)} onCancel={() => setConfirm(null)} />
      <ConfirmDialog open={confirm === 'publish-empty'} title="Publish without products?" confirmLabel="Publish anyway" loading={pubBusy}
        message="You have no active products yet, so customers will see an empty store. You can add products first, or publish now."
        onConfirm={() => setPublished(true)} onCancel={() => setConfirm(null)} />
    </>
  );
}

export default function StoreSettings() {
  const { activeBusiness: b } = useBusiness();
  return <StoreForm key={b.id} business={b} />;
}
