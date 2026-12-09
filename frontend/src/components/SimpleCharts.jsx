/**
 * Simple, beginner-friendly monochrome Bar Chart component.
 * Uses pure CSS/HTML flex bars so it requires zero external chart libraries
 * and works completely offline.
 */
export function VerticalBarChart({ title, subtitle, data, labelKey, valueKey, formatValue }) {
  const maxValue = Math.max(...(data || []).map((d) => Number(d[valueKey]) || 0), 1);

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <div className="card-title">{title}</div>
          {subtitle && <div style={{ fontSize: 12, color: '#6b7280' }}>{subtitle}</div>}
        </div>
      </div>

      {!data || data.length === 0 ? (
        <div style={{ color: '#6b7280', fontSize: 13 }}>No MongoDB records available yet.</div>
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: 14,
            height: 185,
            paddingTop: 18,
            borderBottom: '1px solid #e5e7eb'
          }}
        >
          {data.map((item, idx) => {
            const val = Number(item[valueKey]) || 0;
            const heightPct = Math.max(Math.round((val / maxValue) * 130), 6);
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
                <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 4 }}>
                  {formatValue ? formatValue(val) : val}
                </div>
                <div
                  style={{
                    width: '100%',
                    maxWidth: 46,
                    height: `${heightPct}px`,
                    backgroundColor: '#111827',
                    borderRadius: '4px 4px 0 0'
                  }}
                />
                <div
                  style={{
                    fontSize: 11,
                    color: '#4b5563',
                    marginTop: 6,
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
    <div className="card">
      <div className="card-header">
        <div>
          <div className="card-title">{title}</div>
          {subtitle && <div style={{ fontSize: 12, color: '#6b7280' }}>{subtitle}</div>}
        </div>
      </div>

      {!data || data.length === 0 ? (
        <div style={{ color: '#6b7280', fontSize: 13 }}>No MongoDB records available yet.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {data.map((item, idx) => {
            const val = Number(item[valueKey]) || 0;
            const widthPct = Math.max(Math.round((val / maxValue) * 100), 4);
            return (
              <div key={idx}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    marginBottom: 4
                  }}
                >
                  <span style={{ fontWeight: 500 }}>
                    {item[labelKey]}
                    {secondaryKey && item[secondaryKey] ? ` (${item[secondaryKey]})` : ''}
                  </span>
                  <span style={{ fontWeight: 700 }}>{val}</span>
                </div>
                <div
                  style={{
                    width: '100%',
                    height: 8,
                    backgroundColor: '#e5e7eb',
                    borderRadius: 4,
                    overflow: 'hidden'
                  }}
                >
                  <div
                    style={{
                      width: `${widthPct}%`,
                      height: '100%',
                      backgroundColor: '#111827'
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
