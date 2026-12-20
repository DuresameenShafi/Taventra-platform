import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useBusiness } from '../../context/BusinessContext';
import { registerBusiness } from '../../services/api';
import { BUSINESS_TYPES } from '../../config/businessTypes';
import { required, minLength, email, phone } from '../../utils/validators';
import useForm from '../../hooks/useForm';
import FormField from '../../components/common/FormField';
import Button from '../../components/common/Button';
import './RegisterBusiness.css';

const rules = {
  name: [required('Enter your business name.'), minLength(2)],
  type: [required('Choose a category.')],
  description: [required('Describe your business.'), minLength(10, 'Write at least 10 characters.')],
  email: [required('Enter a business email.'), email()],
  phone: [required('Enter a contact number.'), phone()],
};
const MAX_LOGO = 300 * 1024;

export default function RegisterBusiness() {
  const { user } = useAuth();
  const { switchBusiness, refresh } = useBusiness();
  const navigate = useNavigate();
  const { values, errors, handleChange, setValue, validate } = useForm(
    { name: '', type: 'ecommerce', description: '', email: '', phone: '', address: '', logo: '' }, rules);
  const [logoError, setLogoError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);

  const onLogo = (e) => {
    const file = e.target.files[0];
    setLogoError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) return setLogoError('Choose an image file (PNG, JPG or SVG).');
    if (file.size > MAX_LOGO) return setLogoError('Logo must be under 300 KB.');
    const reader = new FileReader();
    reader.onload = () => setValue('logo', reader.result);
    reader.readAsDataURL(file);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!validate()) return;
    setLoading(true);
    try {
      const business = await registerBusiness(user.id, values);
      await refresh();
      switchBusiness(business.id);
      navigate(`/onboarding/${business.id}`, { replace: true });
    } catch (err) { setSubmitError(err.message); setLoading(false); }
  };

  return (
    <>
      <h1>Register your business</h1>
      <p>We'll create your dashboard and store link as soon as you submit.</p>
      {submitError && <div className="form-alert" role="alert">{submitError}</div>}
      <form onSubmit={onSubmit} noValidate>
        <FormField label="Business name" name="name" value={values.name} onChange={handleChange} error={errors.name} />
        <FormField as="select" label="Category" name="type" value={values.type} onChange={handleChange} error={errors.type}>
          {Object.values(BUSINESS_TYPES).map((t) => (
            <option key={t.id} value={t.id} disabled={!t.active}>{t.label}{t.active ? '' : ' (coming soon)'}</option>
          ))}
        </FormField>
        <FormField as="textarea" label="Description" name="description" value={values.description} onChange={handleChange} error={errors.description} hint="Shown on your store and used by your AI assistant." />
        <FormField label="Business email" name="email" type="email" value={values.email} onChange={handleChange} error={errors.email} />
        <FormField label="Contact number" name="phone" type="tel" value={values.phone} onChange={handleChange} error={errors.phone} />
        <FormField label="Address (optional)" name="address" value={values.address} onChange={handleChange} />
        <div className="logo-upload">
          <FormField label="Logo (optional)" name="logo-file" type="file" accept="image/*" onChange={onLogo} error={logoError} hint="PNG, JPG or SVG, up to 300 KB." />
          {values.logo && <img src={values.logo} alt="Logo preview" className="logo-upload__preview" />}
        </div>
        <Button type="submit" className="form-submit" loading={loading}>Create my workspace</Button>
      </form>
    </>
  );
}
