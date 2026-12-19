import { THEME_COLOR_PRESETS } from '../../utils/theme.js';
import { BrandLogo, CheckIcon, MoonIcon, SunIcon } from '../ui/Icons.jsx';

export default function SettingsSection({ theme, onChangeTheme }) {
  return (
    <section aria-label="Configuración de apariencia" className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Configuración</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Personaliza el tema visual y el color principal de CronoApp.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
          Modo de apariencia
        </h3>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onChangeTheme({ ...theme, mode: 'light' })}
            className={`flex min-h-[52px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition ${
              theme.mode === 'light'
                ? 'border-primary bg-primary-soft text-primary'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <SunIcon className="h-5 w-5" />
            Claro
          </button>

          <button
            type="button"
            onClick={() => onChangeTheme({ ...theme, mode: 'dark' })}
            className={`flex min-h-[52px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition ${
              theme.mode === 'dark'
                ? 'border-primary bg-primary-soft text-primary'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <MoonIcon className="h-5 w-5" />
            Oscuro
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
          Formato de hora
        </h3>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onChangeTheme({ ...theme, timeFormat: '12h' })}
            className={`flex min-h-[48px] items-center justify-center rounded-xl border text-sm font-semibold transition ${
              (theme.timeFormat || '12h') === '12h'
                ? 'border-primary bg-primary-soft text-primary'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            12 horas (AM/PM)
          </button>
          <button
            type="button"
            onClick={() => onChangeTheme({ ...theme, timeFormat: '24h' })}
            className={`flex min-h-[48px] items-center justify-center rounded-xl border text-sm font-semibold transition ${
              theme.timeFormat === '24h'
                ? 'border-primary bg-primary-soft text-primary'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            24 horas
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
          Color principal
        </h3>
        <div className="grid grid-cols-4 gap-2.5">
          {THEME_COLOR_PRESETS.map((preset) => {
            const isSelected = theme.primaryColor.toLowerCase() === preset.hex.toLowerCase();
            return (
              <button
                key={preset.hex}
                type="button"
                onClick={() => onChangeTheme({ ...theme, primaryColor: preset.hex })}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs font-medium transition ${
                  isSelected
                    ? 'border-primary bg-primary-soft text-primary'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: preset.hex }}
                >
                  {isSelected ? <CheckIcon className="h-3.5 w-3.5" /> : null}
                </span>
                <span>{preset.name}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 dark:border-slate-700">
          <label htmlFor="custom-primary-color" className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Color personalizado
          </label>
          <input
            id="custom-primary-color"
            type="color"
            value={theme.primaryColor}
            onChange={(event) => onChangeTheme({ ...theme, primaryColor: event.target.value })}
            className="h-9 w-12 cursor-pointer rounded-lg border-0 bg-transparent"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
          Vista previa del tema
        </h3>
        <div className="flex items-center gap-3">
          <BrandLogo className="h-11 w-11 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">CronoApp</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              El icono principal y los controles se adaptan al color seleccionado.
            </p>
          </div>
          <span className="bg-primary rounded-xl px-3 py-1.5 text-xs font-semibold text-white">
            Botón
          </span>
        </div>
      </div>
    </section>
  );
}
