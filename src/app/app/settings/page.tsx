"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Copy,
  Loader2,
  Shield,
  Unplug,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { PageShell } from "@/components/dashboard/page-shell";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useAuthStore } from "@/store/auth-store";
import { blockchainService } from "@/services";
import { apiFetch } from "@/lib/api-client";
import type { User } from "@/types/user";
import { formatDateShort } from "@/lib/formatters/date";
import { UsdcTopUpPanel } from "@/components/wallet/usdc-topup";
import { t } from "@/i18n";

type ProfileForm = {
  name: string;
  email: string;
  phone: string;
  location: string;
};

function loadProfile(user?: { name: string; email: string; phone?: string; location: string } | null): ProfileForm {
  return {
    name: user?.name ?? "",
    email: user?.email ?? "",
    phone: user?.phone ?? "",
    location: user?.location ?? "",
  };
}

function truncateAddress(addr?: string) {
  if (!addr) return "—";
  if (addr.length <= 12) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-6)}`;
}

export default function SettingsPage() {
  const authUser = useAuthStore((s) => s.user);
  const setAuthUser = useAuthStore((s) => s.setUser);
  const [profileDraft, setProfileDraft] = useState<ProfileForm | null>(null);
  const profile = profileDraft ?? loadProfile(authUser);
  const setProfile = (
    updater: ProfileForm | ((prev: ProfileForm) => ProfileForm)
  ) => {
    setProfileDraft((prev) => {
      const base = prev ?? loadProfile(authUser);
      return typeof updater === "function" ? updater(base) : updater;
    });
  };
  const [saving, setSaving] = useState(false);

  const [walletConnected, setWalletConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState<string | undefined>();
  const [network, setNetwork] = useState(
    process.env.NEXT_PUBLIC_SOLANA_CLUSTER === "mainnet-beta"
      ? "Solana Mainnet"
      : "Solana Devnet"
  );
  const [walletLoading, setWalletLoading] = useState(true);
  const [walletBusy, setWalletBusy] = useState(false);
  const [profilePublicDraft, setProfilePublic] = useState<boolean | null>(null);
  const profilePublic = profilePublicDraft ?? authUser?.profilePublic ?? true;
  const refreshWallet = useCallback(async () => {
    try {
      const status = await blockchainService.getWalletStatus();
      setWalletConnected(status.connected);
      setWalletAddress(status.address);
      setNetwork(status.network);
    } finally {
      setWalletLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshWallet();
  }, [refreshWallet]);

  const saveProfile = async () => {
    if (profile.name.trim().length < 2) {
      toast.error(t("Name must be at least 2 characters.", "Nama minimal 2 karakter."));
      return;
    }
    setSaving(true);
    try {
      const updated = await apiFetch<User>("/api/users/me", {
        method: "PATCH",
        body: JSON.stringify({
          name: profile.name.trim(),
          phone: profile.phone.trim(),
          location: profile.location.trim(),
          profilePublic,
        }),
      });
      if (authUser) {
        setAuthUser({ ...authUser, ...updated, skorArisan: authUser.skorArisan });
      }
      setProfileDraft(null);
      setProfilePublic(null);
      toast.success(t("Settings saved", "Pengaturan disimpan"));
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("Couldn't save settings.", "Gagal menyimpan pengaturan.")
      );
    } finally {
      setSaving(false);
    }
  };

  const connectWallet = async () => {
    setWalletBusy(true);
    try {
      const result = await blockchainService.connectWallet();
      setWalletConnected(true);
      setWalletAddress(result.address);
      setNetwork(result.network);
      toast.success(t("Wallet connected", "Dompet terhubung"), {
        description: `${t("Network", "Jaringan")}: ${result.network}`,
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("Couldn't connect wallet.", "Gagal menghubungkan dompet.")
      );
    } finally {
      setWalletBusy(false);
    }
  };

  const disconnectWallet = async () => {
    setWalletBusy(true);
    try {
      await blockchainService.disconnectWallet();
      setWalletConnected(false);
      setWalletAddress(undefined);
      toast.success(t("Wallet disconnected", "Dompet terputus"));
    } catch {
      toast.error(t("Couldn't disconnect wallet.", "Gagal memutus dompet."));
    } finally {
      setWalletBusy(false);
    }
  };

  const copyAddress = () => {
    if (!walletAddress) return;
    void navigator.clipboard.writeText(walletAddress);
    toast.success(t("Address copied", "Alamat disalin"));
  };

  return (
    <PageShell
      title={t("Settings", "Pengaturan")}
      description={t("Manage your profile, security, and Solana wallet.", "Kelola profil, keamanan, dan dompet Solana Anda.")}
    >
      <div className="mx-auto max-w-3xl space-y-6 animate-fade-in pb-8">
        <Card>
          <CardHeader>
            <CardTitle>{t("Personal profile", "Profil pribadi")}</CardTitle>
            <CardDescription>
              {t("Information shown to arisan organizers.", "Informasi yang ditampilkan kepada penyelenggara arisan.")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar className="h-14 w-14">
                <AvatarFallback className="text-base">
                  {profile.name
                    .split(" ")
                    .map((w) => w[0])
                    .join("")
                    .slice(0, 2)}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="font-semibold">{profile.name}</p>
                <p className="text-sm text-muted">
                  {t("Member since", "Bergabung sejak")} {formatDateShort(authUser?.joinedAt ?? "")}
                </p>
                <Badge variant="secondary" className="mt-1 bg-mint text-primary">
                  Skor Arisan {authUser?.skorArisan ?? 0}
                </Badge>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label={t("Full name", "Nama lengkap")}
                value={profile.name}
                onChange={(v) => setProfile((p) => ({ ...p, name: v }))}
              />
              <Field
                label="Email"
                type="email"
                value={profile.email}
                readOnly
              />
              <Field
                label={t("Phone number", "Nomor telepon")}
                value={profile.phone}
                onChange={(v) => setProfile((p) => ({ ...p, phone: v }))}
              />
              <Field
                label={t("Location", "Lokasi")}
                value={profile.location}
                onChange={(v) => setProfile((p) => ({ ...p, location: v }))}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("Account", "Akun")}</CardTitle>
            <CardDescription>
              {t("Your sign-in identity.", "Identitas login akun Anda.")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <Row label={t("User ID", "ID pengguna")} value={authUser?.id ?? "—"} mono />
            <Row label={t("Sign-in email", "Email login")} value={profile.email} />
            <p className="rounded-lg border border-border bg-[#F8F8F4] px-3 py-2 text-xs text-muted">
              {t(
                "This page never shows or stores recovery phrases.",
                "Halaman ini tidak menampilkan atau menyimpan frasa pemulihan."
              )}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              {t("Security", "Keamanan")}
            </CardTitle>
            <CardDescription>
              {t("Extra protection for your account.", "Lapisan perlindungan tambahan untuk akun Anda.")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-warning/25 bg-[#fbf3e4] px-3 py-2 text-xs text-[#6b4f14]">
              {t(
                "KOCOK never shows private keys, seed phrases, or wallet passwords in this interface.",
                "KOCOK tidak pernah menampilkan kunci privat, seed phrase, atau kata sandi dompet di antarmuka ini."
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-primary" />
              {t("Wallet connected", "Dompet terhubung")}
            </CardTitle>
            <CardDescription>
              {t("Your Solana wallet (Phantom/Solflare) for signing deposits and KOCOK program transactions.", "Dompet Solana (Phantom/Solflare) untuk menandatangani setoran dan transaksi program KOCOK.")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {walletLoading ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-[#F8F8F4] p-4">
                  <div>
                    <p className="text-xs text-muted">Status</p>
                    <p className="font-semibold">
                      {walletConnected ? t("Connected", "Terhubung") : t("Not connected", "Belum terhubung")}
                    </p>
                  </div>
                  <Badge
                    variant={walletConnected ? "default" : "outline"}
                    className={walletConnected ? "bg-success" : ""}
                  >
                    {walletConnected ? t("Active", "Aktif") : t("Inactive", "Nonaktif")}
                  </Badge>
                </div>
                <Row
                  label={t("Wallet address", "Alamat dompet")}
                  value={
                    walletConnected
                      ? truncateAddress(walletAddress)
                      : t("Connect a wallet to see its address", "Hubungkan dompet untuk melihat alamat")
                  }
                  mono={walletConnected}
                  action={
                    walletConnected ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={copyAddress}
                        aria-label={t("Copy address", "Salin alamat")}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    ) : undefined
                  }
                />
                <Row label={t("Network", "Jaringan")} value={network} />
                <div className="flex flex-wrap gap-2">
                  {walletConnected ? (
                    <Button
                      variant="outline"
                      disabled={walletBusy}
                      onClick={() => void disconnectWallet()}
                    >
                      {walletBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Unplug className="h-4 w-4" />
                      )}
                      {t("Disconnect wallet", "Putuskan dompet")}
                    </Button>
                  ) : (
                    <Button disabled={walletBusy} onClick={() => void connectWallet()}>
                      {walletBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Wallet className="h-4 w-4" />
                      )}
                      {t("Connect wallet", "Hubungkan dompet")}
                    </Button>
                  )}
                </div>
                <UsdcTopUpPanel
                  defaultDestination={
                    authUser?.walletAddress ?? walletAddress
                  }
                />
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("Privacy", "Privasi")}</CardTitle>
            <CardDescription>
              {t("Control how visible your profile is in open communities.", "Kontrol visibilitas profil Anda di komunitas terbuka.")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PrefSwitch
              label={t("Discoverable profile", "Profil dapat ditemukan")}
              description={t("Organizers can see your score and approximate location.", "Penyelenggara dapat melihat skor dan lokasi perkiraan Anda.")}
              checked={profilePublic}
              onCheckedChange={setProfilePublic}
            />
          </CardContent>
        </Card>

        <input
          type="text"
          name="kocok_seed"
          autoComplete="off"
          tabIndex={-1}
          className="pointer-events-none absolute h-0 w-0 opacity-0"
          aria-hidden
        />

        <SaveBar saving={saving} onSave={() => void saveProfile()} />
      </div>
    </PageShell>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  readOnly,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  type?: string;
  readOnly?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={label}>{label}</Label>
      <Input
        id={label}
        type={type}
        value={value}
        readOnly={readOnly}
        className={readOnly ? "bg-[#F8F8F4] text-muted" : undefined}
        onChange={(e) => onChange?.(e.target.value)}
      />
    </div>
  );
}

function Row({
  label,
  value,
  mono,
  action,
}: {
  label: string;
  value: string;
  mono?: boolean;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border pb-2 last:border-0">
      <span className="text-sm text-muted">{label}</span>
      <div className="flex items-center gap-1">
        <span
          className={`text-sm font-medium ${mono ? "font-mono text-xs" : ""}`}
        >
          {value}
        </span>
        {action}
      </div>
    </div>
  );
}

function PrefSwitch({
  label,
  description,
  checked,
  onCheckedChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted">{description}</p>
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onCheckedChange}
        aria-label={label}
      />
    </div>
  );
}

function SaveBar({
  saving,
  onSave,
}: {
  saving: boolean;
  onSave: () => void;
}) {
  return (
    <div className="sticky bottom-4 flex justify-end rounded-xl border border-border bg-surface/95 p-3 shadow-sm backdrop-blur">
      <Button onClick={onSave} disabled={saving}>
        {saving ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            {t("Saving…", "Menyimpan...")}
          </>
        ) : (
          t("Save changes", "Simpan perubahan")
        )}
      </Button>
    </div>
  );
}