"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { Laptop, Moon, Sun } from "lucide-react"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

/** Переключатель темы: светлая / тёмная / системная. */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme()

  return (
    <Select value={theme ?? "system"} onValueChange={setTheme}>
      <SelectTrigger
        aria-label="Тема оформления"
        className="w-[8.5rem]"
        size="sm"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="light">
          <span className="flex items-center gap-2"><Sun className="size-4" /> Светлая</span>
        </SelectItem>
        <SelectItem value="dark">
          <span className="flex items-center gap-2"><Moon className="size-4" /> Тёмная</span>
        </SelectItem>
        <SelectItem value="system">
          <span className="flex items-center gap-2"><Laptop className="size-4" /> Системная</span>
        </SelectItem>
      </SelectContent>
    </Select>
  )
}
