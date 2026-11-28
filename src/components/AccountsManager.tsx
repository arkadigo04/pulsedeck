"use client";

import { useState, FormEvent } from "react";
import {
  Cpu,
  Eye,
  EyeOff,
  Hash,
  Info,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Send,
  Shield,
  Trash2,
  Webhook,
  X,
} from "lucide-react";
import { PLATFORM_CONFIG } from "@/lib/platforms";
import type { PublicSocialAccount } from "@/lib/serializers";
import {
  SOCIAL_PLATFORMS,
  type AuthMode,
  type SocialPlatform,
} from "@/lib/types";
import { PlatformBadge, PlatformIcon } from "@/components/PlatformIcon";
import { ToastStack, useToasts } from "@/components/Toast";

interface FormState {
  platform: SocialPlatform;
  authMode: AuthMode;
  name: string;
  handle: string;
  externalAccountId: string;
  webhookUrl: string;
  accessToken: string;
  refreshToken: string;
  clearAccessToken: boolean;
  clearRefreshToken: boolean;
  clearExtraSecrets: boolean;
  apiKey: string;
  apiSecret: string;
  accessSecret: string;
  privacyLevel:
    | "SELF_ONLY"
    | "PUBLIC_TO_EVERYONE"
    | "MUTUAL_FOLLOW_FRIENDS"
    | "FOLLOWER_OF_CREATOR";
  privacyStatus: "private" | "unlisted" | "public";
  defaultTitle: string;
  isActive: boolean;
}

const EMPTY_FORM: FormState = {
  platform: "INSTAGRAM",
  authMode: "WEBHOOK",
  name: "",
  handle: "",
  externalAccountId: "",
  webhookUrl: "",
  accessToken: "",
  refreshToken: "",
  clearAccessToken: false,
  clearRefreshToken: false,
  clearExtraSecrets: false,
  apiKey: "",
  apiSecret: "",
  accessSecret: "",
  privacyLevel: "SELF_ONLY",
  privacyStatus: "private",
  defaultTitle: "",
  isActive: true,
};

const NATIVE_HELP: Record<
  SocialPlatform,
  { title: string; guide: string; tokenHint: string }
> = {
  INSTAGRAM: {
    title: "Meta Graph API v21.0",
    guide:
      "Necesitas el IG User ID de tu cuenta profesional vinculada a una Página de Facebook y un Token de larga duración con permisos instagram_basic e instagram_content_publish.",
    tokenHint: "Page/User Access Token de Meta Graph API",
  },
  X: {
    title: "X API v2 (+ OAuth 1.0a para imágenes)",
    guide:
      "Para publicar solo texto basta un Access Token OAuth 2.0 (tweet.write, users.read). Para adjuntar imágenes en X añade también API Key, API Secret y Access Secret (OAuth 1.0a).",
    tokenHint: "OAuth 2.0 Bearer Token o OAuth 1.0a Access Token",
  },
  LINKEDIN: {
    title: "LinkedIn REST API (202405)",
    guide:
      "Introduce tu Author URN (urn:li:person:... para perfil o urn:li:organization:... para página) y un Access Token con permisos w_member_social (y openid/profile para probar).",
    tokenHint: "OAuth 2.0 Access Token de LinkedIn",
  },
  TIKTOK: {
    title: "TikTok Content Posting API v2",
    guide:
      "Usa un Access Token con scopes video.publish y user.info.basic. Si tu app de TikTok aún no está auditada, mantén la privacidad en SELF_ONLY.",
    tokenHint: "OAuth 2.0 Access Token de TikTok",
  },
  YOUTUBE: {
    title: "YouTube Data API v3",
    guide:
      "Pega un Access Token OAuth 2.0 de Google con scopes youtube.upload y youtube.readonly. La primera línea del post se usará como título (máx. 100 caracteres).",
    tokenHint: "OAuth 2.0 Access Token de Google",
  },
};

export function AccountsManager({
  initialAccounts,
}: {
  initialAccounts: PublicSocialAccount[];
}) {
  const [accounts, setAccounts] = useState<PublicSocialAccount[]>(initialAccounts);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<PublicSocialAccount | null>(
    null
  );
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
      authMode: account.authMode,
      name: account.name,
      handle: `@${account.handle}`,
      externalAccountId: account.externalAccountId ?? "",
      webhookUrl: account.webhookUrl ?? "",
      accessToken: "",
      refreshToken: "",
      clearAccessToken: false,
      clearRefreshToken: false,
      clearExtraSecrets: false,
      apiKey: "",
      apiSecret: "",
      accessSecret: "",
      privacyLevel: account.publicConfig.privacyLevel ?? "SELF_ONLY",
      privacyStatus: account.publicConfig.privacyStatus ?? "private",
      defaultTitle: account.publicConfig.defaultTitle ?? "",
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

      const configPayload: Record<string, unknown> = {};
      if (form.platform === "X") {
        if (form.apiKey.trim()) configPayload.apiKey = form.apiKey.trim();
        if (form.apiSecret.trim()) configPayload.apiSecret = form.apiSecret.trim();
        if (form.accessSecret.trim()) {
          configPayload.accessSecret = form.accessSecret.trim();
        }
      } else if (form.platform === "TIKTOK") {
        configPayload.privacyLevel = form.privacyLevel;
      } else if (form.platform === "YOUTUBE") {
        configPayload.privacyStatus = form.privacyStatus;
        configPayload.defaultTitle = form.defaultTitle.trim();
      }

      const payload: Record<string, unknown> = {
        platform: form.platform,
        authMode: form.authMode,
        name: form.name,
        handle: form.handle,
        externalAccountId: form.externalAccountId,
        webhookUrl: form.webhookUrl,
        config: configPayload,
        isActive: form.isActive,
      };

      if (editingAccount) {
        if (form.clearAccessToken) {
          payload.clearAccessToken = true;
        } else if (form.accessToken.trim().length > 0) {
          payload.accessToken = form.accessToken.trim();
        }

        if (form.clearRefreshToken) {
          payload.clearRefreshToken = true;
        } else if (form.refreshToken.trim().length > 0) {
          payload.refreshToken = form.refreshToken.trim();
        }

        if (form.clearExtraSecrets) {
          payload.clearExtraSecrets = true;
        }
      } else {
        if (form.accessToken.trim().length > 0) {
          payload.accessToken = form.accessToken.trim();
        }
        if (form.refreshToken.trim().length > 0) {
          payload.refreshToken = form.refreshToken.trim();
        }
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

  async function handleTestConnection(account: PublicSocialAccount) {
    setTestingId(account.id);
    try {
      const response = await fetch(`/api/accounts/${account.id}/test`, {
        method: "POST",
      });
      const data = (await response.json()) as {
        ok?: boolean;
        detail?: string;
        message?: string;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        pushToast("error", data.error ?? "No se pudo verificar la conexión.");
        return;
      }

      pushToast(
        "success",
        data.detail ?? data.message ?? "Conexión verificada con éxito."
      );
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

  const nativeGuide = NATIVE_HELP[form.platform];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
            Cuentas y Conectores
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Conecta tus perfiles mediante API nativa directa o mediante webhooks (n8n/Make).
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
            <Cpu className="h-5 w-5 text-indigo-400" />
          </div>
          <h2 className="mt-4 text-sm font-semibold text-zinc-100">
            Aún no hay cuentas conectadas
          </h2>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-zinc-400">
            Añade tu primera cuenta de Instagram, X, LinkedIn, TikTok o YouTube en modo API Nativa o Webhook.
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
            const isNative = account.authMode === "NATIVE";
            const canTest = isNative
              ? account.hasAccessToken
              : Boolean(account.webhookUrl);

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
                      <div className="flex flex-wrap items-center gap-2">
                        <PlatformBadge platform={account.platform} />
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium ${
                            isNative
                              ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-300"
                              : "border-zinc-700 bg-zinc-800/80 text-zinc-300"
                          }`}
                        >
                          {isNative ? (
                            <Cpu className="h-3 w-3" />
                          ) : (
                            <Webhook className="h-3 w-3" />
                          )}
                          <span>{isNative ? "API Nativa" : "Webhook"}</span>
                        </span>
                      </div>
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
                    {isNative ? (
                      <>
                        {account.externalAccountId && (
                          <div className="flex items-center gap-2 text-zinc-400">
                            <Hash className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                            <span className="truncate font-mono text-[11px] text-zinc-300">
                              {account.externalAccountId}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center gap-2 text-zinc-400">
                          <KeyRound className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                          {account.hasAccessToken ? (
                            <span className="font-mono text-[11px] text-emerald-400/90">
                              Token guardado ({account.tokenPreview})
                            </span>
                          ) : (
                            <span className="text-amber-400/90">
                              Falta Access Token
                            </span>
                          )}
                        </div>
                        {account.hasExtraSecrets && (
                          <div className="flex items-center gap-2 text-zinc-400">
                            <Shield className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                            <span className="font-mono text-[11px] text-indigo-300">
                              Claves OAuth 1.0a guardadas
                            </span>
                          </div>
                        )}
                        {account.platform === "TIKTOK" && (
                          <p className="text-[11px] text-zinc-500">
                            Privacidad:{" "}
                            <span className="text-zinc-300">
                              {account.publicConfig.privacyLevel ?? "SELF_ONLY"}
                            </span>
                          </p>
                        )}
                        {account.platform === "YOUTUBE" && (
                          <p className="text-[11px] text-zinc-500">
                            Visibilidad:{" "}
                            <span className="text-zinc-300">
                              {account.publicConfig.privacyStatus ?? "private"}
                            </span>
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-2 text-zinc-400">
                          <Webhook className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                          {account.webhookUrl ? (
                            <span className="truncate font-mono text-[11px] text-zinc-300">
                              {account.webhookUrl}
                            </span>
                          ) : (
                            <span className="text-zinc-600">
                              Sin webhook configurado
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-zinc-400">
                          <KeyRound className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                          {account.hasAccessToken ? (
                            <span className="font-mono text-[11px] text-emerald-400/90">
                              Bearer guardado ({account.tokenPreview})
                            </span>
                          ) : (
                            <span className="text-zinc-600">Sin access token</span>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/70 pt-4">
                  <button
                    type="button"
                    onClick={() => handleTestConnection(account)}
                    disabled={!canTest || isTesting}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-indigo-500/40 hover:bg-indigo-500/10 hover:text-indigo-300 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {isTesting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>Probar conexión</span>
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
          <div className="safe-bottom max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl sm:rounded-2xl">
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

              {/* Auth Mode Switcher */}
              <div>
                <span className="mb-2 block text-xs font-medium uppercase tracking-wider text-zinc-400">
                  Modo de conexión
                </span>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900/70 p-1">
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, authMode: "NATIVE" }))}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                      form.authMode === "NATIVE"
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    <span>API Nativa</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, authMode: "WEBHOOK" }))}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                      form.authMode === "WEBHOOK"
                        ? "bg-zinc-800 text-zinc-100 shadow-sm"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <Webhook className="h-3.5 w-3.5" />
                    <span>Webhook</span>
                  </button>
                </div>
              </div>

              {/* Brand Name & Handle */}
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

              {/* WEBHOOK MODE FIELDS */}
              {form.authMode === "WEBHOOK" && (
                <div>
                  <label
                    htmlFor="acc-webhook"
                    className="mb-1.5 block text-xs font-medium text-zinc-300"
                  >
                    Webhook URL{" "}
                    <span className="text-zinc-500">(n8n / Make / propio)</span>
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
              )}

              {/* NATIVE MODE GUIDE + DYNAMIC PLATFORM FIELDS */}
              {form.authMode === "NATIVE" && (
                <div className="space-y-4 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-3.5">
                  <div className="flex items-start gap-2.5 text-xs text-indigo-200">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
                    <div>
                      <p className="font-semibold">{nativeGuide.title}</p>
                      <p className="mt-0.5 leading-relaxed text-indigo-200/80">
                        {nativeGuide.guide}
                      </p>
                    </div>
                  </div>

                  {/* External Account ID (IG, LinkedIn, optional YouTube) */}
                  {(form.platform === "INSTAGRAM" ||
                    form.platform === "LINKEDIN" ||
                    form.platform === "YOUTUBE") && (
                    <div>
                      <label
                        htmlFor="acc-external-id"
                        className="mb-1.5 block text-xs font-medium text-zinc-300"
                      >
                        {form.platform === "INSTAGRAM"
                          ? "IG User ID"
                          : form.platform === "LINKEDIN"
                            ? "Author URN"
                            : "Channel ID (opcional)"}
                      </label>
                      <input
                        id="acc-external-id"
                        type="text"
                        required={
                          form.platform === "INSTAGRAM" ||
                          form.platform === "LINKEDIN"
                        }
                        value={form.externalAccountId}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            externalAccountId: e.target.value,
                          }))
                        }
                        placeholder={
                          form.platform === "INSTAGRAM"
                            ? "17841400000000000"
                            : form.platform === "LINKEDIN"
                              ? "urn:li:person:AbC123 o urn:li:organization:12345"
                              : "UCxxxxxxxxxxxxxxxx"
                        }
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-950/90 px-3 py-2 font-mono text-xs text-zinc-100 placeholder-zinc-600 outline-none focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>
                  )}

                  {/* X OAuth 1.0a extra keys */}
                  {form.platform === "X" && (
                    <div className="space-y-3 border-t border-indigo-500/15 pt-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-zinc-300">
                          Claves OAuth 1.0a{" "}
                          <span className="text-zinc-500">
                            (opcional, para subir imágenes)
                          </span>
                        </span>
                        {editingAccount?.hasExtraSecrets &&
                          !form.clearExtraSecrets && (
                            <button
                              type="button"
                              onClick={() =>
                                setForm((f) => ({
                                  ...f,
                                  apiKey: "",
                                  apiSecret: "",
                                  accessSecret: "",
                                  clearExtraSecrets: true,
                                }))
                              }
                              className="text-[11px] text-red-400 hover:text-red-300"
                            >
                              Borrar claves OAuth 1.0a
                            </button>
                          )}
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        <input
                          type="password"
                          disabled={form.clearExtraSecrets}
                          value={form.apiKey}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, apiKey: e.target.value }))
                          }
                          placeholder={
                            editingAccount?.hasExtraSecrets
                              ? "API Key (guardada)"
                              : "API Key"
                          }
                          aria-label="X API Key"
                          className="w-full rounded-xl border border-zinc-800 bg-zinc-950/90 px-2.5 py-2 font-mono text-xs text-zinc-100 placeholder-zinc-600 outline-none focus:border-indigo-500/70 disabled:opacity-50"
                        />
                        <input
                          type="password"
                          disabled={form.clearExtraSecrets}
                          value={form.apiSecret}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, apiSecret: e.target.value }))
                          }
                          placeholder={
                            editingAccount?.hasExtraSecrets
                              ? "API Secret (guardado)"
                              : "API Secret"
                          }
                          aria-label="X API Secret"
                          className="w-full rounded-xl border border-zinc-800 bg-zinc-950/90 px-2.5 py-2 font-mono text-xs text-zinc-100 placeholder-zinc-600 outline-none focus:border-indigo-500/70 disabled:opacity-50"
                        />
                        <input
                          type="password"
                          disabled={form.clearExtraSecrets}
                          value={form.accessSecret}
                          onChange={(e) =>
                            setForm((f) => ({
                              ...f,
                              accessSecret: e.target.value,
                            }))
                          }
                          placeholder={
                            editingAccount?.hasExtraSecrets
                              ? "Access Secret (guardado)"
                              : "Access Secret"
                          }
                          aria-label="X Access Secret"
                          className="w-full rounded-xl border border-zinc-800 bg-zinc-950/90 px-2.5 py-2 font-mono text-xs text-zinc-100 placeholder-zinc-600 outline-none focus:border-indigo-500/70 disabled:opacity-50"
                        />
                      </div>
                    </div>
                  )}

                  {/* TikTok Privacy */}
                  {form.platform === "TIKTOK" && (
                    <div>
                      <label
                        htmlFor="acc-tiktok-privacy"
                        className="mb-1.5 block text-xs font-medium text-zinc-300"
                      >
                        Privacidad por defecto
                      </label>
                      <select
                        id="acc-tiktok-privacy"
                        value={form.privacyLevel}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            privacyLevel: e.target.value as FormState["privacyLevel"],
                          }))
                        }
                        className="w-full rounded-xl border border-zinc-800 bg-zinc-950/90 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-indigo-500/70"
                      >
                        <option value="SELF_ONLY">
                          SELF_ONLY (Solo yo · ideal sin auditoría)
                        </option>
                        <option value="PUBLIC_TO_EVERYONE">
                          PUBLIC_TO_EVERYONE (Público)
                        </option>
                        <option value="MUTUAL_FOLLOW_FRIENDS">
                          MUTUAL_FOLLOW_FRIENDS (Amigos)
                        </option>
                        <option value="FOLLOWER_OF_CREATOR">
                          FOLLOWER_OF_CREATOR (Seguidores)
                        </option>
                      </select>
                    </div>
                  )}

                  {/* YouTube Privacy + Default Title */}
                  {form.platform === "YOUTUBE" && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="acc-yt-privacy"
                          className="mb-1.5 block text-xs font-medium text-zinc-300"
                        >
                          Privacidad por defecto
                        </label>
                        <select
                          id="acc-yt-privacy"
                          value={form.privacyStatus}
                          onChange={(e) =>
                            setForm((f) => ({
                              ...f,
                              privacyStatus: e.target
                                .value as FormState["privacyStatus"],
                            }))
                          }
                          className="w-full rounded-xl border border-zinc-800 bg-zinc-950/90 px-3 py-2 text-xs text-zinc-100 outline-none focus:border-indigo-500/70"
                        >
                          <option value="private">private (Privado)</option>
                          <option value="unlisted">unlisted (Oculto)</option>
                          <option value="public">public (Público)</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="acc-yt-title"
                          className="mb-1.5 block text-xs font-medium text-zinc-300"
                        >
                          Título fallback (opcional)
                        </label>
                        <input
                          id="acc-yt-title"
                          type="text"
                          value={form.defaultTitle}
                          onChange={(e) =>
                            setForm((f) => ({
                              ...f,
                              defaultTitle: e.target.value,
                            }))
                          }
                          placeholder="Nuevo Short"
                          className="w-full rounded-xl border border-zinc-800 bg-zinc-950/90 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-600 outline-none focus:border-indigo-500/70"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Access Token */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="acc-token"
                    className="text-xs font-medium text-zinc-300"
                  >
                    Access Token{" "}
                    <span className="text-zinc-500">
                      {form.authMode === "NATIVE" ? "(requerido)" : "(opcional)"}
                    </span>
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
                          : form.authMode === "NATIVE"
                            ? nativeGuide.tokenHint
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

              {/* Optional Refresh Token for Native TikTok / YouTube / X / LinkedIn */}
              {form.authMode === "NATIVE" &&
                (form.platform === "TIKTOK" ||
                  form.platform === "YOUTUBE" ||
                  form.platform === "X" ||
                  form.platform === "LINKEDIN") && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label
                        htmlFor="acc-refresh-token"
                        className="text-xs font-medium text-zinc-300"
                      >
                        Refresh Token{" "}
                        <span className="text-zinc-500">(opcional)</span>
                      </label>
                      {editingAccount?.hasRefreshToken &&
                        !form.clearRefreshToken && (
                          <button
                            type="button"
                            onClick={() =>
                              setForm((f) => ({
                                ...f,
                                refreshToken: "",
                                clearRefreshToken: true,
                              }))
                            }
                            className="text-[11px] text-red-400 hover:text-red-300"
                          >
                            Quitar refresh token
                          </button>
                        )}
                    </div>
                    <input
                      id="acc-refresh-token"
                      type="password"
                      disabled={form.clearRefreshToken}
                      value={form.refreshToken}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, refreshToken: e.target.value }))
                      }
                      placeholder={
                        form.clearRefreshToken
                          ? "Se eliminará al guardar"
                          : editingAccount?.hasRefreshToken
                            ? "Guardado (dejar vacío para mantener)"
                            : "Refresh token OAuth 2.0"
                      }
                      autoComplete="new-password"
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-900/70 px-3 py-2 font-mono text-xs text-zinc-100 placeholder-zinc-600 outline-none focus:border-indigo-500/70 disabled:opacity-50"
                    />
                  </div>
                )}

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
