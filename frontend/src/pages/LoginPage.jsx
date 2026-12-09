import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      let loggedInUser;
      if (mode === 'login') {
        loggedInUser = await login(form.email, form.password);
      } else {
        loggedInUser = await register({
          name: form.name,
          email: form.email,
          password: form.password,
          phone: form.phone,
          address: {
            street: form.street,
            city: form.city,
            country: 'Pakistan'
          }
        });
      }

      navigate(loggedInUser.role === 'admin' ? '/admin/dashboard' : '/orders');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div style={{ marginBottom: 20 }}>
          <h1 style={{ fontSize: 20, fontWeight: 700 }}>Return & Refund Management System</h1>
          <p style={{ fontSize: 13, color: '#6b7280', marginTop: 4 }}>
            ADBMS Semester Project &bull; MongoDB + Express + React + Node.js
          </p>
        </div>

        <div className="tabs" style={{ marginBottom: 16 }}>
          <button
            type="button"
            className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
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
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Customer Register
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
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
            <input
              type="password"
              className="form-control"
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Minimum 6 characters"
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: 4 }}
            disabled={submitting}
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Customer Account'}
          </button>
        </form>

        <div
          style={{
            marginTop: 20,
            paddingTop: 16,
            borderTop: '1px solid #e5e7eb',
            fontSize: 12,
            color: '#4b5563'
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Quick Demo Credentials:</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillDemo('customer')}
            >
              Fill Customer (ayesha@student.edu.pk)
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillDemo('admin')}
            >
              Fill Admin (admin@returnsystem.com)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
