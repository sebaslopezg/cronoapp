import { useState } from 'react';
import BottomSheet from '../ui/BottomSheet.jsx';

export default function AdminLoginSheet({ isOpen, onClose, onLogin }) {
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    if (!password) {
      setErrorMessage('Ingresa la contraseña de administrador.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      await onLogin(password);
      setPassword('');
      onClose();
    } catch {
      setErrorMessage('Contraseña incorrecta.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <BottomSheet isOpen={isOpen} title="Acceso de administrador" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-slate-600">
          Inicia sesión para crear, editar o eliminar calendarios, eventos y sub-eventos.
        </p>

        <div>
          <label htmlFor="admin-password" className="mb-1.5 block text-sm font-medium text-slate-700">
            Contraseña
          </label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Ingresa la contraseña"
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
