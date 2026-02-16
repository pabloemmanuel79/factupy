'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { InvoiceListItem } from '@repo/shared';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export default function InvoicesPage() {
  const router = useRouter();
  const [data, setData] = useState<InvoiceListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    customerName: '',
    customerDoc: '',
    currency: 'PYG',
    description: '',
    qty: '1',
    unitPrice: '0',
  });

  function updateForm<K extends keyof typeof form>(key: K, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function loadInvoices() {
    setLoading(true);
    const res = await fetch(`${API_URL}/invoices`, {
      credentials: 'include',
    });

    if (res.status === 401) {
      setSaving(false);
      router.push('/login');
      return;
    }

    const json = await res.json();
    setData(json.data || []);
    setLoading(false);
  }

  useEffect(() => {
    loadInvoices();
  }, [router]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');

    const res = await fetch(`${API_URL}/invoices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        customerName: form.customerName,
        customerDoc: form.customerDoc,
        currency: form.currency,
        item: {
          description: form.description,
          qty: Number(form.qty),
          unitPrice: Number(form.unitPrice),
        },
      }),
    });

    if (res.status === 401) {
      router.push('/login');
      return;
    }

    if (!res.ok) {
      setError('No se pudo crear la factura.');
      setSaving(false);
      return;
    }

    setForm({
      customerName: '',
      customerDoc: '',
      currency: form.currency,
      description: '',
      qty: '1',
      unitPrice: '0',
    });

    await loadInvoices();
    setSaving(false);
  }

  return (
    <div className="stack">
      <div className="card">
        <h1>Nueva factura</h1>
        <form className="form" onSubmit={onSubmit}>
          <label>
            Cliente
            <input
              className="input"
              type="text"
              value={form.customerName}
              onChange={(e) => updateForm('customerName', e.target.value)}
              required
            />
          </label>
          <label>
            Documento
            <input
              className="input"
              type="text"
              value={form.customerDoc}
              onChange={(e) => updateForm('customerDoc', e.target.value)}
              required
            />
          </label>
          <label>
            Moneda
            <input
              className="input"
              type="text"
              value={form.currency}
              onChange={(e) => updateForm('currency', e.target.value)}
              required
            />
          </label>
          <label>
            Descripcion
            <input
              className="input"
              type="text"
              value={form.description}
              onChange={(e) => updateForm('description', e.target.value)}
              required
            />
          </label>
          <label>
            Cantidad
            <input
              className="input"
              type="number"
              min="1"
              step="1"
              value={form.qty}
              onChange={(e) => updateForm('qty', e.target.value)}
              required
            />
          </label>
          <label>
            Precio unitario
            <input
              className="input"
              type="number"
              min="0"
              step="0.01"
              value={form.unitPrice}
              onChange={(e) => updateForm('unitPrice', e.target.value)}
              required
            />
          </label>
          {error ? <div className="muted">{error}</div> : null}
          <button className="button" type="submit" disabled={saving}>
            {saving ? 'Guardando...' : 'Crear factura'}
          </button>
        </form>
      </div>

      <div className="card">
        <h1>Invoices</h1>
        {loading ? (
          <p className="muted">Cargando...</p>
        ) : data.length === 0 ? (
          <p className="muted">Sin facturas.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Cliente</th>
                <th>Total</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.map((invoice) => (
                <tr key={invoice.id}>
                  <td>{invoice.id.slice(0, 8)}...</td>
                  <td>{invoice.customerName}</td>
                  <td>
                    {invoice.totalAmount} {invoice.currency}
                  </td>
                  <td>
                    <span className="badge">{invoice.status}</span>
                  </td>
                  <td>
                    <Link href={`/invoices/${invoice.id}`}>Ver</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
