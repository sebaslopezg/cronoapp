import { useState } from 'react';
import BottomSheet from '../ui/BottomSheet.jsx';

export default function AdminLoginSheet({ isOpen, onClose, onLogin }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    if (!username.trim() || !password) {
      setErrorMessage('Ingresa usuario y contraseña.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      await onLogin(username.trim(), password);
      setPassword('');
      onClose();
    } catch (error) {
      if (error.status === 503) {
        setErrorMessage(
          'El servidor no tiene configurada la variable ADMIN_PASSWORD (mínimo 6 caracteres).',
        );
      } else if (error.status === 429) {
        setErrorMessage('Demasiados intentos de inicio de sesión. Intenta en unos minutos.');
      } else if (error.status === 403) {
        setErrorMessage('Esta cuenta de usuario está desactivada.');
      } else {
        setErrorMessage('Usuario o contraseña incorrectos.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <BottomSheet isOpen={isOpen} title="Iniciar sesión" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-slate-600">
          Inicia sesión con tu usuario y contraseña para gestionar calendarios, eventos, personas o
          usuarios según tu rol.
        </p>

        <div>
          <label htmlFor="login-username" className="mb-1.5 block text-sm font-medium text-slate-700">
            Usuario
          </label>
          <input
            id="login-username"
            type="text"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="admin"
            className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-slate-700">
            Contraseña
          </label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Ingresa tu contraseña"
            className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        {errorMessage ? (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{errorMessage}</p>
        ) : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full min-h-[44px] rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {isSubmitting ? 'Verificando...' : 'Ingresar'}
        </button>
      </form>
    </BottomSheet>
  );
}
