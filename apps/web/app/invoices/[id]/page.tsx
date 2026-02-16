'use client';

import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { InvoiceDetail } from '@repo/shared';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export default function InvoiceDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const [data, setData] = useState<InvoiceDetail | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) {
        router.push('/invoices');
        return;
      }

      const res = await fetch(`${API_URL}/invoices/${id}`, {
        credentials: 'include',
      });

      if (res.status === 401) {
        router.push('/login');
        return;
      }

      if (!res.ok) {
        router.push('/invoices');
        return;
      }

      const json = await res.json();
      if (active) {
        setData(json.data || null);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [id, router]);

  if (!data) {
    return (
      <div className="card">
        <p className="muted">Cargando...</p>
      </div>
    );
  }

  return (
    <div className="card">
      <h1>Invoice {data.id.slice(0, 8)}...</h1>
      <p className="muted">Cliente: {data.customerName}</p>
      <p className="muted">Documento: {data.customerDoc}</p>
      <p className="muted">
        Total: {data.totalAmount} {data.currency}
      </p>
      <h3>Items</h3>
      <table className="table">
        <thead>
          <tr>
            <th>Descripcion</th>
            <th>Cantidad</th>
            <th>Unitario</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {data.items.map((item) => (
            <tr key={item.id}>
              <td>{item.description}</td>
              <td>{item.qty}</td>
              <td>{item.unitPrice}</td>
              <td>{item.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
