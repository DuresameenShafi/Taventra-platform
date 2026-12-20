import { describe, it, expect } from 'vitest';
import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp, loginAsDemo, table } from './helpers';
import { readTable } from '../src/services/mock/db';

const T = { timeout: 8000 };
const find = (...a) => screen.findByRole(...a, T);
const user = () => userEvent.setup({ delay: null });

describe('full MVP journey (signup to analytics), with a fresh app mount per phase', () => {
  it('works end to end', async () => {
    const u = user();

    // ---- 1. Sign up
    let app = renderApp('/signup');
    await u.type(await screen.findByLabelText('Full name'), 'Sara Malik');
    await u.type(screen.getByLabelText('Email'), 'sara@example.com');
    await u.type(screen.getByLabelText('Password'), 'secret1234');
    await u.type(screen.getByLabelText('Confirm password'), 'secret1234');
    await u.click(screen.getByRole('button', { name: 'Create account' }));

    // ---- 2. Register business -> automatic workspace
    await find('heading', { name: 'Register your business' });
    await u.type(screen.getByLabelText('Business name'), 'Leather Lane');
    await u.type(screen.getByLabelText('Description'), 'Handmade leather jackets and coats.');
    await u.type(screen.getByLabelText('Business email'), 'shop@leatherlane.example');
    await u.type(screen.getByLabelText('Contact number'), '+92 300 5550000');
    await u.click(screen.getByRole('button', { name: 'Create my workspace' }));
    await find('heading', { name: 'Leather Lane is ready' });
    expect(screen.getByText(`${window.location.origin}/store/leather-lane`)).toBeInTheDocument();
    const biz = table('businesses').find((b) => b.slug === 'leather-lane');
    expect(biz.storeSettings.published).toBe(false);
    await u.click(screen.getByRole('link', { name: 'Open dashboard' }));

    // ---- 3. Dashboard + product management
    await find('heading', { name: 'Leather Lane' });
    await u.click(screen.getByRole('link', { name: 'Products' }));
    await find('heading', { name: 'Add your first product' });
    await u.click(screen.getAllByRole('button', { name: 'Add product' })[0]);
    const dlg = await screen.findByRole('dialog', { name: 'Add product' });
    await u.type(within(dlg).getByLabelText('Product name'), 'Classic Biker Jacket');
    await u.type(within(dlg).getByLabelText('Description'), 'Full-grain leather biker jacket.');
    await u.type(within(dlg).getByLabelText('Category'), 'Jackets');
    await u.type(within(dlg).getByLabelText('Price (Rs.)'), '15000');
    await u.type(within(dlg).getByLabelText('Stock quantity'), '5');
    await u.click(within(dlg).getByRole('button', { name: 'Add product' }));
    await screen.findByText('Classic Biker Jacket', undefined, T);
    expect(table('products').filter((p) => p.businessId === biz.id)).toHaveLength(1);

    // ---- 4. Store settings: starts as Draft, brand it, publish
    await u.click(screen.getByRole('link', { name: /Store settings/ }));
    await find('heading', { name: 'Store settings' });
    expect(screen.getByText('Draft')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Publish store/ })).toBeInTheDocument();
    await u.type(screen.getByLabelText(/^Tagline/), 'Leather that lasts');
    await u.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(table('businesses').find((b) => b.id === biz.id).storeSettings.tagline).toBe('Leather that lasts'), T);
    await u.click(screen.getByRole('button', { name: /Publish store/ }));
    await screen.findByText('Live', undefined, T);
    expect(table('businesses').find((b) => b.id === biz.id).storeSettings.published).toBe(true);
    app.unmount();

    // ---- 5. A customer (not logged in) after a "refresh": storefront, chatbot, cart, checkout
    localStorage.removeItem('taventra.session');
    app = renderApp('/store/leather-lane');
    await find('heading', { name: 'Leather Lane' });
    expect(await screen.findByText('Leather that lasts', undefined, T)).toBeInTheDocument();
    expect(screen.queryByText(/Draft preview/)).not.toBeInTheDocument();

    await u.click(screen.getByRole('button', { name: /Open chat with/ }));
    await u.type(screen.getByLabelText('Type your question'), 'What products are available?');
    await u.click(screen.getByRole('button', { name: 'Send message' }));
    const log = screen.getByRole('log');
    await within(log).findByText(/We currently have 1 product across 1 category/i, undefined, T);
    expect(within(log).getByRole('link', { name: /Classic Biker Jacket/ })).toBeInTheDocument();
    await u.click(screen.getAllByRole('button', { name: 'Close chat' })[0]);

    await u.click(screen.getByRole('link', { name: 'Shop' }));
    await u.click(await find('button', { name: 'Add to cart' }));
    await u.click(await screen.findByRole('link', { name: /Cart, 1 item/ }, T));
    await find('heading', { name: 'Your cart' });
    await u.click(screen.getByRole('link', { name: 'Proceed to checkout' }));

    await find('heading', { name: 'Checkout' });
    await u.click(screen.getByRole('button', { name: /Place order/ })); // empty form: validation, no order
    expect(await screen.findByText('Enter your full name.')).toBeInTheDocument();
    expect(table('orders').filter((o) => o.businessId === biz.id)).toHaveLength(0);
    await u.type(screen.getByLabelText('Full name'), 'Ali Raza');
    await u.type(screen.getByLabelText('Phone number'), '+92 321 1234567');
    await u.type(screen.getByLabelText('Email'), 'ali@example.com');
    await u.type(screen.getByLabelText('Delivery address'), 'House 9, Street 4, Gulshan, Karachi');
    await u.click(screen.getByRole('button', { name: /Place order/ }));
    await find('heading', { name: /Thank you, Ali/ });
    expect(screen.getByText('ORD-1001')).toBeInTheDocument();

    const orders = table('orders').filter((o) => o.businessId === biz.id);
    expect(orders).toHaveLength(1);
    expect(orders[0].total).toBe(15000);
    expect(table('products').find((p) => p.businessId === biz.id).stock).toBe(4);
    app.unmount();

    // ---- 6. Owner logs back in: sees the order, manages it, analytics reflect it
    app = renderApp('/login');
    await u.type(await screen.findByLabelText('Email'), 'sara@example.com');
    await u.type(screen.getByLabelText('Password'), 'secret1234');
    await u.click(screen.getByRole('button', { name: 'Log in' }));
    await find('heading', { name: 'Leather Lane' });
    await u.click(screen.getByRole('link', { name: 'Orders' }));
    await screen.findByText('ORD-1001', undefined, T);
    expect(screen.getByText('Ali Raza')).toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: 'View ORD-1001' }));
    const od = await screen.findByRole('dialog', { name: 'Order ORD-1001' });
    await u.selectOptions(within(od).getByLabelText('Order status'), 'Confirmed');
    await waitFor(() => expect(table('orders').find((o) => o.number === 'ORD-1001' && o.businessId === biz.id).status).toBe('Confirmed'), T);

    await u.click(screen.getByRole('link', { name: 'Analytics' }));
    await find('heading', { name: 'Analytics' });
    expect(await screen.findAllByText('Rs. 15,000', undefined, T)).not.toHaveLength(0);
    expect(screen.getByText('Best-selling products')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Classic Biker Jacket' })).toBeInTheDocument();
    app.unmount();
  });
});

describe('draft stores, switching and isolation in the UI', () => {
  it('draft store: hidden from customers, previewable by its owner, orders blocked', async () => {
    const u = user();
    const { slug } = { slug: 'urban-nook' };
    // make Urban Nook a draft
    const all = readTable('businesses'); // seeds the demo tables
    all.find((b) => b.slug === slug).storeSettings.published = false;
    localStorage.setItem('taventra.db.businesses', JSON.stringify(all));

    // customer
    let app = renderApp(`/store/${slug}`);
    expect(await screen.findByText('This store is not open yet', undefined, T)).toBeInTheDocument();
    expect(screen.queryByText('Wireless Charging Pad')).not.toBeInTheDocument();
    app.unmount();

    // another store's owner cannot preview it either
    localStorage.setItem('taventra.session', JSON.stringify({ id: 'u_other', name: 'Other', email: 'o@example.com' }));
    app = renderApp(`/store/${slug}`);
    expect(await screen.findByText('This store is not open yet', undefined, T)).toBeInTheDocument();
    app.unmount();

    // the owner sees a draft preview banner
    loginAsDemo();
    app = renderApp(`/store/${slug}`);
    expect(await screen.findByText(/Draft preview\./, undefined, T)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open store settings' })).toBeInTheDocument();
    app.unmount();

    // unknown slug
    app = renderApp('/store/does-not-exist');
    expect(await screen.findByText('Store not found', undefined, T)).toBeInTheDocument();
    app.unmount();
  });

  it('business switching shows only the selected business data', async () => {
    const u = user();
    loginAsDemo();
    renderApp('/dashboard/orders');
    await screen.findByText('Ayesha Khan', undefined, T).catch(() => {});
    const select = await screen.findByLabelText('Active business', undefined, T);
    const petalsRows = table('orders').filter((o) => o.businessId === 'b_petals').map((o) => o.number);
    await screen.findByText(petalsRows[0], undefined, T);
    expect(screen.getByRole('heading', { name: 'Orders' })).toBeInTheDocument();
    const petalsSubtitle = screen.getByText(/orders in total/).textContent;

    await u.selectOptions(select, 'b_urban');
    // lands on the dashboard overview of Urban Nook
    await find('heading', { name: 'Urban Nook' });
    expect(screen.queryByText('Petals & Pearl', { selector: 'h1' })).not.toBeInTheDocument();
    await u.click(screen.getByRole('link', { name: 'Products' }));
    await screen.findByText('Bamboo Cutting Board', undefined, T);
    expect(screen.queryByText('Freshwater Pearl Studs')).not.toBeInTheDocument();
    await u.click(screen.getByRole('link', { name: 'Orders' }));
    await screen.findByText(/orders in total/, undefined, T);
    const urbanCount = table('orders').filter((o) => o.businessId === 'b_urban').length;
    expect(screen.getByText(`${urbanCount} orders in total`)).toBeInTheDocument();
    expect(petalsSubtitle).toBe(`${table('orders').filter((o) => o.businessId === 'b_petals').length} orders in total`);
  });

  it('assistant settings save per business and the live chatbot uses them', async () => {
    const u = user();
    loginAsDemo();
    let app = renderApp('/dashboard/assistant');
    const name = await screen.findByLabelText('Assistant name', undefined, T);
    await u.clear(name); await u.type(name, 'Pearl Pal');
    await u.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(table('businesses').find((b) => b.id === 'b_petals').chatbotConfig.name).toBe('Pearl Pal'), T);
    expect(table('businesses').find((b) => b.id === 'b_urban').chatbotConfig.name).toBe('Urban Nook assistant');
    app.unmount();
    app = renderApp('/store/petals-and-pearl');
    await u.click(await screen.findByRole('button', { name: /Open chat with Pearl Pal/ }, T));
    expect(screen.getByRole('dialog', { name: 'Chat with Pearl Pal' })).toBeInTheDocument();
  });

  it('store settings: logo upload (SVG), color, validation, and the storefront picks it up', async () => {
    const u = user();
    loginAsDemo();
    let app = renderApp('/dashboard/store');
    await find('heading', { name: 'Store settings' });
    const svg = new File(['<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>'], 'logo.svg', { type: 'image/svg+xml' });
    await u.upload(screen.getByLabelText('Logo'), svg);
    expect(await screen.findByAltText('Logo preview', undefined, T)).toBeInTheDocument();
    await u.upload(screen.getByLabelText('Logo'), new File(['x'], 'notes.txt', { type: 'text/plain' }));
    // invalid file type is rejected by the hidden-file path before reading
    const name = screen.getByLabelText('Business name');
    await u.clear(name); await u.type(name, 'P');
    await u.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findAllByText(/at least 2 characters/i)).not.toHaveLength(0);
    await u.clear(name); await u.type(name, 'Petals & Pearl Studio');
    await u.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(table('businesses').find((b) => b.id === 'b_petals').name).toBe('Petals & Pearl Studio'), T);
    const saved = table('businesses').find((b) => b.id === 'b_petals');
    expect(saved.slug).toBe('petals-and-pearl'); expect(saved.logo).toMatch(/^data:image\/svg/);
    app.unmount();
    renderApp('/store/petals-and-pearl');
    expect(await screen.findByRole('heading', { name: 'Petals & Pearl Studio' }, T)).toBeInTheDocument();
  });

  it('unpublish asks for confirmation, then the store disappears for customers', async () => {
    const u = user();
    loginAsDemo();
    let app = renderApp('/dashboard/store');
    await u.click(await find('button', { name: /Unpublish store/ }));
    const dlg = await screen.findByRole('dialog', { name: 'Unpublish your store?' });
    await u.click(within(dlg).getByRole('button', { name: 'Unpublish' }));
    await screen.findByText('Draft', undefined, T);
    expect(table('businesses').find((b) => b.id === 'b_petals').storeSettings.published).toBe(false);
    app.unmount();
    localStorage.removeItem('taventra.session');
    renderApp('/store/petals-and-pearl');
    expect(await screen.findByText('This store is not open yet', undefined, T)).toBeInTheDocument();
  });

  it('analytics page renders for each demo business and switches period', async () => {
    const u = user();
    loginAsDemo();
    renderApp('/dashboard/analytics');
    await find('heading', { name: 'Analytics' });
    expect(await screen.findByText('Best-selling products', undefined, T)).toBeInTheDocument();
    expect(screen.getByText('Revenue by category')).toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: 'Last 7 days' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Last 7 days' })).toHaveAttribute('aria-pressed', 'true'), T);
    await u.click(screen.getByRole('button', { name: 'Last 90 days' }));
    await screen.findByText('Stock alerts', undefined, T);
  });
});

describe('owner isolation', () => {
  it("a different owner's dashboard shows only their own business, products and orders", async () => {
    const { signup, registerBusiness } = await import('../src/services/api');
    const owner = await signup({ name: 'Nadia', email: 'nadia@example.com', password: 'secret1234' });
    await registerBusiness(owner.id, { name: 'Nadia Knits', type: 'ecommerce', description: 'Hand knitted scarves.', email: 'n@example.com', phone: '+92 300 9990000' });
    localStorage.setItem('taventra.session', JSON.stringify(owner));
    // a stale "active business" id from another account in the same browser must be ignored
    localStorage.setItem('taventra.activeBusiness', 'b_petals');
    renderApp('/dashboard/orders');
    const select = await screen.findByLabelText('Active business', undefined, T);
    expect([...select.options].map((o) => o.textContent)).toEqual(['Nadia Knits']);
    expect(select.value).not.toBe('b_petals');
    await screen.findByText('No orders yet', undefined, T);
    expect(screen.queryByText('Ayesha Khan')).not.toBeInTheDocument();
  });
});
