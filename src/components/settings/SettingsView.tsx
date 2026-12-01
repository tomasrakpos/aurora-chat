'use client';

import React, { useState } from 'react';
import { Check, Globe, Menu, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/components/ui/ThemeProvider';
import { useToast } from '@/components/ui/Toast';
import { useI18n } from '@/i18n';
import { apiFetch } from '@/lib/api-client';
import type {
  Locale,
  ModelRecord,
  Profile,
  ProviderRecord,
  ThemeMode,
  UserSettings,
} from '@/types/domain';

export function SettingsView({
  profile,
  settings,
  providers,
  models,
  onRefresh,
  onOpenMobileSidebar,
}: {
  profile: Profile;
  settings: UserSettings;
  providers: ProviderRecord[];
  models: ModelRecord[];
  onRefresh: () => Promise<void>;
  onOpenMobileSidebar: () => void;
}) {
  const { t, locale, setLocale } = useI18n();
  const { theme, setTheme } = useTheme();
  const { notify } = useToast();

  const [username, setUsername] = useState(profile.username ?? '');
  const [fullName, setFullName] = useState(profile.full_name ?? '');
  const [defaultProviderId, setDefaultProviderId] = useState(settings.default_provider_id ?? '');
  const [defaultModel, setDefaultModel] = useState(settings.default_model ?? '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify({
          username: username.trim() || undefined,
          fullName: fullName.trim() || null,
          theme,
          locale,
          defaultProviderId: defaultProviderId || null,
          defaultModel: defaultModel || null,
        }),
      });
      notify(t.settings.savedToast, 'success');
      await onRefresh();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleThemeSelect = (next: ThemeMode) => {
    setTheme(next);
  };

  const handleLocaleSelect = (next: Locale) => {
    setLocale(next);
  };

  const availableModels = models.filter(
    (m) => m.is_enabled && (!defaultProviderId || m.provider_id === defaultProviderId),
  );

  return (
    <div className="flex h-screen flex-1 flex-col bg-canvas overflow-y-auto min-w-0">
      <header className="flex items-center gap-3 border-b border-border px-6 py-4 bg-canvas/90 backdrop-blur-md sticky top-0 z-20">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="lg:hidden rounded-lg border border-border bg-surface p-1.5 text-fg-secondary"
        >
          <Menu className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-base sm:text-lg font-semibold tracking-tight text-fg">
            {t.settings.title}
          </h1>
          <p className="text-xs text-fg-secondary hidden sm:block mt-0.5">{t.settings.subtitle}</p>
        </div>
      </header>

      <form
        onSubmit={handleSave}
        className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-6 space-y-6"
      >
        {/* Theme Section */}
        <section className="rounded-2xl border border-border bg-surface p-5 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
            {t.settings.appearance}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleThemeSelect('dark')}
              className={`flex items-center justify-between rounded-xl border p-3.5 text-xs transition-colors ${
                theme === 'dark'
                  ? 'border-fg bg-elevated text-fg font-semibold'
                  : 'border-border bg-canvas text-fg-secondary hover:text-fg'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Moon className="h-4 w-4" />
                <span>{t.settings.darkTheme}</span>
              </span>
              {theme === 'dark' && <Check className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => handleThemeSelect('light')}
              className={`flex items-center justify-between rounded-xl border p-3.5 text-xs transition-colors ${
                theme === 'light'
                  ? 'border-fg bg-elevated text-fg font-semibold'
                  : 'border-border bg-canvas text-fg-secondary hover:text-fg'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Sun className="h-4 w-4" />
                <span>{t.settings.lightTheme}</span>
              </span>
              {theme === 'light' && <Check className="h-4 w-4" />}
            </button>
          </div>
        </section>

        {/* Language & RTL Section */}
        <section className="rounded-2xl border border-border bg-surface p-5 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
            {t.settings.language}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleLocaleSelect('en')}
              className={`flex items-center justify-between rounded-xl border p-3.5 text-xs transition-colors ${
                locale === 'en'
                  ? 'border-fg bg-elevated text-fg font-semibold'
                  : 'border-border bg-canvas text-fg-secondary hover:text-fg'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Globe className="h-4 w-4" />
                <span>{t.settings.english}</span>
              </span>
              {locale === 'en' && <Check className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => handleLocaleSelect('fa')}
              className={`flex items-center justify-between rounded-xl border p-3.5 text-xs transition-colors ${
                locale === 'fa'
                  ? 'border-fg bg-elevated text-fg font-semibold'
                  : 'border-border bg-canvas text-fg-secondary hover:text-fg'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Globe className="h-4 w-4" />
                <span>{t.settings.persian}</span>
              </span>
              {locale === 'fa' && <Check className="h-4 w-4" />}
            </button>
          </div>
        </section>

        {/* Profile Identity */}
        <section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
            {t.settings.profile}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                {t.auth.usernameLabel}
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                dir="ltr"
                className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-fg focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                {t.auth.fullNameLabel}
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-fg focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Global Model Defaults */}
        <section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
            {t.settings.defaults}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                {t.workspaces.defaultProviderLabel}
              </label>
              <select
                value={defaultProviderId}
                onChange={(e) => {
                  setDefaultProviderId(e.target.value);
                  setDefaultModel('');
                }}
                className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-fg focus:outline-none"
              >
                <option value="">{t.common.none}</option>
                {providers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-fg-secondary mb-1">
                {t.workspaces.defaultModelLabel}
              </label>
              <select
                value={defaultModel}
                onChange={(e) => setDefaultModel(e.target.value)}
                className="w-full rounded-lg border border-border bg-elevated px-3 py-2 text-xs text-fg focus:outline-none"
              >
                <option value="">{t.common.none}</option>
                {availableModels.map((m) => (
                  <option key={m.id} value={m.model_id}>
                    {m.name || m.model_id}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-accent px-5 py-2.5 text-xs font-semibold text-accent-fg hover:opacity-90 disabled:opacity-50"
          >
            {saving ? t.common.loading : t.settings.saveSettings}
          </button>
        </div>
      </form>
    </div>
  );
}
