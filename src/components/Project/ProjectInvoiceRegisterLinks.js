import React from 'react';
import { Link } from 'react-router-dom';

export default function ProjectInvoiceRegisterLinks({ projectId }) {
    const search = new URLSearchParams({ projectId }).toString();
    return <>
        <Link className="btn btn-sm btn-outline-primary" to={`/finance/cancelled-invoices?${search}`}>Cancelled invoices for this project</Link>
        <Link className="btn btn-sm btn-outline-primary" to={`/finance/credit-notes?${search}`}>Credit Notes for this project</Link>
    </>;
}
