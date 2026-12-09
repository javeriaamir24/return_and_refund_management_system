import { IconBox } from './Icons';

export default function EmptyState({ icon, title, description, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon || <IconBox size={22} />}</div>
      <div className="empty-title">{title}</div>
      {description && (
        <p style={{ fontSize: 13, maxWidth: 380, color: 'var(--text-secondary)' }}>
          {description}
        </p>
      )}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  );
}
