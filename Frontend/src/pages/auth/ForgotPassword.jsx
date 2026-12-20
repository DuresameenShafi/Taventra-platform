import { useState } from 'react';
import { Link } from 'react-router-dom';
import { requestPasswordReset } from '../../services/api';
import { required, email } from '../../utils/validators';
import useForm from '../../hooks/useForm';
import FormField from '../../components/common/FormField';
import Button from '../../components/common/Button';

export default function ForgotPassword() {
  const { values, errors, handleChange, validate } = useForm({ email: '' }, { email: [required('Enter your email.'), email()] });
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    await requestPasswordReset(values.email);
    setLoading(false);
    setSent(true);
  };

  if (sent) {
    return (<>
      <h1>Check your inbox</h1>
      <p>If an account exists for {values.email}, a reset link is on its way. (Interface only: no email is sent in this prototype.)</p>
      <Link to="/login">Back to log in</Link>
    </>);
  }
  return (
    <>
      <h1>Reset your password</h1>
      <p>Enter your email and we'll send a reset link.</p>
      <form onSubmit={onSubmit} noValidate>
        <FormField label="Email" name="email" type="email" autoComplete="email" value={values.email} onChange={handleChange} error={errors.email} />
        <Button type="submit" className="form-submit" loading={loading}>Send reset link</Button>
      </form>
      <p className="form-foot"><Link to="/login">Back to log in</Link></p>
    </>
  );
}
