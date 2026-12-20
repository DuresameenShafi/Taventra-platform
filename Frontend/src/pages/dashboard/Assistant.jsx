import { useState } from 'react';
import { Plus, Trash2, MessageCircle } from 'lucide-react';
import { useBusiness } from '../../context/BusinessContext';
import { useToast } from '../../context/ToastContext';
import { updateChatbotConfig } from '../../services/api';
import { readableOn } from '../../utils/color';
import PageHeader from '../../components/dashboard/PageHeader';
import FormField from '../../components/common/FormField';
import Button from '../../components/common/Button';
import '../../components/dashboard/Dashboard.css';
import './Assistant.css';

const MAX_FAQ = 20, MAX_SUG = 6;
let n = 0;
const toForm = (b) => {
  const c = b.chatbotConfig;
  return {
    enabled: !!c.enabled, name: c.name || '', welcomeMessage: c.welcomeMessage || '', about: c.about || b.description,
    faqs: (c.faqs || []).map((f) => ({ ...f })), suggested: (c.suggestedQuestions || []).map((q) => ({ id: `s${n++}`, q })),
    position: c.appearance?.position || 'right', color: c.appearance?.color || '#0f4c3a',
  };
};

function AssistantForm({ business: b }) {
  const { refresh } = useBusiness();
  const { notify } = useToast();
  const [f, setF] = useState(() => toForm(b));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k, v) => { setF((s) => ({ ...s, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };

  const save = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!f.name.trim()) errs.name = 'Give your assistant a name.';
    if (!f.welcomeMessage.trim()) errs.welcomeMessage = 'Write a welcome message.';
    const faqErr = {};
    f.faqs.forEach((q, i) => { if (!!q.question.trim() !== !!q.answer.trim()) faqErr[i] = 'Fill in both the question and the answer, or remove this entry.'; });
    if (Object.keys(faqErr).length) errs.faqs = faqErr;
    setErrors(errs);
    if (Object.keys(errs).length) return notify('Fix the highlighted fields and save again.', 'error');
    setSaving(true);
    try {
      await updateChatbotConfig(b.id, {
        enabled: f.enabled, name: f.name.trim(), welcomeMessage: f.welcomeMessage.trim(), about: f.about.trim(),
        faqs: f.faqs.filter((q) => q.question.trim()).map((q) => ({ id: q.id, question: q.question.trim(), answer: q.answer.trim() })),
        suggestedQuestions: f.suggested.map((s) => s.q.trim()).filter(Boolean),
        appearance: { position: f.position, color: f.color },
      });
      await refresh();
      notify('Assistant settings saved.');
    } catch (err) { notify(err.message, 'error'); } finally { setSaving(false); }
  };

  return (
    <form onSubmit={save} noValidate>
      <PageHeader title="AI assistant" subtitle="The chat assistant customers see on your store."
        action={<Button type="submit" loading={saving}>Save changes</Button>} />
      <p className="form-alert form-alert--info">This is a demo assistant. It answers from your products and the FAQs below, and does not use a real AI model yet. It never invents delivery, payment or return policies. If a question isn't covered, it points customers to your contact details.</p>

      <div className="assist-grid">
        <div>
          <section className="card">
            <h2>General</h2>
            <label className="check"><input type="checkbox" checked={f.enabled} onChange={(e) => set('enabled', e.target.checked)} /> Show the assistant on my store</label>
            <FormField label="Assistant name" name="name" value={f.name} onChange={(e) => set('name', e.target.value)} error={errors.name} />
            <FormField as="textarea" label="Welcome message" name="welcome" value={f.welcomeMessage} onChange={(e) => set('welcomeMessage', e.target.value)} error={errors.welcomeMessage} />
            <FormField as="textarea" label="About your business" name="about" value={f.about} onChange={(e) => set('about', e.target.value)} hint="Used when a customer asks about your store." />
          </section>

          <section className="card">
            <div className="card__head"><h2>Frequently asked questions</h2>
              <Button type="button" variant="secondary" disabled={f.faqs.length >= MAX_FAQ} onClick={() => set('faqs', [...f.faqs, { id: `f${Date.now()}${n++}`, question: '', answer: '' }])}><Plus size={16} /> Add FAQ</Button></div>
            <p className="muted small">Add answers about delivery, payment, returns and customization. The assistant uses these word for word.</p>
            {f.faqs.length === 0 && <p className="muted">No FAQs yet. Without them, the assistant will send those questions to your contact details.</p>}
            {f.faqs.map((q, i) => (
              <div className="faq" key={q.id}>
                <FormField label={`Question ${i + 1}`} name={`faq-q-${q.id}`} value={q.question} onChange={(e) => set('faqs', f.faqs.map((x, j) => (j === i ? { ...x, question: e.target.value } : x)))} error={errors.faqs?.[i]} />
                <FormField as="textarea" label="Answer" name={`faq-a-${q.id}`} value={q.answer} onChange={(e) => set('faqs', f.faqs.map((x, j) => (j === i ? { ...x, answer: e.target.value } : x)))} />
                <button type="button" className="link-btn faq__remove" onClick={() => set('faqs', f.faqs.filter((_, j) => j !== i))}><Trash2 size={14} /> Remove FAQ {i + 1}</button>
              </div>
            ))}
          </section>

          <section className="card">
            <div className="card__head"><h2>Suggested questions</h2>
              <Button type="button" variant="secondary" disabled={f.suggested.length >= MAX_SUG} onClick={() => set('suggested', [...f.suggested, { id: `s${n++}`, q: '' }])}><Plus size={16} /> Add</Button></div>
            <p className="muted small">Shown as tappable chips when a customer opens the chat. Up to {MAX_SUG}.</p>
            {f.suggested.map((s, i) => (
              <div className="sug" key={s.id}>
                <input aria-label={`Suggested question ${i + 1}`} value={s.q} onChange={(e) => set('suggested', f.suggested.map((x) => (x.id === s.id ? { ...x, q: e.target.value } : x)))} />
                <button type="button" className="icon-btn icon-btn--danger" aria-label={`Remove suggested question ${i + 1}`} onClick={() => set('suggested', f.suggested.filter((x) => x.id !== s.id))}><Trash2 size={18} /></button>
              </div>
            ))}
          </section>
        </div>

        <aside>
          <section className="card assist-preview">
            <h2>Appearance</h2>
            <FormField as="select" label="Chat button position" name="position" value={f.position} onChange={(e) => set('position', e.target.value)}>
              <option value="right">Bottom right</option><option value="left">Bottom left</option>
            </FormField>
            <div className="field"><label htmlFor="color">Assistant color</label><input id="color" type="color" value={f.color} onChange={(e) => set('color', e.target.value)} /></div>
            <div className="mini-chat" aria-hidden="true">
              <div className="mini-chat__head" style={{ background: f.color, color: readableOn(f.color) }}><strong>{f.name || 'Assistant'}</strong><span>Automated assistant</span></div>
              <div className="mini-chat__body"><p>{f.welcomeMessage || 'Welcome message'}</p></div>
              <div className="mini-chat__launcher" style={{ background: f.color, color: readableOn(f.color), [f.position]: 12 }}><MessageCircle size={20} /></div>
            </div>
            <p className="muted small">To try it, open your public store. Stores must be published to be visible.</p>
          </section>
        </aside>
      </div>
    </form>
  );
}

export default function Assistant() {
  const { activeBusiness: b } = useBusiness();
  return <AssistantForm key={b.id} business={b} />;
}
