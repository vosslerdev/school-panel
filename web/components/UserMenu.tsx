"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronsUpDown, LogOut, UserRound } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SoundToggle } from "@/components/ui/sound";
import { Spinner } from "@/components/ui/spinner";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import type { SessionUser } from "@/components/SidebarNav";
import { Role } from "@/lib/jwt";

const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "администратор",
  TEACHER: "преподаватель",
  DEAN_ADMIN: "администратор деканата",
};

function initials(name: string | null, email: string): string {
  const source = name?.trim() || email;
  const parts = source.split(/[\s@.]+/).filter(Boolean);
  return (parts[0]?.[0] ?? "У") + (parts[1]?.[0] ?? "");
}

export function UserMenu({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const logout = async () => {
    setPending(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  };

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg">
              {/* Аватар — тот же, что в профиле и в карточке коллеги. Radix
                  Avatar здесь не подходит: AvatarFallback рисуется, пока не
                  отмечена загрузка изображения, и поверх фото оставались бы
                  инициалы. Поэтому либо картинка, либо инициалы. */}
              {user.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatar} alt="" className="size-8 shrink-0 rounded-lg object-cover" />
              ) : (
                <span className="bg-muted text-muted-foreground grid size-8 shrink-0 place-items-center rounded-lg text-xs font-semibold">
                  {initials(user.name, user.email)}
                </span>
              )}
              <span className="grid flex-1 text-left leading-tight">
                <span className="truncate text-sm font-medium">{user.name ?? user.email}</span>
                <span className="truncate text-xs font-normal text-muted-foreground">
                  {ROLE_LABEL[user.role]}
                </span>
              </span>
              <ChevronsUpDown className="ml-auto size-4 shrink-0 text-muted-foreground" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
            align="end"
            side="right"
          >
            <DropdownMenuLabel className="truncate font-normal">
              <span className="block truncate text-sm font-medium">{user.email}</span>
              <span className="block text-xs text-muted-foreground">{ROLE_LABEL[user.role]}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem asChild>
                <a href="/teacher/profile">
                  <UserRound />
                  Профиль
                </a>
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={(event) => event.preventDefault()}
                className="justify-between gap-2"
              >
                Звуки интерфейса
                <SoundToggle className="size-6 text-muted-foreground" />
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" disabled={pending} onSelect={() => void logout()}>
              {pending ? <Spinner /> : <LogOut />}
              Выйти
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}