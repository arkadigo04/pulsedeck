"use client";

import { useEffect, useState, FormEvent } from "react";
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
import { toast } from "sonner";
import { Drawer } from "vaul";
import { PLATFORM_CONFIG } from "@/lib/platforms";
import type { PublicSocialAccount } from "@/lib/serializers";
import {
  SOCIAL_PLATFORMS,
  type AuthMode,
  type SocialPlatform,
} from "@/lib/types";
import { useMediaQuery } from "@/lib/use-media-query";
import { PlatformBadge, PlatformIcon } from "@/components/PlatformIcon";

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
  const isDesktop = useMediaQuery("(min-width: 768px)");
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

  useEffect(() => {
    if (!isModalOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) {
        setIsModalOpen(false);
        setEditingAccount(null);
        setFormError(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isModalOpen, saving]);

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
        toast.success(`Cuenta @${saved.handle} actualizada.`);
      } else {
        setAccounts((prev) => [saved, ...prev]);
        toast.success(`Cuenta @${saved.handle} conectada.`);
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
        toast.error(data.error ?? "No se pudo cambiar el estado.");
        return;
      }

      setAccounts((prev) =>
        prev.map((item) => (item.id === account.id ? data.account! : item))
      );
      toast.success(
        data.account.isActive
          ? `@${account.handle} activada.`
          : `@${account.handle} pausada.`
      );
    } catch {
      toast.error("Error de red al actualizar el estado.");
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
      const rawText = await response.text();
      let data: {
        ok?: boolean;
        detail?: string;
        message?: string;
        error?: string;
        upstreamStatus?: number | null;
        authMethodUsed?: string | null;
      } = {};

      if (rawText) {
        try {
          data = JSON.parse(rawText) as typeof data;
        } catch {
          data = {
            ok: false,
            error: `Respuesta inesperada (HTTP ${response.status}): ${rawText.slice(0, 180)}`,
          };
        }
      }

      if (!response.ok || !data.ok) {
        toast.error(
          data.error ?? `No se pudo verificar la conexión (HTTP ${response.status}).`
        );
        return;
      }

      toast.success(
        data.detail ?? data.message ?? "Conexión verificada con éxito."
      );
    } catch {
      toast.error("Error de red al contactar con el servidor de prueba.");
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
        toast.error(data.error ?? "No se pudo eliminar la cuenta.");
        return;
      }

      setAccounts((prev) => prev.filter((item) => item.id !== account.id));
      setConfirmDeleteId(null);
      toast.success(`Cuenta @${account.handle} eliminada.`);
    } catch {
      toast.error("Error de conexión al eliminar la cuenta.");
    } finally {
      setDeletingId(null);
    }
  }

  const nativeGuide = NATIVE_HELP[form.platform];

  const modalBody = (
    <>
      <div className="flex items-center justify-between border-b border-silver px-5 py-4 sm:px-6">
        <h2
          id="account-modal-title"
          className="font-display text-[19px] text-ink"
        >
          {editingAccount ? "Editar cuenta" : "Conectar cuenta"}
        </h2>
        <button
          type="button"
          onClick={closeModal}
          aria-label="Cerrar"
          className="kowalski-transition flex h-9 w-9 items-center justify-center rounded-full text-slate hover:bg-paper hover:text-ink active:scale-[0.95]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="safe-bottom flex-1 space-y-5 overflow-y-auto p-5 sm:p-6"
      >
        {/* Platform Selector */}
        <div>
          <span className="mb-2 block text-[12px] font-medium text-slate">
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
                  className={`kowalski-transition flex min-h-[44px] items-center gap-2 rounded-full border px-3.5 text-xs font-medium active:scale-[0.97] sm:min-h-[38px] ${
                    selected
                      ? "border-ink bg-ink text-white"
                      : "border-silver bg-white text-graphite hover:border-stone/60"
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
          <span className="mb-2 block text-[12px] font-medium text-slate">
            Modo de conexión
          </span>
          <div className="grid grid-cols-2 gap-1 rounded-full border border-silver bg-paper p-1">
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, authMode: "NATIVE" }))}
              className={`kowalski-transition flex min-h-[40px] items-center justify-center gap-1.5 rounded-full text-xs font-medium active:scale-[0.97] sm:min-h-[34px] ${
                form.authMode === "NATIVE"
                  ? "bg-ink text-white"
                  : "text-slate hover:text-graphite"
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              <span>API Nativa</span>
            </button>
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, authMode: "WEBHOOK" }))}
              className={`kowalski-transition flex min-h-[40px] items-center justify-center gap-1.5 rounded-full text-xs font-medium active:scale-[0.97] sm:min-h-[34px] ${
                form.authMode === "WEBHOOK"
                  ? "bg-ink text-white"
                  : "text-slate hover:text-graphite"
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
              className="mb-1.5 block text-[12px] font-medium text-graphite"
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
              className="kowalski-transition min-h-[44px] w-full rounded-lg border border-silver bg-white px-3 text-base text-graphite placeholder-stone outline-none focus:border-ink sm:text-[14px]"
            />
          </div>

          <div>
            <label
              htmlFor="acc-handle"
              className="mb-1.5 block text-[12px] font-medium text-graphite"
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
              className="kowalski-transition min-h-[44px] w-full rounded-lg border border-silver bg-white px-3 text-base text-graphite placeholder-stone outline-none focus:border-ink sm:text-[14px]"
            />
          </div>
        </div>

        {/* WEBHOOK MODE FIELDS */}
        {form.authMode === "WEBHOOK" && (
          <div>
            <label
              htmlFor="acc-webhook"
              className="mb-1.5 block text-[12px] font-medium text-graphite"
            >
              Webhook URL{" "}
              <span className="text-slate">(n8n / Make / propio)</span>
            </label>
            <input
              id="acc-webhook"
              type="url"
              value={form.webhookUrl}
              onChange={(e) =>
                setForm((f) => ({ ...f, webhookUrl: e.target.value }))
              }
              placeholder="https://n8n.tudominio.com/webhook/pulsedeck"
              className="kowalski-transition min-h-[44px] w-full rounded-lg border border-silver bg-white px-3 font-mono text-base text-graphite placeholder-stone outline-none focus:border-ink sm:text-[14px]"
            />
          </div>
        )}

        {/* NATIVE MODE GUIDE + DYNAMIC PLATFORM FIELDS */}
        {form.authMode === "NATIVE" && (
          <div className="space-y-4 rounded-xl border border-silver bg-paper/65 p-4">
            <div className="flex items-start gap-2.5 rounded-lg border border-[#0099ff]/20 bg-info-banner p-3 text-xs text-graphite">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-action-blue" />
              <div>
                <p className="font-semibold text-ink">{nativeGuide.title}</p>
                <p className="mt-0.5 leading-relaxed text-slate">
                  {nativeGuide.guide}
                </p>
              </div>
            </div>

            {(form.platform === "INSTAGRAM" ||
              form.platform === "LINKEDIN" ||
              form.platform === "YOUTUBE") && (
              <div>
                <label
                  htmlFor="acc-external-id"
                  className="mb-1.5 block text-[12px] font-medium text-graphite"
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
                    form.platform === "INSTAGRAM" || form.platform === "LINKEDIN"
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
                  className="kowalski-transition min-h-[44px] w-full rounded-lg border border-silver bg-white px-3 font-mono text-base text-graphite placeholder-stone outline-none focus:border-ink sm:text-[14px]"
                />
              </div>
            )}

            {form.platform === "X" && (
              <div className="space-y-3 border-t border-silver pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-graphite">
                    Claves OAuth 1.0a{" "}
                    <span className="font-normal text-slate">
                      (opcional, para adjuntar imágenes)
                    </span>
                  </span>
                  {editingAccount?.hasExtraSecrets && !form.clearExtraSecrets && (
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
                      className="text-[11px] font-medium text-[#c5221f] hover:underline"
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
                    className="kowalski-transition min-h-[44px] w-full rounded-lg border border-silver bg-white px-3 font-mono text-base text-graphite placeholder-stone outline-none focus:border-ink disabled:opacity-50 sm:text-[14px]"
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
                    className="kowalski-transition min-h-[44px] w-full rounded-lg border border-silver bg-white px-3 font-mono text-base text-graphite placeholder-stone outline-none focus:border-ink disabled:opacity-50 sm:text-[14px]"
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
                    className="kowalski-transition min-h-[44px] w-full rounded-lg border border-silver bg-white px-3 font-mono text-base text-graphite placeholder-stone outline-none focus:border-ink disabled:opacity-50 sm:text-[14px]"
                  />
                </div>
              </div>
            )}

            {form.platform === "TIKTOK" && (
              <div>
                <label
                  htmlFor="acc-tiktok-privacy"
                  className="mb-1.5 block text-[12px] font-medium text-graphite"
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
                  className="kowalski-transition min-h-[44px] w-full rounded-lg border border-silver bg-white px-3 text-base text-graphite outline-none focus:border-ink sm:text-[14px]"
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

            {form.platform === "YOUTUBE" && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="acc-yt-privacy"
                    className="mb-1.5 block text-[12px] font-medium text-graphite"
                  >
                    Privacidad por defecto
                  </label>
                  <select
                    id="acc-yt-privacy"
                    value={form.privacyStatus}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        privacyStatus: e.target.value as FormState["privacyStatus"],
                      }))
                    }
                    className="kowalski-transition min-h-[44px] w-full rounded-lg border border-silver bg-white px-3 text-base text-graphite outline-none focus:border-ink sm:text-[14px]"
                  >
                    <option value="private">private (Privado)</option>
                    <option value="unlisted">unlisted (Oculto)</option>
                    <option value="public">public (Público)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="acc-yt-title"
                    className="mb-1.5 block text-[12px] font-medium text-graphite"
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
                    className="kowalski-transition min-h-[44px] w-full rounded-lg border border-silver bg-white px-3 text-base text-graphite placeholder-stone outline-none focus:border-ink sm:text-[14px]"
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
              className="text-[12px] font-medium text-graphite"
            >
              Access Token{" "}
              <span className="text-slate">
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
                className="text-[11px] font-medium text-[#c5221f] hover:underline"
              >
                Quitar token ({editingAccount.tokenPreview})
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
              className="kowalski-transition min-h-[44px] w-full rounded-lg border border-silver bg-white py-2 pr-12 pl-3 font-mono text-base text-graphite placeholder-stone outline-none focus:border-ink disabled:opacity-50 sm:text-[14px]"
            />
            <button
              type="button"
              onClick={() => setShowTokenInput((prev) => !prev)}
              aria-label={showTokenInput ? "Ocultar token" : "Mostrar token"}
              className="kowalski-transition absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-slate hover:text-ink active:scale-[0.95]"
            >
              {showTokenInput ? (
                <EyeOff className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Optional Refresh Token */}
        {form.authMode === "NATIVE" &&
          (form.platform === "TIKTOK" ||
            form.platform === "YOUTUBE" ||
            form.platform === "X" ||
            form.platform === "LINKEDIN") && (
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="acc-refresh-token"
                  className="text-[12px] font-medium text-graphite"
                >
                  Refresh Token <span className="text-slate">(opcional)</span>
                </label>
                {editingAccount?.hasRefreshToken && !form.clearRefreshToken && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        refreshToken: "",
                        clearRefreshToken: true,
                      }))
                    }
                    className="text-[11px] font-medium text-[#c5221f] hover:underline"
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
                className="kowalski-transition min-h-[44px] w-full rounded-lg border border-silver bg-white px-3 font-mono text-base text-graphite placeholder-stone outline-none focus:border-ink disabled:opacity-50 sm:text-[14px]"
              />
            </div>
          )}

        <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-xs font-medium text-graphite">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(e) =>
              setForm((f) => ({ ...f, isActive: e.target.checked }))
            }
            className="h-4 w-4 rounded border-silver accent-ink"
          />
          <span>Cuenta activa para programar publicaciones</span>
        </label>

        {formError && (
          <div className="rounded-lg border border-[#ea4335]/30 bg-[#fef2f2] px-3 py-2 text-xs text-[#c5221f]">
            {formError}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-silver pt-4">
          <button
            type="button"
            onClick={closeModal}
            className="btn-ghost min-h-[44px] rounded-full px-5 text-xs font-medium sm:min-h-[38px]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-ink inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-xs font-medium disabled:opacity-50 sm:min-h-[38px]"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>
              {editingAccount ? "Guardar cambios" : "Crear cuenta"}
            </span>
          </button>
        </div>
      </form>
    </>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-[24px] leading-[1.2] text-ink sm:text-[28px]">
            Cuentas y Conectores
          </h1>
          <p className="mt-1 text-[14px] text-slate">
            Conecta tus perfiles mediante API nativa directa o webhooks (n8n/Make).
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="btn-ink inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-5 text-[13px] font-medium"
        >
          <Plus className="h-4 w-4" />
          <span>Añadir cuenta</span>
        </button>
      </header>

      {/* Accounts List */}
      {accounts.length === 0 ? (
        <div className="surface-card flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-paper text-ink">
            <Cpu className="h-5 w-5" />
          </div>
          <h2 className="font-display mt-4 text-[18px] text-ink">
            Aún no hay cuentas conectadas
          </h2>
          <p className="mt-1 max-w-md text-[13px] leading-relaxed text-slate">
            Añade tu primera cuenta de Instagram, X, LinkedIn, TikTok o YouTube en modo API Nativa o Webhook.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="btn-ink mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-xs font-medium"
          >
            <Plus className="h-4 w-4" />
            <span>Conectar primera cuenta</span>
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
                className={`surface-card flex flex-col justify-between p-5 transition-opacity ${
                  account.isActive ? "" : "opacity-65"
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PlatformBadge platform={account.platform} />
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            isNative
                              ? "border-[#0099ff]/25 bg-info-banner text-[#007acc]"
                              : "border-silver bg-paper text-slate"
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
                        <h2 className="truncate text-[16px] font-semibold text-ink">
                          {account.name}
                        </h2>
                        <p className="truncate text-xs text-slate">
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
                      className="btn-ghost flex min-h-[36px] shrink-0 items-center gap-2 rounded-full bg-paper/70 px-3 text-xs font-medium"
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          account.isActive ? "bg-[#34a853]" : "bg-stone"
                        }`}
                      />
                      <span className="text-graphite">
                        {isToggling
                          ? "..."
                          : account.isActive
                            ? "Activa"
                            : "Pausada"}
                      </span>
                    </button>
                  </div>

                  {/* Connector metadata */}
                  <div className="space-y-2 rounded-lg border border-silver/80 bg-paper/65 p-3 text-xs">
                    {isNative ? (
                      <>
                        {account.externalAccountId && (
                          <div className="flex items-center gap-2 text-slate">
                            <Hash className="h-3.5 w-3.5 shrink-0 text-stone" />
                            <span className="truncate font-mono text-[11px] text-graphite">
                              {account.externalAccountId}
                            </span>
                          </div>
                        )}
                        <div className="flex items-center gap-2 text-slate">
                          <KeyRound className="h-3.5 w-3.5 shrink-0 text-stone" />
                          {account.hasAccessToken ? (
                            <span className="font-mono text-[11px] text-graphite">
                              Token guardado ({account.tokenPreview})
                            </span>
                          ) : (
                            <span className="text-[#c5221f]">
                              Falta Access Token
                            </span>
                          )}
                        </div>
                        {account.hasExtraSecrets && (
                          <div className="flex items-center gap-2 text-slate">
                            <Shield className="h-3.5 w-3.5 shrink-0 text-stone" />
                            <span className="font-mono text-[11px] text-graphite">
                              Claves OAuth 1.0a guardadas
                            </span>
                          </div>
                        )}
                        {account.platform === "TIKTOK" && (
                          <p className="text-[11px] text-slate">
                            Privacidad:{" "}
                            <span className="font-medium text-graphite">
                              {account.publicConfig.privacyLevel ?? "SELF_ONLY"}
                            </span>
                          </p>
                        )}
                        {account.platform === "YOUTUBE" && (
                          <p className="text-[11px] text-slate">
                            Visibilidad:{" "}
                            <span className="font-medium text-graphite">
                              {account.publicConfig.privacyStatus ?? "private"}
                            </span>
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-2 text-slate">
                          <Webhook className="h-3.5 w-3.5 shrink-0 text-stone" />
                          {account.webhookUrl ? (
                            <span className="truncate font-mono text-[11px] text-graphite">
                              {account.webhookUrl}
                            </span>
                          ) : (
                            <span className="text-stone">
                              Sin webhook configurado
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-slate">
                          <KeyRound className="h-3.5 w-3.5 shrink-0 text-stone" />
                          {account.hasAccessToken ? (
                            <span className="font-mono text-[11px] text-graphite">
                              Bearer guardado ({account.tokenPreview})
                            </span>
                          ) : (
                            <span className="text-stone">Sin access token</span>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-silver/80 pt-4">
                  <button
                    type="button"
                    onClick={() => handleTestConnection(account)}
                    disabled={!canTest || isTesting}
                    className="btn-ghost inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[36px]"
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
                      className="btn-ghost inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium sm:min-h-[36px]"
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
                          className="kowalski-transition min-h-[44px] rounded-full bg-[#c5221f] px-3 text-xs font-medium text-white hover:bg-[#a51d1a] active:scale-[0.97] disabled:opacity-50 sm:min-h-[36px]"
                        >
                          {isDeleting ? "..." : "Confirmar"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="btn-ghost min-h-[44px] rounded-full px-3 text-xs font-medium sm:min-h-[36px]"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(account.id)}
                        aria-label={`Eliminar cuenta ${account.name}`}
                        className="btn-ghost flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate hover:border-[#ea4335]/40 hover:bg-[#fef2f2] hover:text-[#c5221f] sm:min-h-[36px] sm:min-w-[36px]"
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

      {/* Create / Edit Modal (Vaul Drawer on mobile, clean Side Sheet / Dialog on desktop) */}
      {isModalOpen && !isDesktop && (
        <Drawer.Root open onOpenChange={(open) => !open && closeModal()}>
          <Drawer.Portal>
            <Drawer.Overlay className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-[1px]" />
            <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[92dvh] flex-col rounded-t-2xl border-t border-silver bg-white shadow-2xl outline-none">
              <div className="flex justify-center pt-3 pb-1">
                <Drawer.Handle className="h-1.5 w-10 rounded-full bg-silver" />
              </div>
              <Drawer.Title className="sr-only">
                {editingAccount ? "Editar cuenta" : "Conectar cuenta"}
              </Drawer.Title>
              {modalBody}
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      )}

      {isModalOpen && isDesktop && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/25 p-4 backdrop-blur-[1px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeModal();
          }}
        >
          <div
            className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-silver bg-white"
            style={{ boxShadow: "var(--shadow-sm-2)" }}
          >
            {modalBody}
          </div>
        </div>
      )}
    </div>
  );
}
