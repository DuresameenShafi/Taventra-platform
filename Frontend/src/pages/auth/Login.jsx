import { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { login as loginService } from '../../services/api';
import { required, email } from '../../utils/validators';
import useForm from '../../hooks/useForm';
import FormField from '../../components/common/FormField';
import Button from '../../components/common/Button';

const rules = { email: [required('Enter your email.'), email()], password: [required('Enter your password.')] };

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const from = useLocation().state?.from || '/dashboard';
  const { values, errors, handleChange, validate } = useForm({ email: '', password: '' }, rules);
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!validate()) return;
    setLoading(true);
    try {
      login(await loginService(values));
      navigate(from, { replace: true });
    } catch (err) { setSubmitError(err.message); } finally { setLoading(false); }
  };

  return (
    <>
      <h1>Log in</h1>
      <p>Welcome back. Pick up where you left off.</p>
      {submitError && <div className="form-alert" role="alert">{submitError}</div>}
      <form onSubmit={onSubmit} noValidate>
        <FormField label="Email" name="email" type="email" autoComplete="email" value={values.email} onChange={handleChange} error={errors.email} />
        <FormField label="Password" name="password" type="password" autoComplete="current-password" value={values.password} onChange={handleChange} error={errors.password} />
        <Button type="submit" className="form-submit" loading={loading}>Log in</Button>
      </form>
      <p className="form-foot"><Link to="/forgot-password">Forgot your password?</Link></p>
      <p className="form-foot">New to Taventra? <Link to="/signup">Create an account</Link></p>
    </>
  );
}