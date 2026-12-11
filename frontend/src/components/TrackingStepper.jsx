import { IconCheck, IconClose } from './Icons';

/**
 * Reusable progress stepper for Order Tracking, Return Tracking, and Refund Tracking.
 */
export default function TrackingStepper({ type = 'order', status }) {
  if (type === 'order') {
    const normalizedStatus = status === 'Placed' ? 'Pending' : status;

    if (normalizedStatus === 'Cancelled') {
      return (
        <div className="stepper">
          <div className="stepper-step">
            <div className="stepper-node">
              <div className="stepper-dot done"><IconCheck size={11} /></div>
              <span className="stepper-label active">Pending</span>
            </div>
            <div className="stepper-line done" />
          </div>
          <div className="stepper-step">
            <div className="stepper-node">
              <div className="stepper-dot rejected"><IconClose size={11} /></div>
              <span className="stepper-label active">Cancelled</span>
            </div>
          </div>
        </div>
      );
    }

    const isReturnFlow = ['Return Requested', 'Partially Returned', 'Returned'].includes(normalizedStatus);
    const steps = isReturnFlow
      ? ['Pending', 'Delivered', 'Return Requested', normalizedStatus === 'Returned' ? 'Returned' : 'Partially Returned']
      : ['Pending', 'Processing', 'Shipped', 'Delivered'];

    const currentIdx = Math.max(steps.indexOf(normalizedStatus), 0);

    return (
      <div className="stepper">
        {steps.map((step, idx) => {
          const isDone = idx < currentIdx || (idx === currentIdx && ['Delivered', 'Returned'].includes(normalizedStatus));
          const isCurrent = idx === currentIdx && !isDone;
          return (
            <div className="stepper-step" key={step}>
              <div className="stepper-node">
                <div className={`stepper-dot ${isDone ? 'done' : isCurrent ? 'current' : ''}`}>
                  {isDone ? <IconCheck size={11} /> : idx + 1}
                </div>
                <span className={`stepper-label ${idx <= currentIdx ? 'active' : ''}`}>{step}</span>
              </div>
              {idx < steps.length - 1 && (
                <div className={`stepper-line ${idx < currentIdx ? 'done' : ''}`} />
              )}
            </div>
          );
        })}
      </div>
    );
  }

  if (type === 'return') {
    if (status === 'Rejected') {
      return (
        <div className="stepper">
          <div className="stepper-step">
            <div className="stepper-node">
              <div className="stepper-dot done"><IconCheck size={11} /></div>
              <span className="stepper-label active">Submitted</span>
            </div>
            <div className="stepper-line done" />
          </div>
          <div className="stepper-step">
            <div className="stepper-node">
              <div className="stepper-dot rejected"><IconClose size={11} /></div>
              <span className="stepper-label active">Rejected</span>
            </div>
          </div>
        </div>
      );
    }

    const steps = ['Pending', 'Approved', 'Refunded'];
    const labels = ['Submitted', 'Approved', 'Refunded'];
    const currentIdx = Math.max(steps.indexOf(status), 0);

    return (
      <div className="stepper">
        {steps.map((step, idx) => {
          const isDone = idx < currentIdx || (idx === currentIdx && status === 'Refunded');
          const isCurrent = idx === currentIdx && !isDone;
          return (
            <div className="stepper-step" key={step}>
              <div className="stepper-node">
                <div className={`stepper-dot ${isDone ? 'done' : isCurrent ? 'current' : ''}`}>
                  {isDone ? <IconCheck size={11} /> : idx + 1}
                </div>
                <span className={`stepper-label ${idx <= currentIdx ? 'active' : ''}`}>{labels[idx]}</span>
              </div>
              {idx < steps.length - 1 && (
                <div className={`stepper-line ${idx < currentIdx ? 'done' : ''}`} />
              )}
            </div>
          );
        })}
      </div>
    );
  }

  // type === 'refund'
  if (status === 'Failed') {
    return (
      <div className="stepper">
        <div className="stepper-step">
          <div className="stepper-node">
            <div className="stepper-dot done"><IconCheck size={11} /></div>
            <span className="stepper-label active">Initiated</span>
          </div>
          <div className="stepper-line done" />
        </div>
        <div className="stepper-step">
          <div className="stepper-node">
            <div className="stepper-dot rejected"><IconClose size={11} /></div>
            <span className="stepper-label active">Failed</span>
          </div>
        </div>
      </div>
    );
  }

  const refundSteps = ['Initiated', 'Processing', 'Completed'];
  const currentIdx = Math.max(refundSteps.indexOf(status), 0);

  return (
    <div className="stepper">
      {refundSteps.map((step, idx) => {
        const isDone = idx < currentIdx || (idx === currentIdx && status === 'Completed');
        const isCurrent = idx === currentIdx && !isDone;
        return (
          <div className="stepper-step" key={step}>
            <div className="stepper-node">
              <div className={`stepper-dot ${isDone ? 'done' : isCurrent ? 'current' : ''}`}>
                {isDone ? <IconCheck size={11} /> : idx + 1}
              </div>
              <span className={`stepper-label ${idx <= currentIdx ? 'active' : ''}`}>{step}</span>
            </div>
            {idx < refundSteps.length - 1 && (
              <div className={`stepper-line ${idx < currentIdx ? 'done' : ''}`} />
            )}
          </div>
        );
      })}
    </div>
  );
}
