"use client";

import { useState, FormEvent } from "react";
import {
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Send,
  Trash2,
  Webhook,
  X,
} from "lucide-react";
import { PLATFORM_CONFIG } from "@/lib/platforms";
import type { PublicSocialAccount } from "@/lib/serializers";
import { SOCIAL_PLATFORMS, type SocialPlatform } from "@/lib/types";
import { PlatformBadge, PlatformIcon } from "@/components/PlatformIcon";
import { ToastStack, useToasts } from "@/components/Toast";

interface FormState {
  platform: SocialPlatform;
  name: string;
  handle: string;
  webhookUrl: string;
  accessToken: string;
  clearAccessToken: boolean;
  isActive: boolean;
}

const EMPTY_FORM: FormState = {
  platform: "INSTAGRAM",
  name: "",
  handle: "",
  webhookUrl: "",
  accessToken: "",
  clearAccessToken: false,
  isActive: true,
};

export function AccountsManager({
  initialAccounts,
}: {
  initialAccounts: PublicSocialAccount[];
}) {
  const [accounts, setAccounts] = useState<PublicSocialAccount[]>(initialAccounts);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<PublicSocialAccount | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [showTokenInput, setShowTokenInput] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [testingId, setTestingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const { toasts, pushToast, dismissToast } = useToasts();

  function openCreateModal() {
    setEditingAccount(null);
    setForm(EMPTY_FORM);
    setShowTokenInput(false);
    setFormError(null);
    setIsModalOpen(true);
  }

  function openEditModal(account: PublicSocialAccount) {
    setEditingAccount(account);
    setForm({
      platform: account.platform,
      name: account.name,
      handle: `@${account.handle}`,
      webhookUrl: account.webhookUrl ?? "",
      accessToken: "",
      clearAccessToken: false,
      isActive: account.isActive,
    });
    setShowTokenInput(false);
    setFormError(null);
    setIsModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setIsModalOpen(false);
    setEditingAccount(null);
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSaving(true);

    try {
      const url = editingAccount
        ? `/api/accounts/${editingAccount.id}`
        : "/api/accounts";
      const method = editingAccount ? "PATCH" : "POST";

      const payload: Record<string, unknown> = {
        platform: form.platform,
        name: form.name,
        handle: form.handle,
        webhookUrl: form.webhookUrl,
        isActive: form.isActive,
      };

      if (editingAccount) {
        if (form.clearAccessToken) {
          payload.clearAccessToken = true;
        } else if (form.accessToken.trim().length > 0) {
          payload.accessToken = form.accessToken.trim();
        }
      } else if (form.accessToken.trim().length > 0) {
        payload.accessToken = form.accessToken.trim();
      }

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        account?: PublicSocialAccount;
        error?: string;
      };

      if (!response.ok || !data.account) {
        setFormError(data.error ?? "No se pudo guardar la cuenta.");
        setSaving(false);
        return;
      }

      const saved = data.account;
      if (editingAccount) {
        setAccounts((prev) =>
          prev.map((item) => (item.id === saved.id ? saved : item))
        );
        pushToast("success", `Cuenta @${saved.handle} actualizada.`);
      } else {
        setAccounts((prev) => [saved, ...prev]);
        pushToast("success", `Cuenta @${saved.handle} conectada.`);
      }

      setSaving(false);
      setIsModalOpen(false);
      setEditingAccount(null);
    } catch {
      setFormError("Error de conexión al guardar la cuenta.");
      setSaving(false);
    }
  }

  async function handleToggleActive(account: PublicSocialAccount) {
    setTogglingId(account.id);
    try {
      const response = await fetch(`/api/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !account.isActive }),
      });

      const data = (await response.json()) as {
        account?: PublicSocialAccount;
        error?: string;
      };

      if (!response.ok || !data.account) {
        pushToast("error", data.error ?? "No se pudo cambiar el estado.");
        return;
      }

      setAccounts((prev) =>
        prev.map((item) => (item.id === account.id ? data.account! : item))
      );
      pushToast(
        "success",
        data.account.isActive
          ? `@${account.handle} activada.`
          : `@${account.handle} pausada.`
      );
    } catch {
      pushToast("error", "Error de red al actualizar el estado.");
    } finally {
      setTogglingId(null);
    }
  }

  async function handleTestWebhook(account: PublicSocialAccount) {
    setTestingId(account.id);
    try {
      const response = await fetch(`/api/accounts/${account.id}/test`, {
        method: "POST",
      });
      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        pushToast("error", data.error ?? "El webhook devolvió un error.");
        return;
      }

      pushToast("success", data.message ?? "Webhook probado con éxito.");
    } catch {
      pushToast("error", "Error al contactar con el endpoint de prueba.");
    } finally {
      setTestingId(null);
    }
  }

  async function handleDelete(account: PublicSocialAccount) {
    setDeletingId(account.id);
    try {
      const response = await fetch(`/api/accounts/${account.id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const data = (await response.json()) as { error?: string };
        pushToast("error", data.error ?? "No se pudo eliminar la cuenta.");
        return;
      }

      setAccounts((prev) => prev.filter((item) => item.id !== account.id));
      setConfirmDeleteId(null);
      pushToast("success", `Cuenta @${account.handle} eliminada.`);
    } catch {
      pushToast("error", "Error de conexión al eliminar la cuenta.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
            Cuentas y Conectores
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Conecta tus perfiles sociales, webhooks de n8n/Make y tokens opcionales.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500"
        >
          <Plus className="h-4 w-4" />
          Añadir cuenta
        </button>
      </div>

      {/* Accounts List */}
      {accounts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900">
            <Webhook className="h-5 w-5 text-indigo-400" />
          </div>
          <h2 className="mt-4 text-sm font-semibold text-zinc-100">
            Aún no hay cuentas conectadas
          </h2>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-zinc-400">
            Añade tu primera cuenta de Instagram, X, LinkedIn, TikTok o YouTube y configura su webhook para automatizar tus publicaciones.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            Conectar primera cuenta
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {accounts.map((account) => {
            const isTesting = testingId === account.id;
            const isToggling = togglingId === account.id;
            const isDeleting = deletingId === account.id;
            const isConfirmingDelete = confirmDeleteId === account.id;

            return (
              <article
                key={account.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                  account.isActive
                    ? "border-zinc-800/90 bg-zinc-900/60"
                    : "border-zinc-800/50 bg-zinc-900/30 opacity-75"
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-2">
                      <PlatformBadge platform={account.platform} />
                      <div>
                        <h2 className="truncate text-base font-semibold text-zinc-100">
                          {account.name}
                        </h2>
                        <p className="truncate text-xs text-zinc-400">
                          @{account.handle}
                        </p>
                      </div>
                    </div>

                    {/* Active / Paused Switch */}
                    <button
                      type="button"
                      onClick={() => handleToggleActive(account)}
                      disabled={isToggling}
                      role="switch"
                      aria-checked={account.isActive}
                      aria-label={
                        account.isActive ? "Desactivar cuenta" : "Activar cuenta"
                      }
                      className="flex shrink-0 items-center gap-2 rounded-full border border-zinc-800 bg-zinc-950/80 px-2.5 py-1 text-xs font-medium transition hover:border-zinc-700"
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          account.isActive ? "bg-emerald-400" : "bg-zinc-600"
                        }`}
                      />
                      <span className="text-zinc-300">
                        {isToggling
                          ? "..."
                          : account.isActive
                            ? "Activa"
                            : "Pausada"}
                      </span>
                    </button>
                  </div>

                  {/* Connector metadata */}
                  <div className="space-y-2 rounded-xl border border-zinc-800/70 bg-zinc-950/60 p-3 text-xs">
                    <div className="flex items-center gap-2 text-zinc-400">
                      <Webhook className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                      {account.webhookUrl ? (
                        <span className="truncate font-mono text-[11px] text-zinc-300">
                          {account.webhookUrl}
                        </span>
                      ) : (
                        <span className="text-zinc-600">Sin webhook configurado</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-zinc-400">
                      <KeyRound className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                      {account.hasAccessToken ? (
                        <span className="font-mono text-[11px] text-emerald-400/90">
                          Token guardado ({account.tokenPreview})
                        </span>
                      ) : (
                        <span className="text-zinc-600">Sin access token</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/70 pt-4">
                  <button
                    type="button"
                    onClick={() => handleTestWebhook(account)}
                    disabled={!account.webhookUrl || isTesting}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-indigo-500/40 hover:bg-indigo-500/10 hover:text-indigo-300 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {isTesting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>Probar Webhook</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(account)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Editar</span>
                    </button>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDelete(account)}
                          disabled={isDeleting}
                          className="rounded-xl bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-red-500 disabled:opacity-50"
                        >
                          {isDeleting ? "..." : "Confirmar"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-xl border border-zinc-800 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-400 hover:text-zinc-200"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(account.id)}
                        aria-label={`Eliminar cuenta ${account.name}`}
                        className="rounded-xl border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-400 transition hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <div className="safe-bottom w-full max-w-lg rounded-t-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-4">
              <h2
                id="account-modal-title"
                className="text-base font-semibold text-zinc-100"
              >
                {editingAccount ? "Editar cuenta" : "Conectar nueva cuenta"}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Cerrar"
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {/* Platform Selector */}
              <div>
                <span className="mb-2 block text-xs font-medium uppercase tracking-wider text-zinc-400">
                  Plataforma
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {SOCIAL_PLATFORMS.map((platform) => {
                    const cfg = PLATFORM_CONFIG[platform];
                    const selected = form.platform === platform;
                    return (
                      <button
                        key={platform}
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, platform }))}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                          selected
                            ? cfg.pillActiveClass
                            : "border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                        }`}
                      >
                        <PlatformIcon platform={platform} className="h-3.5 w-3.5" />
                        <span>{cfg.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="acc-name"
                    className="mb-1.5 block text-xs font-medium text-zinc-300"
                  >
                    Nombre de marca
                  </label>
                  <input
                    id="acc-name"
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Mi Negocio"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 outline-none focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="acc-handle"
                    className="mb-1.5 block text-xs font-medium text-zinc-300"
                  >
                    Handle (@usuario)
                  </label>
                  <input
                    id="acc-handle"
                    type="text"
                    required
                    value={form.handle}
                    onChange={(e) => setForm((f) => ({ ...f, handle: e.target.value }))}
                    placeholder="@minegocio"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 outline-none focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="acc-webhook"
                  className="mb-1.5 block text-xs font-medium text-zinc-300"
                >
                  Webhook URL <span className="text-zinc-500">(n8n / Make / propio)</span>
                </label>
                <input
                  id="acc-webhook"
                  type="url"
                  value={form.webhookUrl}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, webhookUrl: e.target.value }))
                  }
                  placeholder="https://n8n.tudominio.com/webhook/pulsedeck"
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 px-3 py-2 font-mono text-xs text-zinc-100 placeholder-zinc-600 outline-none focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="acc-token"
                    className="text-xs font-medium text-zinc-300"
                  >
                    Access Token <span className="text-zinc-500">(opcional)</span>
                  </label>
                  {editingAccount?.hasAccessToken && !form.clearAccessToken && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          accessToken: "",
                          clearAccessToken: true,
                        }))
                      }
                      className="text-[11px] text-red-400 hover:text-red-300"
                    >
                      Quitar token actual ({editingAccount.tokenPreview})
                    </button>
                  )}
                </div>

                <div className="relative">
                  <input
                    id="acc-token"
                    type={showTokenInput ? "text" : "password"}
                    disabled={form.clearAccessToken}
                    value={form.accessToken}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, accessToken: e.target.value }))
                    }
                    placeholder={
                      form.clearAccessToken
                        ? "Se eliminará al guardar"
                        : editingAccount?.hasAccessToken
                          ? "Dejar vacío para mantener el actual"
                          : "Bearer token o secreto opcional"
                    }
                    autoComplete="new-password"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 py-2 pr-10 pl-3 font-mono text-xs text-zinc-100 placeholder-zinc-600 outline-none focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowTokenInput((prev) => !prev)}
                    aria-label={
                      showTokenInput ? "Ocultar token" : "Mostrar token"
                    }
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                  >
                    {showTokenInput ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, isActive: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 accent-indigo-600"
                />
                <span>Cuenta activa para programar publicaciones</span>
              </label>

              {formError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 border-t border-zinc-800/80 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>
                    {editingAccount ? "Guardar cambios" : "Crear cuenta"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
