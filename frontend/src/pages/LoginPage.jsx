import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { IconEye, IconEyeOff, IconReturn, IconShield, IconUser } from '../components/Icons';

export default function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    street: '',
    city: ''
  });

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (error) setError('');
  };

  const fillDemo = (role) => {
    setMode('login');
    setError('');
    if (role === 'admin') {
      setForm((prev) => ({ ...prev, email: 'admin@returnsystem.com', password: 'admin123' }));
    } else {
      setForm((prev) => ({ ...prev, email: 'ayesha@student.edu.pk', password: 'customer123' }));
    }
  };

  const validateForm = () => {
    if (mode === 'register' && form.name.trim().length < 2) {
      return 'Please enter your full name (at least 2 characters).';
    }
    if (!form.email.trim() || !form.email.includes('@')) {
      return 'Please enter a valid email address.';
    }
    if (!form.password || form.password.length < 6) {
      return 'Password must be at least 6 characters long.';
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      let loggedInUser;
      if (mode === 'login') {
        loggedInUser = await login(form.email.trim(), form.password);
      } else {
        loggedInUser = await register({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          phone: form.phone.trim(),
          address: {
            street: form.street.trim(),
            city: form.city.trim(),
            country: 'Pakistan'
          }
        });
      }

      navigate(loggedInUser.role === 'admin' ? '/admin/dashboard' : '/dashboard');
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      {/* Subtle Burgundy Ambient Accent Lighting */}
      <div className="auth-glow-top" />
      <div className="auth-glow-bottom" />

      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-mark">
            <IconReturn size={20} />
          </div>
          <div>
            <h1 style={{ fontSize: 19, fontWeight: 700, color: 'var(--text-primary)' }}>
              Return &amp; Refund Portal
            </h1>
            <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
              E-Commerce Operations &bull; MERN + MongoDB
            </p>
          </div>
        </div>

        <div className="tabs" style={{ marginBottom: 18 }}>
          <button
            type="button"
            className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Create Account
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} noValidate>
          {mode === 'register' && (
            <>
              <div className="form-group">
                <label>Full Name</label>
                <input
                  className="form-control"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g., Ayesha Khan"
                  required
                />
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label>Phone</label>
                  <input
                    className="form-control"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="+92-300-0000000"
                  />
                </div>
                <div className="form-group">
                  <label>City</label>
                  <input
                    className="form-control"
                    name="city"
                    value={form.city}
                    onChange={handleChange}
                    placeholder="Lahore"
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Street Address</label>
                <input
                  className="form-control"
                  name="street"
                  value={form.street}
                  onChange={handleChange}
                  placeholder="House 14, Block B"
                />
              </div>
            </>
          )}

          <div className="form-group">
            <label>Email Address</label>
            <input
              type="email"
              className="form-control"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="name@example.com"
              required
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <div className="input-wrapper">
              <input
                type={showPassword ? 'text' : 'password'}
                className="form-control has-right-icon"
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="Minimum 6 characters"
                required
              />
              <button
                type="button"
                className="input-icon-right"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <IconEyeOff size={17} /> : <IconEye size={17} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: 6, padding: '11px 16px' }}
            disabled={submitting}
          >
            {submitting
              ? 'Authenticating...'
              : mode === 'login'
              ? 'Sign In to Portal'
              : 'Create Customer Account'}
          </button>
        </form>

        <div className="auth-demo-box">
          <div style={{ fontWeight: 600, marginBottom: 10, color: 'var(--text-primary)' }}>
            Quick Demo Access:
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillDemo('customer')}
            >
              <IconUser size={14} />
              Customer Demo
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillDemo('admin')}
            >
              <IconShield size={14} />
              Admin Demo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
