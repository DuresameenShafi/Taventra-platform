import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { signup } from '../../services/api';
import { required, minLength, email, matches } from '../../utils/validators';
import useForm from '../../hooks/useForm';
import FormField from '../../components/common/FormField';
import Button from '../../components/common/Button';

const rules = {
  name: [required('Enter your full name.')],
  email: [required('Enter your email.'), email()],
  password: [required('Choose a password.'), minLength(8, 'Use at least 8 characters.')],
  confirm: [required('Re-enter your password.'), matches('password', 'Passwords do not match.')],
};

export default function Signup() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { values, errors, handleChange, validate } = useForm({ name: '', email: '', password: '', confirm: '' }, rules);
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!validate()) return;
    setLoading(true);
    try {
      login(await signup(values));
      navigate('/register-business', { replace: true });
    } catch (err) { setSubmitError(err.message); } finally { setLoading(false); }
  };

  return (
    <>
      <h1>Create your account</h1>
      <p>Next, you'll set up your business and get your store link.</p>
      {submitError && <div className="form-alert" role="alert">{submitError}</div>}
      <form onSubmit={onSubmit} noValidate>
        <FormField label="Full name" name="name" autoComplete="name" value={values.name} onChange={handleChange} error={errors.name} />
        <FormField label="Email" name="email" type="email" autoComplete="email" value={values.email} onChange={handleChange} error={errors.email} />
        <FormField label="Password" name="password" type="password" autoComplete="new-password" value={values.password} onChange={handleChange} error={errors.password} hint="At least 8 characters." />
        <FormField label="Confirm password" name="confirm" type="password" autoComplete="new-password" value={values.confirm} onChange={handleChange} error={errors.confirm} />
        <Button type="submit" className="form-submit" loading={loading}>Create account</Button>
      </form>
      <p className="form-foot">Already registered? <Link to="/login">Log in</Link></p>
    </>
  );
}
