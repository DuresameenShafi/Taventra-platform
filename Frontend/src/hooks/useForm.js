import { useState, useCallback } from 'react';
import { validateAll } from '../utils/validators';

export default function useForm(initial, rules) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});

  const setValue = useCallback((name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
  }, []);
  const handleChange = (e) => setValue(e.target.name, e.target.value);
  const validate = () => { const errs = validateAll(values, rules); setErrors(errs); return Object.keys(errs).length === 0; };

  return { values, errors, setValue, handleChange, validate };
}
