import EmptyState from './EmptyState';

/**
 * Simple, beginner-friendly Dark Burgundy Bar Chart components.
 * Uses pure CSS/HTML flex bars with smooth CSS grow animations and zero external chart libraries.
 */
export function VerticalBarChart({ title, subtitle, data, labelKey, valueKey, formatValue }) {
  const maxValue = Math.max(...(data || []).map((d) => Number(d[valueKey]) || 0), 1);

  return (
    <div className="card animate-fade-in">
      <div className="card-header">
        <div>
          <div className="card-title">{title}</div>
          {subtitle && <div className="card-subtitle">{subtitle}</div>}
        </div>
      </div>

      {!data || data.length === 0 ? (
        <EmptyState
          title="No Chart Data Yet"
          description="Analytics will appear here once order and return activity is recorded."
        />
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: 16,
            height: 205,
            paddingTop: 22,
            paddingBottom: 4,
            borderBottom: '1px solid var(--border-color)'
          }}
        >
          {data.map((item, idx) => {
            const val = Number(item[valueKey]) || 0;
            const heightPx = Math.max(Math.round((val / maxValue) * 140), 8);
            return (
              <div
                key={idx}
                style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  height: '100%'
                }}
              >
                <div
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    marginBottom: 6
                  }}
                >
                  {formatValue ? formatValue(val) : val}
                </div>
                <div
                  style={{
                    width: '100%',
                    maxWidth: 48,
                    height: `${heightPx}px`,
                    background: 'linear-gradient(180deg, #B83250 0%, #800020 100%)',
                    border: '1px solid rgba(184, 50, 80, 0.5)',
                    borderRadius: '6px 6px 2px 2px',
                    boxShadow: '0 4px 14px rgba(128, 0, 32, 0.3)',
                    transformOrigin: 'bottom',
                    animation: `growBarVertical 0.55s cubic-bezier(0.22, 1, 0.36, 1) ${idx * 0.06}s both`
                  }}
                />
                <div
                  style={{
                    fontSize: 11,
                    color: 'var(--text-secondary)',
                    marginTop: 8,
                    textAlign: 'center',
                    wordBreak: 'break-word'
                  }}
                >
                  {item[labelKey]}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function HorizontalBarList({ title, subtitle, data, labelKey, valueKey, secondaryKey }) {
  const maxValue = Math.max(...(data || []).map((d) => Number(d[valueKey]) || 0), 1);

  return (
    <div className="card animate-fade-in">
      <div className="card-header">
        <div>
          <div className="card-title">{title}</div>
          {subtitle && <div className="card-subtitle">{subtitle}</div>}
        </div>
      </div>

      {!data || data.length === 0 ? (
        <EmptyState
          title="No Data Available Yet"
          description="Breakdown metrics will populate automatically as returns are processed."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          {data.map((item, idx) => {
            const val = Number(item[valueKey]) || 0;
            const widthPct = Math.max(Math.round((val / maxValue) * 100), 6);
            return (
              <div key={idx}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: 12.5,
                    marginBottom: 6,
                    gap: 8
                  }}
                >
                  <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
                    {item[labelKey]}
                    {secondaryKey && item[secondaryKey] ? (
                      <span className="mono" style={{ color: 'var(--text-secondary)', marginLeft: 6 }}>
                        ({item[secondaryKey]})
                      </span>
                    ) : (
                      ''
                    )}
                  </span>
                  <span
                    style={{
                      fontWeight: 700,
                      color: 'var(--accent-crimson)',
                      backgroundColor: 'rgba(128, 0, 32, 0.16)',
                      padding: '1px 8px',
                      borderRadius: 999,
                      fontSize: 11.5
                    }}
                  >
                    {val}
                  </span>
                </div>
                <div
                  style={{
                    width: '100%',
                    height: 9,
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-color)',
                    borderRadius: 999,
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      width: `${widthPct}%`,
                      height: '100%',
                      background: 'linear-gradient(90deg, #5A0018 0%, #800020 55%, #B83250 100%)',
                      borderRadius: 999,
                      transformOrigin: 'left',
                      animation: `growBarHorizontal 0.6s cubic-bezier(0.22, 1, 0.36, 1) ${idx * 0.06}s both`
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
