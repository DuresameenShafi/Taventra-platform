import { useState } from 'react';
import useForm from '../../hooks/useForm';
import { required, minLength, positiveNumber, wholeNumber } from '../../utils/validators';
import FormField from '../common/FormField';
import Button from '../common/Button';

const rules = {
  name: [required('Enter a product name.'), minLength(2)],
  description: [required('Add a short description.'), minLength(10, 'Write at least 10 characters.')],
  category: [required('Enter or choose a category.')],
  price: [required('Enter a price.'), positiveNumber()],
  stock: [required('Enter the stock quantity.'), wholeNumber()],
};
const MAX_IMG = 200 * 1024;

export default function ProductForm({ product, categories, saving, onSubmit, onCancel }) {
  const { values, errors, handleChange, setValue, validate } = useForm({
    name: product?.name || '', description: product?.description || '', category: product?.category || '',
    price: product ? String(product.price) : '', stock: product ? String(product.stock) : '',
    status: product?.status || 'active', featured: !!product?.featured, image: product?.image || '',
  }, rules);
  const [imgError, setImgError] = useState('');

  const onImage = (e) => {
    const file = e.target.files[0];
    setImgError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) return setImgError('Choose an image file.');
    if (file.size > MAX_IMG) return setImgError('Image must be under 200 KB for this demo.');
    const r = new FileReader();
    r.onload = () => setValue('image', r.result);
    r.readAsDataURL(file);
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (validate()) onSubmit(values); }} noValidate>
      <FormField label="Product name" name="name" value={values.name} onChange={handleChange} error={errors.name} />
      <FormField as="textarea" label="Description" name="description" value={values.description} onChange={handleChange} error={errors.description} />
      <FormField label="Category" name="category" list="category-options" value={values.category} onChange={handleChange} error={errors.category} hint="Pick an existing category or type a new one." />
      <datalist id="category-options">{categories.map((c) => <option key={c} value={c} />)}</datalist>
      <div className="form-row">
        <FormField label="Price (Rs.)" name="price" type="number" min="0" step="1" inputMode="numeric" value={values.price} onChange={handleChange} error={errors.price} />
        <FormField label="Stock quantity" name="stock" type="number" min="0" step="1" inputMode="numeric" value={values.stock} onChange={handleChange} error={errors.stock} />
      </div>
      <FormField as="select" label="Status" name="status" value={values.status} onChange={handleChange} hint="Draft products are hidden from your store.">
        <option value="active">Active</option>
        <option value="draft">Draft</option>
      </FormField>
      <label className="check"><input type="checkbox" checked={values.featured} onChange={(e) => setValue('featured', e.target.checked)} /> Featured product</label>
      <div className="logo-upload">
        <FormField label="Image" name="image-file" type="file" accept="image/*" onChange={onImage} error={imgError} hint="Optional. Up to 200 KB." />
        {values.image && <img src={values.image} alt="Preview" className="logo-upload__preview" />}
      </div>
      <div className="modal__actions">
        <Button variant="secondary" type="button" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={saving}>{product ? 'Save changes' : 'Add product'}</Button>
      </div>
    </form>
  );
}
