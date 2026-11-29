"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import type { PublicPost } from "@/lib/serializers";

export function DashboardPublishButton({ postId }: { postId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handlePublish() {
    setLoading(true);
    try {
      const response = await fetch(`/api/posts/${postId}/publish`, {
        method: "POST",
      });
      const data = (await response.json()) as {
        post?: PublicPost;
        error?: string;
      };

      if (!response.ok || !data.post) {
        toast.error(data.error ?? "No se pudo publicar el post.");
        return;
      }

      if (data.post.status === "PUBLISHED") {
        toast.success("Publicación enviada correctamente.");
      } else {
        toast.error(
          data.post.errorMessage ?? "Algunas cuentas fallaron al publicar."
        );
      }
      router.refresh();
    } catch {
      toast.error("Error de red al intentar publicar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handlePublish}
      disabled={loading}
      className="btn-ink inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-medium disabled:opacity-50 sm:min-h-[34px]"
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Send className="h-3.5 w-3.5" />
      )}
      <span>Publicar</span>
    </button>
  );
}
