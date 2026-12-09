export default function StatusBadge({ status }) {
  const map = {
    Pending: 'badge badge-pending',
    Initiated: 'badge badge-pending',
    Processing: 'badge badge-pending',
    Placed: 'badge badge-neutral',
    Shipped: 'badge badge-approved',
    Approved: 'badge badge-approved',
    Delivered: 'badge badge-completed',
    Completed: 'badge badge-completed',
    Refunded: 'badge badge-completed',
    Returned: 'badge badge-dark',
    'Partially Returned': 'badge badge-approved',
    'Return Requested': 'badge badge-pending',
    Rejected: 'badge badge-rejected',
    Failed: 'badge badge-rejected',
    Cancelled: 'badge badge-rejected'
  };

  return (
    <span className={map[status] || 'badge badge-neutral'}>
      <span className="badge-dot" />
      {status}
    </span>
  );
}
